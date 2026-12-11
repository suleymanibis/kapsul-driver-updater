import os from 'node:os';
import type { InstalledDriver, SystemHardwareSummary, TelemetrySnapshot } from '../../shared/types';
import {
  classifyDriverCategory,
  computeAgeDays,
  describeProblemCode,
  detectVendorKey,
  extractPciVendorId,
  isSystemCriticalDriver,
  parseDriverDateToIso,
} from '../../shared/driverUtils';
import { checkIsElevated, extractJsonFromStdout, runPowerShell } from './elevatedRunner';

interface RawPnpDriver {
  DeviceID?: string;
  DeviceName?: string;
  FriendlyName?: string;
  DeviceClass?: string;
  Manufacturer?: string;
  DriverProviderName?: string;
  DriverVersion?: string;
  DriverDate?: string;
  InfName?: string;
  HardWareID?: string;
  CompatID?: string;
  IsSigned?: boolean;
  Signer?: string;
  Status?: string;
  ProblemCode?: number;
}

interface RawHardwareJson {
  osName?: string;
  osVersion?: string;
  osBuild?: string;
  cpuName?: string;
  cpuCores?: number;
  mbManufacturer?: string;
  mbProduct?: string;
  biosManufacturer?: string;
  biosVersion?: string;
  biosDate?: string;
  diskTotal?: number;
  diskFree?: number;
  gpus?: Array<{
    name?: string;
    driverVersion?: string;
    driverDate?: string;
    vram?: number;
  }>;
}

export async function scanInstalledDrivers(lang: 'tr' | 'en' = 'tr'): Promise<InstalledDriver[]> {
  const script = `
$pnpMap = @{}
try {
  Get-CimInstance -ClassName Win32_PnPEntity -ErrorAction SilentlyContinue | ForEach-Object {
    if ($_.DeviceID) {
      $pnpMap[$_.DeviceID] = @{
        Status = $_.Status
        ProblemCode = [int]$_.ConfigManagerErrorCode
        HardwareID = $_.HardwareID
      }
    }
  }
} catch {}

$drivers = @()
$seenIds = New-Object 'System.Collections.Generic.HashSet[string]'

Get-CimInstance -ClassName Win32_PnPSignedDriver -ErrorAction SilentlyContinue | Where-Object {
  $_.DeviceName -or $_.FriendlyName
} | ForEach-Object {
  $devId = [string]$_.DeviceID
  if ($devId) { [void]$seenIds.Add($devId) }
  $entity = if ($devId -and $pnpMap.ContainsKey($devId)) { $pnpMap[$devId] } else { $null }
  $hwIds = @()
  if ($entity -and $entity.HardwareID) {
    $hwIds = @($entity.HardwareID | ForEach-Object { [string]$_ })
  } elseif ($_.HardWareID) {
    $hwIds = @([string]$_.HardWareID)
  }

  $drivers += [PSCustomObject]@{
    DeviceID = $devId
    DeviceName = [string]$_.DeviceName
    FriendlyName = [string]$_.FriendlyName
    DeviceClass = [string]$_.DeviceClass
    Manufacturer = [string]$_.Manufacturer
    DriverProviderName = [string]$_.DriverProviderName
    DriverVersion = [string]$_.DriverVersion
    DriverDate = if ($_.DriverDate) { $_.DriverDate.ToString('yyyy-MM-dd') } else { '' }
    InfName = [string]$_.InfName
    HardWareID = ($hwIds -join '|')
    IsSigned = [bool]$_.IsSigned
    Signer = [string]$_.Signer
    Status = if ($entity -and $entity.Status) { [string]$entity.Status } else { 'OK' }
    ProblemCode = if ($entity) { [int]$entity.ProblemCode } else { 0 }
  }
}

# Also include devices with missing/broken drivers that may not appear in Win32_PnPSignedDriver
try {
  Get-CimInstance -ClassName Win32_PnPEntity -ErrorAction SilentlyContinue | Where-Object {
    $_.ConfigManagerErrorCode -ne 0 -and $_.DeviceID -and (-not $seenIds.Contains([string]$_.DeviceID))
  } | ForEach-Object {
    $hwIds = if ($_.HardwareID) { @($_.HardwareID | ForEach-Object { [string]$_ }) } else { @() }
    $drivers += [PSCustomObject]@{
      DeviceID = [string]$_.DeviceID
      DeviceName = [string]$_.Name
      FriendlyName = [string]$_.Caption
      DeviceClass = [string]$_.PNPClass
      Manufacturer = [string]$_.Manufacturer
      DriverProviderName = ''
      DriverVersion = ''
      DriverDate = ''
      InfName = ''
      HardWareID = ($hwIds -join '|')
      IsSigned = $false
      Signer = ''
      Status = [string]$_.Status
      ProblemCode = [int]$_.ConfigManagerErrorCode
    }
  }
} catch {}

$drivers | ConvertTo-Json -Depth 3 -Compress
`;

  const res = await runPowerShell(script, 45_000);
  if (res.exitCode !== 0 && !res.stdout) {
    throw new Error(res.stderr || 'Failed to scan Windows drivers via WMI/CIM');
  }

  const parsed = extractJsonFromStdout<RawPnpDriver | RawPnpDriver[]>(res.stdout);
  const rawList: RawPnpDriver[] = !parsed ? [] : Array.isArray(parsed) ? parsed : [parsed];

  const now = new Date();
  const dedup = new Map<string, InstalledDriver>();

  for (const row of rawList) {
    const deviceName = (row.FriendlyName || row.DeviceName || '').trim();
    if (!deviceName) continue;

    const deviceId = (row.DeviceID || `${deviceName}-${row.InfName || ''}`).trim();
    const hardwareIds = (row.HardWareID || '')
      .split('|')
      .map((s) => s.trim())
      .filter(Boolean);

    const deviceClass = (row.DeviceClass || 'Other').trim();
    const manufacturer = (row.Manufacturer || '').trim() || 'Unknown';
    const driverProvider = (row.DriverProviderName || manufacturer).trim();
    const driverVersion = (row.DriverVersion || '').trim() || '0.0.0.0';
    const driverDate = parseDriverDateToIso(row.DriverDate);
    const ageDays = computeAgeDays(driverDate, now);
    const category = classifyDriverCategory(deviceClass, deviceName);
    const pciVendorId = extractPciVendorId(hardwareIds);
    const vendorKey = detectVendorKey(manufacturer, driverProvider, deviceName, pciVendorId);
    const problemCode = Number(row.ProblemCode || 0);
    const isSigned = Boolean(row.IsSigned);
    const isMicrosoftGeneric =
      driverProvider.toLowerCase().includes('microsoft') &&
      (row.InfName || '').toLowerCase().startsWith('oem') === false;

    let status: 'ok' | 'warning' | 'error' = 'ok';
    if (problemCode !== 0 && problemCode !== 22) {
      status = 'error';
    } else if (!isSigned || problemCode === 22 || (ageDays !== null && ageDays > 365 * 4 && !isMicrosoftGeneric)) {
      status = 'warning';
    }

    const item: InstalledDriver = {
      id: deviceId,
      deviceId,
      deviceName: (row.DeviceName || deviceName).trim(),
      friendlyName: deviceName,
      deviceClass,
      category,
      manufacturer,
      driverProvider,
      driverVersion,
      driverDate,
      ageDays,
      infName: (row.InfName || '').trim(),
      hardwareIds,
      primaryHardwareId: hardwareIds[0] || '',
      isSigned,
      signer: (row.Signer || '').trim(),
      status,
      problemCode,
      problemSummary: describeProblemCode(problemCode, lang),
      isSystemCritical: isSystemCriticalDriver(category, deviceClass, deviceName),
      isMicrosoftGeneric,
      vendorKey,
      pciVendorId,
    };

    dedup.set(deviceId, item);
  }

  return Array.from(dedup.values()).sort((a, b) => {
    const rank = (d: InstalledDriver) => (d.status === 'error' ? 0 : d.status === 'warning' ? 1 : 2);
    const rDiff = rank(a) - rank(b);
    if (rDiff !== 0) return rDiff;
    return a.friendlyName.localeCompare(b.friendlyName);
  });
}

export async function getSystemHardwareSummary(): Promise<SystemHardwareSummary> {
  const script = `
$os = Get-CimInstance Win32_OperatingSystem -ErrorAction SilentlyContinue | Select-Object -First 1
$cpu = Get-CimInstance Win32_Processor -ErrorAction SilentlyContinue | Select-Object -First 1
$mb = Get-CimInstance Win32_BaseBoard -ErrorAction SilentlyContinue | Select-Object -First 1
$bios = Get-CimInstance Win32_BIOS -ErrorAction SilentlyContinue | Select-Object -First 1
$disk = Get-CimInstance Win32_LogicalDisk -Filter "DeviceID='C:'" -ErrorAction SilentlyContinue | Select-Object -First 1
$gpus = @(Get-CimInstance Win32_VideoController -ErrorAction SilentlyContinue | ForEach-Object {
  [PSCustomObject]@{
    name = [string]$_.Name
    driverVersion = [string]$_.DriverVersion
    driverDate = if ($_.DriverDate) { $_.DriverDate.ToString('yyyy-MM-dd') } else { '' }
    vram = [int64]$_.AdapterRAM
  }
})

[PSCustomObject]@{
  osName = [string]$os.Caption
  osVersion = [string]$os.Version
  osBuild = [string]$os.BuildNumber
  cpuName = [string]$cpu.Name
  cpuCores = [int]$cpu.NumberOfLogicalProcessors
  mbManufacturer = [string]$mb.Manufacturer
  mbProduct = [string]$mb.Product
  biosManufacturer = [string]$bios.Manufacturer
  biosVersion = [string]$bios.SMBIOSBIOSVersion
  biosDate = if ($bios.ReleaseDate) { $bios.ReleaseDate.ToString('yyyy-MM-dd') } else { '' }
  diskTotal = [int64]$disk.Size
  diskFree = [int64]$disk.FreeSpace
  gpus = $gpus
} | ConvertTo-Json -Depth 4 -Compress
`;

  const [res, isAdmin] = await Promise.all([runPowerShell(script, 20_000), checkIsElevated()]);
  const raw = extractJsonFromStdout<RawHardwareJson>(res.stdout) || {};
  const isStorePackage = Boolean(process.windowsStore);

  return {
    computerName: os.hostname(),
    osName: (raw.osName || 'Windows').replace(/^Microsoft\s+/i, '').trim(),
    osVersion: raw.osVersion || os.release(),
    osBuild: raw.osBuild || '',
    architecture: os.arch(),
    cpuName: (raw.cpuName || os.cpus()[0]?.model || 'Unknown CPU').trim(),
    cpuCores: raw.cpuCores || os.cpus().length,
    motherboardManufacturer: (raw.mbManufacturer || 'Unknown').trim(),
    motherboardProduct: (raw.mbProduct || 'Unknown').trim(),
    biosManufacturer: (raw.biosManufacturer || '').trim(),
    biosVersion: (raw.biosVersion || 'Unknown').trim(),
    biosDate: parseDriverDateToIso(raw.biosDate),
    gpus: (raw.gpus || [])
      .filter((g) => Boolean(g?.name))
      .map((g) => ({
        name: (g.name || '').trim(),
        driverVersion: (g.driverVersion || '').trim(),
        driverDate: parseDriverDateToIso(g.driverDate),
        vramBytes: Number(g.vram || 0),
      })),
    totalMemBytes: os.totalmem(),
    freeMemBytes: os.freemem(),
    diskTotalBytes: Number(raw.diskTotal || 0),
    diskFreeBytes: Number(raw.diskFree || 0),
    isAdmin,
    isStorePackage,
  };
}

let cachedDisk: { total: number; free: number; at: number } | null = null;

export async function getLiveTelemetry(): Promise<TelemetrySnapshot> {
  const now = Date.now();
  if (!cachedDisk || now - cachedDisk.at > 60_000) {
    const res = await runPowerShell(
      `$d = Get-CimInstance Win32_LogicalDisk -Filter "DeviceID='C:'" -ErrorAction SilentlyContinue | Select-Object -First 1; [PSCustomObject]@{ t = [int64]$d.Size; f = [int64]$d.FreeSpace } | ConvertTo-Json -Compress`,
      8_000,
    );
    const parsed = extractJsonFromStdout<{ t?: number; f?: number }>(res.stdout);
    if (parsed && parsed.t) {
      cachedDisk = { total: Number(parsed.t), free: Number(parsed.f || 0), at: now };
    }
  }

  return {
    totalMemBytes: os.totalmem(),
    freeMemBytes: os.freemem(),
    diskTotalBytes: cachedDisk?.total || 0,
    diskFreeBytes: cachedDisk?.free || 0,
    uptimeSeconds: os.uptime(),
  };
}
