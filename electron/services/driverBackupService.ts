import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import type {
  DriverBackupSnapshot,
  DriverStorePackage,
  RestorePointInfo,
} from '../../shared/types';
import { compareVersions, parseDriverDateToIso } from '../../shared/driverUtils';
import { extractJsonFromStdout, runElevatedPowerShell, runPowerShell } from './elevatedRunner';

async function computeDirectoryStats(dirPath: string): Promise<{ sizeBytes: number; infFiles: string[] }> {
  let sizeBytes = 0;
  const infFiles: string[] = [];

  async function walk(current: string) {
    let entries;
    try {
      entries = await fs.readdir(current, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) {
        await walk(full);
      } else if (entry.isFile()) {
        const st = await fs.stat(full).catch(() => null);
        if (st) sizeBytes += st.size;
        if (entry.name.toLowerCase().endsWith('.inf')) {
          infFiles.push(entry.name);
        }
      }
    }
  }

  await walk(dirPath);
  return { sizeBytes, infFiles };
}

export async function listBackupSnapshots(backupRoot: string): Promise<DriverBackupSnapshot[]> {
  await fs.mkdir(backupRoot, { recursive: true }).catch(() => {});
  let entries;
  try {
    entries = await fs.readdir(backupRoot, { withFileTypes: true });
  } catch {
    return [];
  }

  const snapshots: DriverBackupSnapshot[] = [];
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const folderPath = path.join(backupRoot, entry.name);
    const manifestPath = path.join(folderPath, 'kapsul-backup.json');
    try {
      const raw = await fs.readFile(manifestPath, 'utf8');
      const parsed = JSON.parse(raw) as DriverBackupSnapshot;
      snapshots.push({ ...parsed, folderPath });
    } catch {
      // Fallback: detect raw pnputil export folder
      const stats = await computeDirectoryStats(folderPath);
      if (stats.infFiles.length > 0) {
        const dirStat = await fs.stat(folderPath).catch(() => null);
        snapshots.push({
          id: entry.name,
          name: entry.name,
          createdAt: dirStat ? dirStat.mtime.toISOString() : new Date().toISOString(),
          folderPath,
          driverCount: stats.infFiles.length,
          sizeBytes: stats.sizeBytes,
          note: '',
          scope: 'all',
          infFiles: stats.infFiles.slice(0, 100),
        });
      }
    }
  }

  return snapshots.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
}

export async function createDriverBackup(
  backupRoot: string,
  options: { note?: string; infFilter?: string[] } = {},
): Promise<{ ok: boolean; snapshot?: DriverBackupSnapshot; error?: string }> {
  const now = new Date();
  const stamp = now.toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const id = `backup-${stamp}-${crypto.randomBytes(2).toString('hex')}`;
  const folderPath = path.join(backupRoot, id);
  await fs.mkdir(folderPath, { recursive: true });

  const safeFolder = folderPath.replace(/'/g, "''");
  const infFilter = (options.infFilter || []).filter((n) => /^oem\d+\.inf$/i.test(n.trim()));

  let script: string;
  if (infFilter.length > 0) {
    const cmds = infFilter
      .map((inf) => `pnputil /export-driver ${inf.trim()} '${safeFolder}' | Out-Null`)
      .join('\n');
    script = `${cmds}\nWrite-Output 'OK'`;
  } else {
    script = `
$out = pnputil /export-driver * '${safeFolder}' 2>&1 | Out-String
if ($LASTEXITCODE -ne 0 -and $LASTEXITCODE -ne 259) {
  throw "pnputil exited with code $LASTEXITCODE : $out"
}
Write-Output 'OK'
`;
  }

  const res = await runElevatedPowerShell(script, 240_000);
  if (res.exitCode === 1223) {
    await fs.rm(folderPath, { recursive: true, force: true }).catch(() => {});
    return { ok: false, error: 'UAC_CANCELLED' };
  }

  const stats = await computeDirectoryStats(folderPath);
  if (res.exitCode !== 0 && stats.infFiles.length === 0) {
    await fs.rm(folderPath, { recursive: true, force: true }).catch(() => {});
    return { ok: false, error: res.stderr || 'Driver export failed' };
  }

  const snapshot: DriverBackupSnapshot = {
    id,
    name: `Driver Backup ${now.toISOString().slice(0, 16).replace('T', ' ')}`,
    createdAt: now.toISOString(),
    folderPath,
    driverCount: stats.infFiles.length,
    sizeBytes: stats.sizeBytes,
    note: options.note || '',
    scope: infFilter.length > 0 ? 'selected' : 'all',
    infFiles: stats.infFiles,
  };

  await fs.writeFile(
    path.join(folderPath, 'kapsul-backup.json'),
    JSON.stringify(snapshot, null, 2),
    'utf8',
  );

  return { ok: true, snapshot };
}

export async function restoreDriverBackup(
  folderPath: string,
): Promise<{ ok: boolean; output?: string; error?: string }> {
  const safeGlob = path.join(folderPath, '*.inf').replace(/'/g, "''");
  const script = `
$out = pnputil /add-driver '${safeGlob}' /subdirs /install 2>&1 | Out-String
Write-Output $out
if ($LASTEXITCODE -ne 0 -and $LASTEXITCODE -ne 3010 -and $LASTEXITCODE -ne 259) {
  throw "pnputil restore exited with code $LASTEXITCODE"
}
`;
  const res = await runElevatedPowerShell(script, 240_000);
  if (res.exitCode === 1223) {
    return { ok: false, error: 'UAC_CANCELLED' };
  }
  if (res.exitCode !== 0) {
    return { ok: false, error: res.stderr || res.stdout || 'Restore failed' };
  }
  return { ok: true, output: res.stdout };
}

export async function deleteDriverBackup(folderPath: string, backupRoot: string): Promise<boolean> {
  const resolvedTarget = path.resolve(folderPath);
  const resolvedRoot = path.resolve(backupRoot);
  if (!resolvedTarget.startsWith(resolvedRoot + path.sep)) {
    throw new Error('Refusing to delete path outside backup root');
  }
  await fs.rm(resolvedTarget, { recursive: true, force: true });
  return true;
}

export async function createSystemRestorePoint(
  description = 'Kapsul Driver Updater Checkpoint',
): Promise<{ ok: boolean; error?: string }> {
  const safeDesc = description.replace(/[^a-zA-Z0-9 _.:-]/g, '').slice(0, 80) || 'Kapsul Driver Updater';
  const script = `
Enable-ComputerRestore -Drive "$env:SystemDrive\\" -ErrorAction SilentlyContinue
Checkpoint-Computer -Description '${safeDesc}' -RestorePointType 'DEVICE_DRIVER_INSTALL'
Write-Output 'OK'
`;
  const res = await runElevatedPowerShell(script, 90_000);
  if (res.exitCode === 1223) return { ok: false, error: 'UAC_CANCELLED' };
  if (res.exitCode !== 0) {
    return { ok: false, error: res.stderr || 'Restore point creation failed (Windows limits 1 per 24h by default).' };
  }
  return { ok: true };
}

export async function listSystemRestorePoints(): Promise<RestorePointInfo[]> {
  const script = `
try {
  Get-ComputerRestorePoint -ErrorAction Stop | Select-Object -Last 8 | ForEach-Object {
    [PSCustomObject]@{
      sequenceNumber = [int]$_.SequenceNumber
      description = [string]$_.Description
      createdAt = [string]$_.CreationTime
      type = [string]$_.RestorePointType
    }
  } | ConvertTo-Json -Depth 3 -Compress
} catch {
  Write-Output '[]'
}
`;
  const res = await runPowerShell(script, 15_000);
  const parsed = extractJsonFromStdout<RestorePointInfo | RestorePointInfo[]>(res.stdout);
  if (!parsed) return [];
  const list = Array.isArray(parsed) ? parsed : [parsed];
  return list
    .map((rp) => ({
      ...rp,
      createdAt: parseDriverDateToIso(rp.createdAt) || rp.createdAt,
    }))
    .reverse();
}

export function parsePnputilEnumOutput(rawOutput: string): DriverStorePackage[] {
  const blocks = rawOutput.split(/\r?\n\s*\r?\n/);
  const packages: DriverStorePackage[] = [];

  for (const block of blocks) {
    const lines = block
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length < 3) continue;

    let publishedName = '';
    let originalName = '';
    let provider = '';
    let className = '';
    let version = '';
    let date: string | null = null;
    let signer = '';

    for (const line of lines) {
      const idx = line.indexOf(':');
      if (idx < 0) continue;
      const key = line.slice(0, idx).trim().toLowerCase();
      const val = line.slice(idx + 1).trim();

      if (key.includes('published') || key.includes('yayınlanan') || /^oem\d+\.inf$/i.test(val)) {
        if (/^oem\d+\.inf$/i.test(val)) publishedName = val.toLowerCase();
      } else if (key.includes('original') || key.includes('özgün')) {
        originalName = val;
      } else if (key.includes('provider') || key.includes('sağlayıcı')) {
        provider = val;
      } else if (key.includes('class name') || key.includes('sınıf adı')) {
        className = val;
      } else if (key.includes('driver version') || key.includes('sürücü sürümü')) {
        const parts = val.split(/\s+/);
        if (parts.length >= 2) {
          date = parseDriverDateToIso(parts[0]);
          version = parts[parts.length - 1];
        } else {
          version = val;
        }
      } else if (key.includes('signer') || key.includes('imzalayan')) {
        signer = val;
      }
    }

    if (publishedName && originalName) {
      packages.push({
        publishedName,
        originalName,
        provider: provider || 'Unknown',
        className: className || 'Other',
        version: version || '0.0.0.0',
        date,
        signer,
        isDuplicateOlder: false,
      });
    }
  }

  // Flag older superseded packages sharing the same originalName + provider
  const byGroup = new Map<string, DriverStorePackage[]>();
  for (const pkg of packages) {
    const key = `${pkg.originalName.toLowerCase()}::${pkg.provider.toLowerCase()}`;
    const list = byGroup.get(key) || [];
    list.push(pkg);
    byGroup.set(key, list);
  }

  for (const group of byGroup.values()) {
    if (group.length < 2) continue;
    group.sort((a, b) => compareVersions(b.version, a.version));
    for (let i = 1; i < group.length; i++) {
      group[i].isDuplicateOlder = true;
    }
  }

  return packages.sort((a, b) => {
    if (a.isDuplicateOlder !== b.isDuplicateOlder) return a.isDuplicateOlder ? -1 : 1;
    return a.provider.localeCompare(b.provider);
  });
}

export async function listDriverStorePackages(): Promise<DriverStorePackage[]> {
  const res = await runPowerShell('pnputil /enum-drivers', 30_000);
  if (!res.stdout) return [];
  return parsePnputilEnumOutput(res.stdout);
}

export async function removeOldDriverStorePackage(
  publishedName: string,
): Promise<{ ok: boolean; error?: string }> {
  const clean = publishedName.trim().toLowerCase();
  if (!/^oem\d+\.inf$/.test(clean)) {
    return { ok: false, error: 'Invalid OEM package name' };
  }
  // Safe delete WITHOUT /force so Windows refuses to remove any driver actively bound to hardware
  const script = `
$out = pnputil /delete-driver ${clean} 2>&1 | Out-String
if ($LASTEXITCODE -ne 0) {
  throw $out
}
Write-Output 'OK'
`;
  const res = await runElevatedPowerShell(script, 45_000);
  if (res.exitCode === 1223) return { ok: false, error: 'UAC_CANCELLED' };
  if (res.exitCode !== 0) {
    return { ok: false, error: res.stderr || 'Driver package is currently in use or could not be removed.' };
  }
  return { ok: true };
}
