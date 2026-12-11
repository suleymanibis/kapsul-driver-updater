import type { InstalledDriver, InstallResult, PendingDriverUpdate } from '../../shared/types';
import {
  classifyDriverCategory,
  isSystemCriticalDriver,
  matchHardwareId,
  parseDriverDateToIso,
} from '../../shared/driverUtils';
import { extractJsonFromStdout, runElevatedPowerShell, runPowerShell } from './elevatedRunner';

interface RawWuaDriverUpdate {
  UpdateID?: string;
  Title?: string;
  Description?: string;
  DriverClass?: string;
  DriverManufacturer?: string;
  DriverProvider?: string;
  DriverModel?: string;
  DriverVerDate?: string;
  HardwareIDs?: string[];
  MaxDownloadSize?: number;
  RebootRequired?: boolean;
  IsDownloaded?: boolean;
  SupportUrl?: string;
}

export async function scanWuaDriverUpdates(
  installedDrivers: InstalledDriver[],
  ignoredIds: string[] = [],
): Promise<{ updates: PendingDriverUpdate[]; error: string | null }> {
  const script = `
$session = New-Object -ComObject Microsoft.Update.Session
$searcher = $session.CreateUpdateSearcher()
$searcher.Online = $true
$result = $searcher.Search("IsInstalled=0 and Type='Driver' and IsHidden=0")
$items = @()
foreach ($u in $result.Updates) {
  $hwList = @()
  try {
    if ($u.DriverHardwareID) { $hwList += [string]$u.DriverHardwareID }
  } catch {}
  $supportUrl = ''
  try {
    if ($u.MoreInfoUrls -and $u.MoreInfoUrls.Count -gt 0) {
      $supportUrl = [string]$u.MoreInfoUrls.Item(0)
    }
  } catch {}
  $items += [PSCustomObject]@{
    UpdateID = [string]$u.Identity.UpdateID
    Title = [string]$u.Title
    Description = [string]$u.Description
    DriverClass = [string]$u.DriverClass
    DriverManufacturer = [string]$u.DriverManufacturer
    DriverProvider = [string]$u.DriverProvider
    DriverModel = [string]$u.DriverModel
    DriverVerDate = if ($u.DriverVerDate) { $u.DriverVerDate.ToString('yyyy-MM-dd') } else { '' }
    HardwareIDs = $hwList
    MaxDownloadSize = [int64]$u.MaxDownloadSize
    RebootRequired = [bool]$u.InstallationBehavior.RebootBehavior -ne 0
    IsDownloaded = [bool]$u.IsDownloaded
    SupportUrl = $supportUrl
  }
}
$items | ConvertTo-Json -Depth 4 -Compress
`;

  const res = await runPowerShell(script, 90_000);
  if (res.exitCode !== 0 && !res.stdout) {
    return {
      updates: [],
      error: res.stderr || 'Windows Update Agent query failed',
    };
  }

  const parsed = extractJsonFromStdout<RawWuaDriverUpdate | RawWuaDriverUpdate[]>(res.stdout);
  const rawList: RawWuaDriverUpdate[] = !parsed ? [] : Array.isArray(parsed) ? parsed : [parsed];
  const ignoredSet = new Set(ignoredIds);

  const updates: PendingDriverUpdate[] = rawList
    .filter((u) => Boolean(u?.UpdateID && u?.Title))
    .map((u) => {
      const updateId = String(u.UpdateID).trim();
      const title = String(u.Title).trim();
      const hardwareIds = Array.isArray(u.HardwareIDs) ? u.HardwareIDs.filter(Boolean) : [];
      const driverClass = String(u.DriverClass || '').trim();
      const model = String(u.DriverModel || title).trim();
      const category = classifyDriverCategory(driverClass, `${title} ${model}`);

      // Extract version number if present in title (e.g., "Intel - Net - 23.100.0.4")
      const verMatch = /(\d+\.\d+\.\d+(?:\.\d+)?)/.exec(title);
      const availableVersion = verMatch ? verMatch[1] : null;
      const availableDate = parseDriverDateToIso(u.DriverVerDate);

      // Match against installed driver by hardware ID first, then name similarity
      let matched: InstalledDriver | undefined = installedDrivers.find((d) =>
        matchHardwareId(hardwareIds, d),
      );
      if (!matched && model) {
        const lowerModel = model.toLowerCase();
        matched = installedDrivers.find(
          (d) =>
            d.friendlyName.toLowerCase().includes(lowerModel) ||
            lowerModel.includes(d.friendlyName.toLowerCase()),
        );
      }

      return {
        id: `wua:${updateId}`,
        updateId,
        source: 'wua',
        title,
        description: String(u.Description || '').trim(),
        driverClass,
        category,
        manufacturer: String(u.DriverManufacturer || u.DriverProvider || 'Microsoft').trim(),
        provider: String(u.DriverProvider || u.DriverManufacturer || 'Windows Update').trim(),
        model,
        availableVersion,
        availableDate,
        installedVersion: matched?.driverVersion || null,
        installedDate: matched?.driverDate || null,
        hardwareIds,
        matchedDeviceId: matched?.deviceId || null,
        matchedDeviceName: matched?.friendlyName || null,
        sizeBytes: Number(u.MaxDownloadSize || 0),
        rebootRequired: Boolean(u.RebootRequired),
        isDownloaded: Boolean(u.IsDownloaded),
        isCritical: isSystemCriticalDriver(category, driverClass, `${title} ${model}`),
        isIgnored: ignoredSet.has(updateId) || ignoredSet.has(`wua:${updateId}`),
        supportUrl: u.SupportUrl || undefined,
      };
    });

  return { updates, error: null };
}

export async function installWuaDriverUpdates(updateIds: string[]): Promise<InstallResult> {
  if (!updateIds.length) {
    return {
      success: false,
      installedCount: 0,
      failedCount: 0,
      rebootRequired: false,
      results: [],
      error: 'No updates selected',
    };
  }

  // Strip prefix if present and sanitize to GUID-safe chars
  const cleanIds = updateIds
    .map((id) => id.replace(/^wua:/, '').trim())
    .filter((id) => /^[a-zA-Z0-9-]+$/.test(id));

  if (!cleanIds.length) {
    return {
      success: false,
      installedCount: 0,
      failedCount: updateIds.length,
      rebootRequired: false,
      results: [],
      error: 'Invalid update identifiers',
    };
  }

  const idsLiteral = cleanIds.map((id) => `'${id}'`).join(', ');
  const script = `
$targetIds = @(${idsLiteral})
$session = New-Object -ComObject Microsoft.Update.Session
$searcher = $session.CreateUpdateSearcher()
$searcher.Online = $true
$searchResult = $searcher.Search("IsInstalled=0 and Type='Driver' and IsHidden=0")

$toDownload = New-Object -ComObject Microsoft.Update.UpdateColl
foreach ($u in $searchResult.Updates) {
  if ($targetIds -contains [string]$u.Identity.UpdateID) {
    if ($u.EulaAccepted -eq $false) { $u.AcceptEula() }
    [void]$toDownload.Add($u)
  }
}

if ($toDownload.Count -eq 0) {
  [PSCustomObject]@{
    success = $false
    installedCount = 0
    failedCount = $targetIds.Count
    rebootRequired = $false
    results = @()
    error = 'Selected driver updates are no longer pending in Windows Update.'
  } | ConvertTo-Json -Depth 5 -Compress
  exit 0
}

$downloader = $session.CreateUpdateDownloader()
$downloader.Updates = $toDownload
$dlResult = $downloader.Download()

$toInstall = New-Object -ComObject Microsoft.Update.UpdateColl
foreach ($u in $toDownload) {
  if ($u.IsDownloaded) {
    [void]$toInstall.Add($u)
  }
}

$results = @()
$installedCount = 0
$failedCount = 0
$rebootRequired = $false

if ($toInstall.Count -gt 0) {
  $installer = $session.CreateUpdateInstaller()
  $installer.Updates = $toInstall
  $instResult = $installer.Install()
  if ($instResult.RebootRequired) { $rebootRequired = $true }

  for ($i = 0; $i -lt $toInstall.Count; $i++) {
    $u = $toInstall.Item($i)
    $r = $instResult.GetUpdateResult($i)
    $ok = ($r.ResultCode -eq 2)
    if ($ok) { $installedCount++ } else { $failedCount++ }
    if ($r.RebootRequired) { $rebootRequired = $true }
    $results += [PSCustomObject]@{
      updateId = [string]$u.Identity.UpdateID
      title = [string]$u.Title
      ok = $ok
      rebootRequired = [bool]$r.RebootRequired
      message = "ResultCode=$($r.ResultCode) HResult=0x$($r.HResult.ToString('X8'))"
    }
  }
} else {
  $failedCount = $toDownload.Count
}

[PSCustomObject]@{
  success = ($installedCount -gt 0 -and $failedCount -eq 0)
  installedCount = $installedCount
  failedCount = $failedCount
  rebootRequired = $rebootRequired
  results = $results
  error = if ($installedCount -eq 0) { "Download/Install failed (DL ResultCode=$($dlResult.ResultCode))" } else { $null }
} | ConvertTo-Json -Depth 5 -Compress
`;

  const res = await runElevatedPowerShell(script, 300_000);
  if (res.exitCode === 1223) {
    return {
      success: false,
      installedCount: 0,
      failedCount: cleanIds.length,
      rebootRequired: false,
      results: [],
      error: 'UAC_CANCELLED',
    };
  }

  const parsed = extractJsonFromStdout<InstallResult>(res.stdout);
  if (!parsed) {
    return {
      success: false,
      installedCount: 0,
      failedCount: cleanIds.length,
      rebootRequired: false,
      results: [],
      error: res.stderr || 'Windows Update driver installation failed',
    };
  }
  return parsed;
}
