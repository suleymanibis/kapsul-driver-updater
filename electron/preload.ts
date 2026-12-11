import { contextBridge, ipcRenderer } from 'electron';
import type {
  AppSettings,
  DriverBackupSnapshot,
  DriverHistoryEntry,
  DriverScanSummary,
  DriverStorePackage,
  InstallResult,
  OperationProgress,
  RestorePointInfo,
  SystemHardwareSummary,
  TelemetrySnapshot,
  UpdateState,
} from '../shared/types';

export interface KapsulDriverApi {
  window: {
    minimize: () => Promise<void>;
    maximize: () => Promise<boolean>;
    close: () => Promise<void>;
    isMaximized: () => Promise<boolean>;
    onMaximizedChange: (cb: (isMax: boolean) => void) => () => void;
  };
  settings: {
    load: () => Promise<AppSettings>;
    save: (partial: Partial<AppSettings>) => Promise<AppSettings>;
    chooseBackupDir: () => Promise<string | null>;
  };
  history: {
    list: () => Promise<DriverHistoryEntry[]>;
    clear: () => Promise<void>;
  };
  system: {
    telemetry: () => Promise<TelemetrySnapshot>;
    hardware: () => Promise<SystemHardwareSummary>;
    openTool: (tool: 'devmgmt' | 'windowsupdate' | 'rstrui') => Promise<boolean>;
    restartAsAdmin: () => Promise<boolean>;
  };
  drivers: {
    scan: () => Promise<DriverScanSummary>;
    installUpdates: (payload: {
      updateIds: string[];
      createRestorePoint: boolean;
      createBackup: boolean;
    }) => Promise<InstallResult>;
    toggleIgnore: (updateId: string) => Promise<{ ignored: boolean; ignoredUpdateIds: string[] }>;
  };
  backups: {
    list: () => Promise<DriverBackupSnapshot[]>;
    create: (note?: string) => Promise<{ ok: boolean; snapshot?: DriverBackupSnapshot; error?: string }>;
    restore: (folderPath: string) => Promise<{ ok: boolean; output?: string; error?: string }>;
    delete: (folderPath: string) => Promise<boolean>;
    openFolder: (folderPath?: string) => Promise<void>;
  };
  restorePoints: {
    list: () => Promise<RestorePointInfo[]>;
    create: (description?: string) => Promise<{ ok: boolean; error?: string }>;
  };
  driverStore: {
    list: () => Promise<DriverStorePackage[]>;
    removeOld: (publishedName: string) => Promise<{ ok: boolean; error?: string }>;
  };
  report: {
    export: () => Promise<{ ok: boolean; filePath?: string }>;
  };
  shell: {
    openExternal: (url: string) => Promise<boolean>;
  };
  updater: {
    getState: () => Promise<UpdateState>;
    check: (opts?: { silent?: boolean }) => Promise<UpdateState>;
    download: () => Promise<UpdateState>;
    cancelDownload: () => Promise<UpdateState>;
    install: () => Promise<{ ok: boolean; error?: string }>;
    skipVersion: (version: string | null) => Promise<UpdateState>;
    onStateChange: (cb: (state: UpdateState) => void) => () => void;
  };
  onProgress: (cb: (progress: OperationProgress) => void) => () => void;
}

const api: KapsulDriverApi = {
  window: {
    minimize: () => ipcRenderer.invoke('window:minimize'),
    maximize: () => ipcRenderer.invoke('window:maximize'),
    close: () => ipcRenderer.invoke('window:close'),
    isMaximized: () => ipcRenderer.invoke('window:isMaximized'),
    onMaximizedChange: (cb) => {
      const listener = (_ev: unknown, isMax: boolean) => cb(isMax);
      ipcRenderer.on('window:maximized', listener);
      return () => ipcRenderer.removeListener('window:maximized', listener);
    },
  },
  settings: {
    load: () => ipcRenderer.invoke('settings:load'),
    save: (partial) => ipcRenderer.invoke('settings:save', partial),
    chooseBackupDir: () => ipcRenderer.invoke('settings:chooseBackupDir'),
  },
  history: {
    list: () => ipcRenderer.invoke('history:list'),
    clear: () => ipcRenderer.invoke('history:clear'),
  },
  system: {
    telemetry: () => ipcRenderer.invoke('system:telemetry'),
    hardware: () => ipcRenderer.invoke('system:hardware'),
    openTool: (tool) => ipcRenderer.invoke('system:openTool', tool),
    restartAsAdmin: () => ipcRenderer.invoke('system:restartAsAdmin'),
  },
  drivers: {
    scan: () => ipcRenderer.invoke('drivers:scan'),
    installUpdates: (payload) => ipcRenderer.invoke('drivers:installUpdates', payload),
    toggleIgnore: (updateId) => ipcRenderer.invoke('drivers:toggleIgnore', updateId),
  },
  backups: {
    list: () => ipcRenderer.invoke('backups:list'),
    create: (note) => ipcRenderer.invoke('backups:create', note),
    restore: (folderPath) => ipcRenderer.invoke('backups:restore', folderPath),
    delete: (folderPath) => ipcRenderer.invoke('backups:delete', folderPath),
    openFolder: (folderPath) => ipcRenderer.invoke('backups:openFolder', folderPath),
  },
  restorePoints: {
    list: () => ipcRenderer.invoke('restorePoints:list'),
    create: (description) => ipcRenderer.invoke('restorePoints:create', description),
  },
  driverStore: {
    list: () => ipcRenderer.invoke('driverStore:list'),
    removeOld: (publishedName) => ipcRenderer.invoke('driverStore:removeOld', publishedName),
  },
  report: {
    export: () => ipcRenderer.invoke('report:export'),
  },
  shell: {
    openExternal: (url) => ipcRenderer.invoke('shell:openExternal', url),
  },
  updater: {
    getState: () => ipcRenderer.invoke('updater:getState'),
    check: (opts) => ipcRenderer.invoke('updater:check', opts),
    download: () => ipcRenderer.invoke('updater:download'),
    cancelDownload: () => ipcRenderer.invoke('updater:cancelDownload'),
    install: () => ipcRenderer.invoke('updater:install'),
    skipVersion: (version) => ipcRenderer.invoke('updater:skipVersion', version),
    onStateChange: (cb) => {
      const listener = (_ev: unknown, state: UpdateState) => cb(state);
      ipcRenderer.on('updater:stateChange', listener);
      return () => ipcRenderer.removeListener('updater:stateChange', listener);
    },
  },
  onProgress: (cb) => {
    const listener = (_ev: unknown, progress: OperationProgress) => cb(progress);
    ipcRenderer.on('operation:progress', listener);
    return () => ipcRenderer.removeListener('operation:progress', listener);
  },
};

contextBridge.exposeInMainWorld('kapsulDriver', api);
