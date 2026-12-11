import { app, BrowserWindow, dialog, ipcMain, shell } from 'electron';
import path from 'node:path';
import fs from 'node:fs/promises';
import { execFile } from 'node:child_process';
import type { AppSettings, DriverScanSummary, OperationProgress } from '../shared/types';
import {
  getLiveTelemetry,
  getSystemHardwareSummary,
  scanInstalledDrivers,
} from './services/hardwareScanner';
import { installWuaDriverUpdates, scanWuaDriverUpdates } from './services/wuaDriverService';
import { buildVendorAdvisories } from './services/vendorAdvisorService';
import {
  createDriverBackup,
  createSystemRestorePoint,
  deleteDriverBackup,
  listBackupSnapshots,
  listDriverStorePackages,
  listSystemRestorePoints,
  removeOldDriverStorePackage,
  restoreDriverBackup,
} from './services/driverBackupService';
import { StorageService } from './services/storageService';
import { runPowerShell } from './services/elevatedRunner';
import { appUpdater } from './services/appUpdater';

let mainWindow: BrowserWindow | null = null;
let storage: StorageService;
let lastScan: DriverScanSummary | null = null;

// Single-instance lock (Kapsül UX rule: focus existing window instead of opening duplicates)
const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });
}

function sendProgress(progress: OperationProgress) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('operation:progress', progress);
  }
}

function resolveIconPath(): string {
  const candidates = [
    path.join(process.resourcesPath || '', 'icon.png'),
    path.join(__dirname, '../../build/icon.png'),
    path.join(process.cwd(), 'build/icon.png'),
  ];
  return candidates[0];
}

async function createMainWindow() {
  const settings = await storage.loadSettings();

  mainWindow = new BrowserWindow({
    width: 1260,
    height: 820,
    minWidth: 980,
    minHeight: 660,
    frame: false,
    titleBarStyle: 'hidden',
    backgroundColor: settings.theme === 'light' ? '#f7f7f8' : '#070708',
    show: false,
    icon: resolveIconPath(),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
  });

  mainWindow.on('maximize', () => {
    mainWindow?.webContents.send('window:maximized', true);
  });
  mainWindow.on('unmaximize', () => {
    mainWindow?.webContents.send('window:maximized', false);
  });

  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) {
    await mainWindow.loadURL(devUrl);
  } else {
    await mainWindow.loadFile(path.join(__dirname, '../../dist/index.html'));
  }
}

function registerIpcHandlers() {
  // Window controls
  ipcMain.handle('window:minimize', () => mainWindow?.minimize());
  ipcMain.handle('window:maximize', () => {
    if (!mainWindow) return false;
    if (mainWindow.isMaximized()) {
      mainWindow.unmaximize();
      return false;
    }
    mainWindow.maximize();
    return true;
  });
  ipcMain.handle('window:close', () => mainWindow?.close());
  ipcMain.handle('window:isMaximized', () => mainWindow?.isMaximized() ?? false);

  // Settings & History
  ipcMain.handle('settings:load', () => storage.loadSettings());
  ipcMain.handle('settings:save', (_ev, partial: Partial<AppSettings>) =>
    storage.saveSettings(partial),
  );
  ipcMain.handle('settings:chooseBackupDir', async () => {
    if (!mainWindow) return null;
    const result = await dialog.showOpenDialog(mainWindow, {
      properties: ['openDirectory', 'createDirectory'],
    });
    if (result.canceled || !result.filePaths[0]) return null;
    await storage.saveSettings({ backupDirectory: result.filePaths[0] });
    return result.filePaths[0];
  });
  ipcMain.handle('history:list', () => storage.loadHistory());
  ipcMain.handle('history:clear', () => storage.clearHistory());

  // Live telemetry
  ipcMain.handle('system:telemetry', () => getLiveTelemetry());
  ipcMain.handle('system:hardware', () => getSystemHardwareSummary());

  // Full driver scan (CIM inventory + WUA official updates + Vendor advisories)
  ipcMain.handle('drivers:scan', async () => {
    const started = Date.now();
    const settings = await storage.loadSettings();
    const lang = settings.lang;

    sendProgress({
      operation: 'scan',
      stage: lang === 'en' ? 'Reading Windows hardware & driver inventory...' : 'Donanım ve kurulu sürücüler taranıyor...',
      percent: 18,
    });

    const [drivers, hardware] = await Promise.all([
      scanInstalledDrivers(lang),
      getSystemHardwareSummary(),
    ]);

    sendProgress({
      operation: 'scan',
      stage: lang === 'en' ? 'Querying Microsoft Windows Update Agent...' : 'Resmi Windows Update sürücüleri sorgulanıyor...',
      percent: 55,
    });

    const wuaRes = await scanWuaDriverUpdates(drivers, settings.ignoredUpdateIds);

    sendProgress({
      operation: 'scan',
      stage: lang === 'en' ? 'Checking official GPU & chipset vendors...' : 'Resmi ekran kartı ve yonga seti üreticileri kontrol ediliyor...',
      percent: 84,
    });

    const vendorRes = await buildVendorAdvisories(drivers, settings.includeVendorChecks, lang);

    const summary: DriverScanSummary = {
      scannedAt: new Date().toISOString(),
      durationMs: Date.now() - started,
      drivers,
      updates: wuaRes.updates,
      advisories: vendorRes.advisories,
      hardware,
      wuaError: wuaRes.error,
      vendorError: vendorRes.error,
    };

    lastScan = summary;

    const issueCount = drivers.filter((d) => d.status === 'error').length;
    const activeUpdates = wuaRes.updates.filter((u) => !u.isIgnored).length;

    await storage.appendHistory({
      action: 'scan',
      status: issueCount > 0 ? 'warning' : 'success',
      title: lang === 'en' ? 'Hardware Driver Scan Completed' : 'Donanım Sürücü Taraması Tamamlandı',
      details:
        lang === 'en'
          ? `${drivers.length} drivers scanned · ${activeUpdates} WUA updates · ${issueCount} device issues`
          : `${drivers.length} sürücü tarandı · ${activeUpdates} Windows güncellemesi · ${issueCount} sorunlu aygıt`,
    });

    sendProgress({
      operation: 'scan',
      stage: lang === 'en' ? 'Scan complete' : 'Tarama tamamlandı',
      percent: 100,
      done: true,
    });

    return summary;
  });

  // Install selected WUA updates with optional automatic backup + restore point
  ipcMain.handle(
    'drivers:installUpdates',
    async (
      _ev,
      payload: {
        updateIds: string[];
        createRestorePoint: boolean;
        createBackup: boolean;
      },
    ) => {
      const settings = await storage.loadSettings();
      const lang = settings.lang;
      let restorePointCreated = false;
      let backupCreated: string | undefined;

      if (payload.createRestorePoint) {
        sendProgress({
          operation: 'install',
          stage:
            lang === 'en'
              ? 'Creating Windows System Restore Point...'
              : 'Windows Sistem Geri Yükleme Noktası oluşturuluyor...',
          percent: 15,
        });
        const rp = await createSystemRestorePoint('Kapsul Driver Updater Pre-Update');
        if (rp.error === 'UAC_CANCELLED') {
          sendProgress({ operation: 'install', stage: 'Cancelled', percent: 100, done: true, error: 'UAC_CANCELLED' });
          return {
            success: false,
            installedCount: 0,
            failedCount: payload.updateIds.length,
            rebootRequired: false,
            results: [],
            error: 'UAC_CANCELLED',
          };
        }
        restorePointCreated = rp.ok;
      }

      if (payload.createBackup) {
        sendProgress({
          operation: 'install',
          stage:
            lang === 'en'
              ? 'Backing up current drivers via pnputil...'
              : 'Mevcut sürücüler pnputil ile yedekleniyor...',
          percent: 38,
        });
        const bk = await createDriverBackup(settings.backupDirectory, {
          note: lang === 'en' ? 'Auto backup before driver update' : 'Sürücü güncellemesi öncesi otomatik yedek',
        });
        if (bk.error === 'UAC_CANCELLED') {
          sendProgress({ operation: 'install', stage: 'Cancelled', percent: 100, done: true, error: 'UAC_CANCELLED' });
          return {
            success: false,
            installedCount: 0,
            failedCount: payload.updateIds.length,
            rebootRequired: false,
            results: [],
            error: 'UAC_CANCELLED',
          };
        }
        if (bk.ok && bk.snapshot) {
          backupCreated = bk.snapshot.name;
        }
      }

      sendProgress({
        operation: 'install',
        stage:
          lang === 'en'
            ? `Downloading & installing ${payload.updateIds.length} official driver update(s)...`
            : `${payload.updateIds.length} resmi sürücü güncellemesi indiriliyor ve kuruluyor...`,
        percent: 65,
      });

      const result = await installWuaDriverUpdates(payload.updateIds);
      result.backupCreated = backupCreated;
      result.restorePointCreated = restorePointCreated;

      await storage.appendHistory({
        action: 'update-install',
        status: result.success ? 'success' : result.installedCount > 0 ? 'warning' : 'error',
        title:
          lang === 'en'
            ? `Driver Update (${result.installedCount} installed)`
            : `Sürücü Güncelleme (${result.installedCount} kuruldu)`,
        details: result.error
          ? result.error
          : result.results.map((r) => `${r.title} (${r.ok ? 'OK' : r.message})`).join(' · '),
      });

      sendProgress({
        operation: 'install',
        stage: lang === 'en' ? 'Finished' : 'Tamamlandı',
        percent: 100,
        done: true,
        error: result.error,
      });

      return result;
    },
  );

  // Ignore / unignore specific update IDs
  ipcMain.handle('drivers:toggleIgnore', async (_ev, updateId: string) => {
    const settings = await storage.loadSettings();
    const clean = updateId.replace(/^wua:/, '');
    const set = new Set(settings.ignoredUpdateIds);
    const ignored = !set.has(clean);
    if (ignored) set.add(clean);
    else set.delete(clean);
    const next = await storage.saveSettings({ ignoredUpdateIds: Array.from(set) });
    return { ignored, ignoredUpdateIds: next.ignoredUpdateIds };
  });

  // Backup & Restore
  ipcMain.handle('backups:list', async () => {
    const settings = await storage.loadSettings();
    return listBackupSnapshots(settings.backupDirectory);
  });

  ipcMain.handle('backups:create', async (_ev, note?: string) => {
    const settings = await storage.loadSettings();
    const lang = settings.lang;
    sendProgress({
      operation: 'backup',
      stage:
        lang === 'en'
          ? 'Exporting installed OEM drivers with pnputil...'
          : 'Kurulu OEM sürücüleri pnputil ile dışa aktarılıyor...',
      percent: 40,
    });
    const res = await createDriverBackup(settings.backupDirectory, { note });
    await storage.appendHistory({
      action: 'backup-create',
      status: res.ok ? 'success' : 'error',
      title: lang === 'en' ? 'Driver Backup Created' : 'Sürücü Yedeği Oluşturuldu',
      details:
        res.ok && res.snapshot
          ? `${res.snapshot.driverCount} INF · ${res.snapshot.folderPath}`
          : res.error || 'Backup failed',
    });
    sendProgress({ operation: 'backup', stage: 'Done', percent: 100, done: true, error: res.error });
    return res;
  });

  ipcMain.handle('backups:restore', async (_ev, folderPath: string) => {
    const settings = await storage.loadSettings();
    const lang = settings.lang;
    sendProgress({
      operation: 'restore',
      stage:
        lang === 'en'
          ? 'Restoring driver snapshot via pnputil...'
          : 'Sürücü yedeği pnputil ile geri yükleniyor...',
      percent: 45,
    });
    const res = await restoreDriverBackup(folderPath);
    await storage.appendHistory({
      action: 'backup-restore',
      status: res.ok ? 'success' : 'error',
      title: lang === 'en' ? 'Driver Backup Restored' : 'Sürücü Yedeği Geri Yüklendi',
      details: res.ok ? folderPath : res.error || 'Restore failed',
    });
    sendProgress({ operation: 'restore', stage: 'Done', percent: 100, done: true, error: res.error });
    return res;
  });

  ipcMain.handle('backups:delete', async (_ev, folderPath: string) => {
    const settings = await storage.loadSettings();
    return deleteDriverBackup(folderPath, settings.backupDirectory);
  });

  ipcMain.handle('backups:openFolder', async (_ev, folderPath?: string) => {
    const settings = await storage.loadSettings();
    const target = folderPath || settings.backupDirectory;
    await fs.mkdir(target, { recursive: true }).catch(() => {});
    await shell.openPath(target);
  });

  // Restore points
  ipcMain.handle('restorePoints:list', () => listSystemRestorePoints());
  ipcMain.handle('restorePoints:create', async (_ev, description?: string) => {
    const settings = await storage.loadSettings();
    const res = await createSystemRestorePoint(description);
    await storage.appendHistory({
      action: 'restore-point',
      status: res.ok ? 'success' : 'error',
      title:
        settings.lang === 'en' ? 'System Restore Point Created' : 'Sistem Geri Yükleme Noktası Oluşturuldu',
      details: res.ok ? description || 'Kapsul Driver Updater Checkpoint' : res.error || 'Failed',
    });
    return res;
  });

  // Driver Store packages
  ipcMain.handle('driverStore:list', () => listDriverStorePackages());
  ipcMain.handle('driverStore:removeOld', async (_ev, publishedName: string) => {
    const settings = await storage.loadSettings();
    const res = await removeOldDriverStorePackage(publishedName);
    await storage.appendHistory({
      action: 'store-clean',
      status: res.ok ? 'success' : 'error',
      title:
        settings.lang === 'en'
          ? `Driver Store Package Removed (${publishedName})`
          : `Driver Store Paketi Kaldırıldı (${publishedName})`,
      details: res.ok ? publishedName : res.error || 'Failed',
    });
    return res;
  });

  // Export full hardware & driver JSON report
  ipcMain.handle('report:export', async () => {
    if (!mainWindow || !lastScan) return { ok: false };
    const defaultName = `kapsul-driver-report-${new Date().toISOString().slice(0, 10)}.json`;
    const saveRes = await dialog.showSaveDialog(mainWindow, {
      defaultPath: defaultName,
      filters: [{ name: 'JSON', extensions: ['json'] }],
    });
    if (saveRes.canceled || !saveRes.filePath) return { ok: false };
    await fs.writeFile(saveRes.filePath, JSON.stringify(lastScan, null, 2), 'utf8');
    return { ok: true, filePath: saveRes.filePath };
  });

  // Safe external links & Windows system utilities
  ipcMain.handle('shell:openExternal', async (_ev, url: string) => {
    if (typeof url !== 'string' || !/^(https:\/\/|ms-windows-store:\/\/)/i.test(url)) {
      return false;
    }
    await shell.openExternal(url);
    return true;
  });

  // In-app updater (GitHub Releases + Microsoft Store dual-source)
  ipcMain.handle('updater:getState', () => appUpdater.getState());
  ipcMain.handle('updater:check', (_ev, opts?: { silent?: boolean }) =>
    appUpdater.checkForUpdates(opts),
  );
  ipcMain.handle('updater:download', () => appUpdater.downloadUpdate());
  ipcMain.handle('updater:cancelDownload', () => appUpdater.cancelDownload());
  ipcMain.handle('updater:install', () => appUpdater.installUpdate());
  ipcMain.handle('updater:skipVersion', (_ev, version: string | null) =>
    appUpdater.skipVersion(version),
  );

  ipcMain.handle('system:openTool', async (_ev, tool: 'devmgmt' | 'windowsupdate' | 'rstrui') => {
    if (tool === 'devmgmt') {
      execFile('mmc.exe', ['devmgmt.msc'], { windowsHide: true });
    } else if (tool === 'windowsupdate') {
      await shell.openExternal('ms-settings:windowsupdate-optionalupdates');
    } else if (tool === 'rstrui') {
      execFile('rstrui.exe', [], { windowsHide: true });
    }
    return true;
  });

  ipcMain.handle('system:restartAsAdmin', async () => {
    const exePath = process.execPath.replace(/'/g, "''");
    const args = process.argv
      .slice(1)
      .map((a) => `'${a.replace(/'/g, "''")}'`)
      .join(', ');
    const argPart = args ? `-ArgumentList @(${args})` : '';
    const res = await runPowerShell(`Start-Process -FilePath '${exePath}' ${argPart} -Verb RunAs`, 15_000);
    if (res.exitCode === 0) {
      app.quit();
      return true;
    }
    return false;
  });
}

app.whenReady().then(async () => {
  storage = new StorageService(app.getPath('userData'));
  const settings = await storage.loadSettings();

  appUpdater.init({
    currentVersion: app.getVersion(),
    skippedVersion: settings.skippedUpdateVersion,
    installDir: path.dirname(process.execPath),
    onPersistSkippedVersion: async (ver) => {
      await storage.saveSettings({ skippedUpdateVersion: ver });
    },
    onQuitForInstall: () => {
      app.quit();
    },
  });

  appUpdater.onStateChange((state) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('updater:stateChange', state);
    }
  });

  registerIpcHandlers();
  await createMainWindow();

  if (settings.autoCheckAppUpdates) {
    setTimeout(() => {
      void appUpdater.checkForUpdates({ silent: true }).catch(() => {});
    }, 4500);
  }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
