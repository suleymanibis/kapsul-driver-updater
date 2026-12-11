import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export interface PowerShellResult {
  stdout: string;
  stderr: string;
  exitCode: number;
}

export async function runPowerShell(script: string, timeoutMs = 60_000): Promise<PowerShellResult> {
  const fullScript = `[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$OutputEncoding = [System.Text.Encoding]::UTF8
$ErrorActionPreference = 'Stop'
${script}`;

  const encoded = Buffer.from(fullScript, 'utf16le').toString('base64');

  try {
    const { stdout, stderr } = await execFileAsync(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', encoded],
      {
        timeout: timeoutMs,
        maxBuffer: 25 * 1024 * 1024,
        windowsHide: true,
      },
    );
    return { stdout: stdout.trim(), stderr: stderr.trim(), exitCode: 0 };
  } catch (err: unknown) {
    const e = err as { stdout?: string; stderr?: string; code?: number; message?: string };
    return {
      stdout: (e.stdout || '').trim(),
      stderr: (e.stderr || e.message || 'PowerShell execution failed').trim(),
      exitCode: typeof e.code === 'number' ? e.code : 1,
    };
  }
}

export async function checkIsElevated(): Promise<boolean> {
  const res = await runPowerShell(
    `([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)`,
    10_000,
  );
  return res.exitCode === 0 && res.stdout.toLowerCase() === 'true';
}

/**
 * Runs a PowerShell script with administrator privileges.
 * If already elevated, executes directly. Otherwise triggers Windows UAC prompt
 * via Start-Process -Verb RunAs and captures UTF-8 stdout/stderr via temp files.
 */
export async function runElevatedPowerShell(
  script: string,
  timeoutMs = 180_000,
): Promise<PowerShellResult> {
  const elevated = await checkIsElevated();
  if (elevated) {
    return runPowerShell(script, timeoutMs);
  }

  const token = crypto.randomBytes(8).toString('hex');
  const tmpDir = os.tmpdir();
  const scriptPath = path.join(tmpDir, `kapsul-drv-${token}.ps1`);
  const outPath = path.join(tmpDir, `kapsul-drv-${token}.out.txt`);
  const errPath = path.join(tmpDir, `kapsul-drv-${token}.err.txt`);
  const codePath = path.join(tmpDir, `kapsul-drv-${token}.code.txt`);

  const wrappedScript = `
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$OutputEncoding = [System.Text.Encoding]::UTF8
$ErrorActionPreference = 'Stop'
$exitCode = 0
try {
  $result = & {
${script}
  } | Out-String
  [System.IO.File]::WriteAllText('${outPath.replace(/'/g, "''")}', $result, [System.Text.UTF8Encoding]::new($false))
} catch {
  $exitCode = 1
  $errMsg = $_.Exception.Message + [Environment]::NewLine + $_.ScriptStackTrace
  [System.IO.File]::WriteAllText('${errPath.replace(/'/g, "''")}', $errMsg, [System.Text.UTF8Encoding]::new($false))
} finally {
  [System.IO.File]::WriteAllText('${codePath.replace(/'/g, "''")}', "$exitCode", [System.Text.UTF8Encoding]::new($false))
}
`;

  try {
    await fs.writeFile(scriptPath, '\ufeff' + wrappedScript, 'utf8');

    const launcher = `
$proc = Start-Process -FilePath 'powershell.exe' -ArgumentList @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-File', '${scriptPath.replace(/'/g, "''")}') -Verb RunAs -PassThru -Wait
Write-Output $proc.ExitCode
`;
    const launchRes = await runPowerShell(launcher, timeoutMs);
    if (launchRes.exitCode !== 0) {
      return {
        stdout: '',
        stderr: launchRes.stderr || 'UAC elevation was cancelled by user.',
        exitCode: 1223,
      };
    }

    const [stdout, stderr, codeStr] = await Promise.all([
      fs.readFile(outPath, 'utf8').catch(() => ''),
      fs.readFile(errPath, 'utf8').catch(() => ''),
      fs.readFile(codePath, 'utf8').catch(() => '1'),
    ]);

    return {
      stdout: stdout.trim(),
      stderr: stderr.trim(),
      exitCode: Number.parseInt(codeStr.trim(), 10) || 0,
    };
  } finally {
    await Promise.all([
      fs.unlink(scriptPath).catch(() => {}),
      fs.unlink(outPath).catch(() => {}),
      fs.unlink(errPath).catch(() => {}),
      fs.unlink(codePath).catch(() => {}),
    ]);
  }
}

export function extractJsonFromStdout<T>(stdout: string): T | null {
  const trimmed = stdout.trim();
  if (!trimmed) return null;
  try {
    return JSON.parse(trimmed) as T;
  } catch {
    const startObj = trimmed.indexOf('{');
    const startArr = trimmed.indexOf('[');
    let start = -1;
    if (startObj >= 0 && startArr >= 0) start = Math.min(startObj, startArr);
    else start = Math.max(startObj, startArr);
    if (start < 0) return null;

    const endObj = trimmed.lastIndexOf('}');
    const endArr = trimmed.lastIndexOf(']');
    const end = Math.max(endObj, endArr);
    if (end <= start) return null;
    try {
      return JSON.parse(trimmed.slice(start, end + 1)) as T;
    } catch {
      return null;
    }
  }
}
