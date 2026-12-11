export type AppLang = 'tr' | 'en';
export type AppTheme = 'dark' | 'light';

export type ActiveTab =
  | 'home'
  | 'updates'
  | 'drivers'
  | 'issues'
  | 'vendors'
  | 'backups'
  | 'history'
  | 'settings'
  | 'about';

export type DriverCategory =
  | 'gpu'
  | 'network'
  | 'audio'
  | 'chipset'
  | 'storage'
  | 'bluetooth'
  | 'usb'
  | 'display'
  | 'input'
  | 'firmware'
  | 'other';

export type DriverHealthStatus = 'ok' | 'warning' | 'error' | 'update';

export interface InstalledDriver {
  id: string;
  deviceId: string;
  deviceName: string;
  friendlyName: string;
  deviceClass: string;
  category: DriverCategory;
  manufacturer: string;
  driverProvider: string;
  driverVersion: string;
  driverDate: string | null; // ISO YYYY-MM-DD
  ageDays: number | null;
  infName: string;
  hardwareIds: string[];
  primaryHardwareId: string;
  isSigned: boolean;
  signer: string;
  status: 'ok' | 'warning' | 'error';
  problemCode: number;
  problemSummary: string | null;
  isSystemCritical: boolean;
  isMicrosoftGeneric: boolean;
  vendorKey: VendorKey | null;
  pciVendorId: string | null;
}

export type VendorKey = 'nvidia' | 'amd' | 'intel' | 'realtek' | 'qualcomm' | 'mediatek' | 'other';

export interface PendingDriverUpdate {
  id: string;
  updateId: string;
  source: 'wua' | 'vendor';
  title: string;
  description: string;
  driverClass: string;
  category: DriverCategory;
  manufacturer: string;
  provider: string;
  model: string;
  availableVersion: string | null;
  availableDate: string | null;
  installedVersion: string | null;
  installedDate: string | null;
  hardwareIds: string[];
  matchedDeviceId: string | null;
  matchedDeviceName: string | null;
  sizeBytes: number;
  rebootRequired: boolean;
  isDownloaded: boolean;
  isCritical: boolean;
  isIgnored: boolean;
  downloadUrl?: string;
  supportUrl?: string;
}

export interface VendorAdvisory {
  id: string;
  vendor: VendorKey;
  vendorName: string;
  deviceName: string;
  deviceId: string;
  category: DriverCategory;
  installedVersion: string;
  installedDate: string | null;
  latestVersion: string | null;
  latestReleaseDate: string | null;
  status: 'up-to-date' | 'update-available' | 'age-warning' | 'check-portal';
  officialPortalUrl: string;
  catalogSearchUrl: string;
  directDownloadUrl?: string;
  wingetId?: string;
  notes: string;
}

export interface SystemHardwareSummary {
  computerName: string;
  osName: string;
  osVersion: string;
  osBuild: string;
  architecture: string;
  cpuName: string;
  cpuCores: number;
  motherboardManufacturer: string;
  motherboardProduct: string;
  biosManufacturer: string;
  biosVersion: string;
  biosDate: string | null;
  gpus: Array<{
    name: string;
    driverVersion: string;
    driverDate: string | null;
    vramBytes: number;
  }>;
  totalMemBytes: number;
  freeMemBytes: number;
  diskTotalBytes: number;
  diskFreeBytes: number;
  isAdmin: boolean;
  isStorePackage: boolean;
}

export interface DriverScanSummary {
  scannedAt: string;
  durationMs: number;
  drivers: InstalledDriver[];
  updates: PendingDriverUpdate[];
  advisories: VendorAdvisory[];
  hardware: SystemHardwareSummary;
  wuaError: string | null;
  vendorError: string | null;
}

export interface DriverBackupSnapshot {
  id: string;
  name: string;
  createdAt: string;
  folderPath: string;
  driverCount: number;
  sizeBytes: number;
  note: string;
  scope: 'all' | 'selected';
  infFiles: string[];
}

export interface DriverStorePackage {
  publishedName: string; // e.g., oem12.inf
  originalName: string;
  provider: string;
  className: string;
  version: string;
  date: string | null;
  signer: string;
  isDuplicateOlder: boolean;
}

export interface RestorePointInfo {
  sequenceNumber: number;
  description: string;
  createdAt: string;
  type: string;
}

export interface DriverHistoryEntry {
  id: string;
  timestamp: string;
  action:
    | 'scan'
    | 'update-install'
    | 'backup-create'
    | 'backup-restore'
    | 'restore-point'
    | 'store-clean'
    | 'ignore-toggle'
    | 'error';
  status: 'success' | 'warning' | 'error';
  title: string;
  details: string;
  deviceName?: string;
  previousVersion?: string;
  newVersion?: string;
}

export interface AppSettings {
  theme: AppTheme;
  lang: AppLang;
  autoCreateRestorePoint: boolean;
  autoBackupBeforeUpdate: boolean;
  includeVendorChecks: boolean;
  showMicrosoftCoreDrivers: boolean;
  backupDirectory: string;
  ignoredUpdateIds: string[];
  scanOnLaunch: boolean;
  checkUpdatesFrequency: 'manual' | 'daily' | 'weekly';
  autoCheckAppUpdates: boolean;
  skippedUpdateVersion: string | null;
}

export type UpdateInstallMode = 'installer' | 'portable' | 'store';
export type StoreUpdateAvailability = 'live' | 'pending-certification' | 'unknown';
export type UpdateStatus =
  | 'idle'
  | 'checking'
  | 'available'
  | 'up-to-date'
  | 'downloading'
  | 'downloaded'
  | 'installing'
  | 'error';

export interface UpdateReleaseInfo {
  version: string;
  tagName: string;
  name: string;
  notes: string;
  publishedAt: string;
  releaseUrl: string;
  assetName: string | null;
  downloadUrl: string | null;
  assetSize: number;
  expectedSha256: string | null;
  installMode: UpdateInstallMode;
  storeAvailability?: StoreUpdateAvailability;
  storeLiveVersion?: string | null;
}

export interface UpdateState {
  status: UpdateStatus;
  currentVersion: string;
  installMode: UpdateInstallMode;
  release: UpdateReleaseInfo | null;
  skippedVersion: string | null;
  percent: number;
  downloadedBytes: number;
  totalBytes: number;
  bytesPerSec: number;
  downloadedPath: string | null;
  verifiedSha256: boolean;
  pendingStoreVersion: string | null;
  lastCheckedAt: string | null;
  errorMessage: string | null;
}

export interface OperationProgress {
  operation: 'scan' | 'install' | 'backup' | 'restore' | 'restore-point';
  stage: string;
  percent: number;
  currentItem?: string;
  done?: boolean;
  error?: string;
}

export interface InstallResult {
  success: boolean;
  installedCount: number;
  failedCount: number;
  rebootRequired: boolean;
  backupCreated?: string;
  restorePointCreated?: boolean;
  results: Array<{
    updateId: string;
    title: string;
    ok: boolean;
    rebootRequired: boolean;
    message: string;
  }>;
  error?: string;
}

export interface TelemetrySnapshot {
  totalMemBytes: number;
  freeMemBytes: number;
  diskTotalBytes: number;
  diskFreeBytes: number;
  uptimeSeconds: number;
}
