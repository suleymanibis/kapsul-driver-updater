import { useCallback, useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import type {
  ActiveTab,
  AppLang,
  AppSettings,
  AppTheme,
  DriverBackupSnapshot,
  DriverHistoryEntry,
  DriverScanSummary,
  DriverStorePackage,
  OperationProgress,
  RestorePointInfo,
  TelemetrySnapshot,
  UpdateState,
} from '@shared/types';
import { I18nProvider } from './i18n';
import { TitleBar } from './components/TitleBar';
import { FloatingDock } from './components/FloatingDock';
import { CommandPalette } from './components/CommandPalette';
import { UpdateBanner, UpdateModal } from './components/UpdateBanner';
import { HomeHub } from './components/HomeHub';
import { UpdatesView } from './components/UpdatesView';
import { DriversView } from './components/DriversView';
import { VendorsView } from './components/VendorsView';
import { BackupsView } from './components/BackupsView';
import { HistoryView } from './components/HistoryView';
import { SettingsView } from './components/SettingsView';
import { AboutView } from './components/AboutView';

interface ToastState {
  message: string;
  tone: 'default' | 'safe' | 'warn' | 'danger';
}

const FALLBACK_SETTINGS: AppSettings = {
  theme: 'dark',
  lang: 'tr',
  autoCreateRestorePoint: true,
  autoBackupBeforeUpdate: true,
  includeVendorChecks: true,
  showMicrosoftCoreDrivers: false,
  backupDirectory: '',
  ignoredUpdateIds: [],
  scanOnLaunch: true,
  checkUpdatesFrequency: 'manual',
  autoCheckAppUpdates: true,
  skippedUpdateVersion: null,
};

export function App() {
  const [settings, setSettings] = useState<AppSettings>(FALLBACK_SETTINGS);
  const [activeTab, setActiveTab] = useState<ActiveTab>('home');
  const [paletteOpen, setPaletteOpen] = useState(false);

  const [scan, setScan] = useState<DriverScanSummary | null>(null);
  const [scanning, setScanning] = useState(false);
  const [installing, setInstalling] = useState(false);
  const [backupBusy, setBackupBusy] = useState(false);
  const [progress, setProgress] = useState<OperationProgress | null>(null);

  const [telemetry, setTelemetry] = useState<TelemetrySnapshot | null>(null);
  const [backups, setBackups] = useState<DriverBackupSnapshot[]>([]);
  const [restorePoints, setRestorePoints] = useState<RestorePointInfo[]>([]);
  const [storePackages, setStorePackages] = useState<DriverStorePackage[]>([]);
  const [history, setHistory] = useState<DriverHistoryEntry[]>([]);

  const [focusedDriverId, setFocusedDriverId] = useState<string | null>(null);
  const [updateState, setUpdateState] = useState<UpdateState | null>(null);
  const [updateModalOpen, setUpdateModalOpen] = useState(false);
  const [updateBannerDismissed, setUpdateBannerDismissed] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const initDoneRef = useRef(false);

  const notify = useCallback(
    (message: string, tone: ToastState['tone'] = 'default') => {
      setToast({ message, tone });
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = window.setTimeout(() => setToast(null), 4600);
    },
    [],
  );

  // Sync theme attribute on document root
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', settings.theme);
  }, [settings.theme]);

  const refreshBackupsAndHistory = useCallback(async () => {
    const api = window.kapsulDriver;
    if (!api) return;
    const [bks, rps, pkgs, hist] = await Promise.all([
      api.backups.list().catch(() => []),
      api.restorePoints.list().catch(() => []),
      api.driverStore.list().catch(() => []),
      api.history.list().catch(() => []),
    ]);
    setBackups(bks);
    setRestorePoints(rps);
    setStorePackages(pkgs);
    setHistory(hist);
  }, []);

  const runScan = useCallback(async () => {
    const api = window.kapsulDriver;
    if (!api || scanning) return;
    setScanning(true);
    try {
      const result = await api.drivers.scan();
      setScan(result);
      const hist = await api.history.list().catch(() => []);
      setHistory(hist);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Scan failed';
      notify(msg, 'danger');
    } finally {
      setScanning(false);
    }
  }, [scanning, notify]);

  // Initial load + progress listener + live telemetry polling
  useEffect(() => {
    const api = window.kapsulDriver;
    if (!api || initDoneRef.current) return;
    initDoneRef.current = true;

    const unsubProgress = api.onProgress((p) => {
      setProgress(p.done ? null : p);
    });

    const unsubUpdater = api.updater.onStateChange((nextState) => {
      setUpdateState(nextState);
    });
    api.updater
      .getState()
      .then(setUpdateState)
      .catch(() => {});

    api.settings
      .load()
      .then((loaded) => {
        setSettings(loaded);
        if (loaded.scanOnLaunch) {
          void runScan();
        }
      })
      .catch(() => {});

    void refreshBackupsAndHistory();

    const pollTelemetry = () => {
      api.system
        .telemetry()
        .then(setTelemetry)
        .catch(() => {});
    };
    pollTelemetry();
    const timer = window.setInterval(pollTelemetry, 4000);

    return () => {
      unsubProgress();
      unsubUpdater();
      window.clearInterval(timer);
    };
  }, [runScan, refreshBackupsAndHistory]);

  const handleSaveSettings = useCallback(async (partial: Partial<AppSettings>) => {
    setSettings((prev) => ({ ...prev, ...partial }));
    if (window.kapsulDriver) {
      const saved = await window.kapsulDriver.settings.save(partial);
      setSettings(saved);
    }
  }, []);

  const handleToggleTheme = useCallback(
    (next: AppTheme) => {
      void handleSaveSettings({ theme: next });
    },
    [handleSaveSettings],
  );

  const handleSetLang = useCallback(
    (next: AppLang) => {
      void handleSaveSettings({ lang: next });
    },
    [handleSaveSettings],
  );

  const handleInstallUpdates = useCallback(
    async (payload: {
      updateIds: string[];
      createRestorePoint: boolean;
      createBackup: boolean;
    }) => {
      const api = window.kapsulDriver;
      if (!api) return;
      setInstalling(true);
      try {
        const res = await api.drivers.installUpdates(payload);
        if (res.error === 'UAC_CANCELLED') {
          notify(
            settings.lang === 'en'
              ? 'Administrator approval was cancelled.'
              : 'Yönetici izni iptal edildi.',
            'warn',
          );
        } else if (res.installedCount > 0) {
          notify(
            settings.lang === 'en'
              ? `${res.installedCount} driver update(s) installed.${res.rebootRequired ? ' Restart required.' : ''}`
              : `${res.installedCount} sürücü güncellemesi kuruldu.${res.rebootRequired ? ' Yeniden başlatma gerekli.' : ''}`,
            'safe',
          );
          await refreshBackupsAndHistory();
          await runScan();
        } else {
          notify(
            res.error ||
              (settings.lang === 'en' ? 'Driver installation failed.' : 'Sürücü kurulumu başarısız.'),
            'danger',
          );
        }
      } finally {
        setInstalling(false);
      }
    },
    [settings.lang, notify, refreshBackupsAndHistory, runScan],
  );

  const handleToggleIgnore = useCallback(
    async (updateId: string) => {
      const api = window.kapsulDriver;
      if (!api) return;
      const res = await api.drivers.toggleIgnore(updateId);
      setSettings((prev) => ({ ...prev, ignoredUpdateIds: res.ignoredUpdateIds }));
      setScan((prev) =>
        prev
          ? {
              ...prev,
              updates: prev.updates.map((u) =>
                u.updateId === updateId ? { ...u, isIgnored: res.ignored } : u,
              ),
            }
          : prev,
      );
    },
    [],
  );

  const handleCreateBackup = useCallback(async () => {
    const api = window.kapsulDriver;
    if (!api) return;
    setBackupBusy(true);
    try {
      const res = await api.backups.create();
      if (res.error === 'UAC_CANCELLED') {
        notify(
          settings.lang === 'en' ? 'Administrator approval cancelled.' : 'Yönetici izni iptal edildi.',
          'warn',
        );
      } else if (res.ok && res.snapshot) {
        notify(
          settings.lang === 'en'
            ? `Backed up ${res.snapshot.driverCount} OEM driver packages.`
            : `${res.snapshot.driverCount} OEM sürücü paketi yedeklendi.`,
          'safe',
        );
        await refreshBackupsAndHistory();
      } else {
        notify(res.error || 'Backup failed', 'danger');
      }
    } finally {
      setBackupBusy(false);
    }
  }, [settings.lang, notify, refreshBackupsAndHistory]);

  const handleRestoreBackup = useCallback(
    async (folderPath: string) => {
      const api = window.kapsulDriver;
      if (!api) return;
      setBackupBusy(true);
      try {
        const res = await api.backups.restore(folderPath);
        if (res.error === 'UAC_CANCELLED') {
          notify(
            settings.lang === 'en' ? 'Administrator approval cancelled.' : 'Yönetici izni iptal edildi.',
            'warn',
          );
        } else if (res.ok) {
          notify(
            settings.lang === 'en'
              ? 'Driver snapshot restored successfully.'
              : 'Sürücü yedeği başarıyla geri yüklendi.',
            'safe',
          );
          await refreshBackupsAndHistory();
          await runScan();
        } else {
          notify(res.error || 'Restore failed', 'danger');
        }
      } finally {
        setBackupBusy(false);
      }
    },
    [settings.lang, notify, refreshBackupsAndHistory, runScan],
  );

  const handleDeleteBackup = useCallback(
    async (folderPath: string) => {
      const api = window.kapsulDriver;
      if (!api) return;
      await api.backups.delete(folderPath);
      notify(settings.lang === 'en' ? 'Backup deleted.' : 'Yedek silindi.', 'default');
      await refreshBackupsAndHistory();
    },
    [settings.lang, notify, refreshBackupsAndHistory],
  );

  const handleCreateRestorePoint = useCallback(async () => {
    const api = window.kapsulDriver;
    if (!api) return;
    setBackupBusy(true);
    try {
      const res = await api.restorePoints.create('Kapsul Driver Updater Manual Checkpoint');
      if (res.error === 'UAC_CANCELLED') {
        notify(
          settings.lang === 'en' ? 'Administrator approval cancelled.' : 'Yönetici izni iptal edildi.',
          'warn',
        );
      } else if (res.ok) {
        notify(
          settings.lang === 'en'
            ? 'Windows System Restore Point created.'
            : 'Windows Sistem Geri Yükleme Noktası oluşturuldu.',
          'safe',
        );
        await refreshBackupsAndHistory();
      } else {
        notify(res.error || 'Restore point failed', 'warn');
      }
    } finally {
      setBackupBusy(false);
    }
  }, [settings.lang, notify, refreshBackupsAndHistory]);

  const handleRemoveOldPackage = useCallback(
    async (publishedName: string) => {
      const api = window.kapsulDriver;
      if (!api) return;
      setBackupBusy(true);
      try {
        const res = await api.driverStore.removeOld(publishedName);
        if (res.ok) {
          notify(
            settings.lang === 'en'
              ? `Removed ${publishedName} from Driver Store.`
              : `${publishedName} Driver Store'dan kaldırıldı.`,
            'safe',
          );
          await refreshBackupsAndHistory();
        } else if (res.error !== 'UAC_CANCELLED') {
          notify(res.error || 'Package is in use', 'warn');
        }
      } finally {
        setBackupBusy(false);
      }
    },
    [settings.lang, notify, refreshBackupsAndHistory],
  );

  const handleExportReport = useCallback(async () => {
    const api = window.kapsulDriver;
    if (!api) return;
    const res = await api.report.export();
    if (res.ok) {
      notify(
        settings.lang === 'en' ? 'Driver report exported.' : 'Sürücü raporu dışa aktarıldı.',
        'safe',
      );
    }
  }, [settings.lang, notify]);

  const handleInspectDriver = useCallback((driverId: string) => {
    setFocusedDriverId(driverId);
    setActiveTab('drivers');
  }, []);

  const handleOpenExternal = useCallback((url: string) => {
    void window.kapsulDriver?.shell.openExternal(url);
  }, []);

  const handleOpenTool = useCallback((tool: 'devmgmt' | 'windowsupdate' | 'rstrui') => {
    void window.kapsulDriver?.system.openTool(tool);
  }, []);

  const handleRestartAdmin = useCallback(() => {
    void window.kapsulDriver?.system.restartAsAdmin();
  }, []);

  const handleCheckAppUpdate = useCallback(() => {
    setUpdateBannerDismissed(false);
    void window.kapsulDriver?.updater.check({ silent: false }).then(setUpdateState);
  }, []);

  const handleDownloadAppUpdate = useCallback(() => {
    void window.kapsulDriver?.updater.download().then(setUpdateState);
  }, []);

  const handleCancelAppDownload = useCallback(() => {
    void window.kapsulDriver?.updater.cancelDownload().then(setUpdateState);
  }, []);

  const handleInstallAppUpdate = useCallback(async () => {
    const res = await window.kapsulDriver?.updater.install();
    if (res && !res.ok && res.error) {
      notify(res.error, 'danger');
    }
  }, [notify]);

  const handleSkipAppVersion = useCallback((version: string) => {
    void window.kapsulDriver?.updater.skipVersion(version).then(setUpdateState);
  }, []);

  return (
    <I18nProvider lang={settings.lang} setLang={handleSetLang}>
      <div className="app-shell">
        <TitleBar
          activeTab={activeTab}
          onGoHome={() => setActiveTab('home')}
          onOpenPalette={() => setPaletteOpen(true)}
          resolvedTheme={settings.theme}
          onToggleTheme={handleToggleTheme}
          isAdmin={scan ? scan.hardware.isAdmin : null}
          onRestartAdmin={handleRestartAdmin}
          updateState={updateState}
          onOpenUpdateModal={() => setUpdateModalOpen(true)}
        />

        <main className={`main-stage ${activeTab === 'home' ? 'home-mode' : ''}`}>
          <div className="stage-container">
            {updateState && (
              <UpdateBanner
                state={updateState}
                dismissed={updateBannerDismissed}
                onDismiss={() => setUpdateBannerDismissed(true)}
                onDownload={handleDownloadAppUpdate}
                onCancelDownload={handleCancelAppDownload}
                onInstall={() => void handleInstallAppUpdate()}
                onOpenModal={() => setUpdateModalOpen(true)}
                onOpenExternal={handleOpenExternal}
              />
            )}
            {activeTab === 'home' && (
              <HomeHub
                onSelectTab={setActiveTab}
                onScan={() => void runScan()}
                onInspectDriver={handleInspectDriver}
                scan={scan}
                scanning={scanning}
                progress={progress}
                telemetry={telemetry}
                backups={backups}
              />
            )}

            {activeTab === 'updates' && (
              <UpdatesView
                scan={scan}
                scanning={scanning}
                installing={installing}
                progress={progress}
                settings={settings}
                onScan={() => void runScan()}
                onInstall={handleInstallUpdates}
                onToggleIgnore={handleToggleIgnore}
                onOpenExternal={handleOpenExternal}
                onOpenWindowsUpdate={() => handleOpenTool('windowsupdate')}
              />
            )}

            {(activeTab === 'drivers' || activeTab === 'issues') && (
              <DriversView
                mode={activeTab === 'issues' ? 'issues' : 'all'}
                scan={scan}
                scanning={scanning}
                showMicrosoftCore={settings.showMicrosoftCoreDrivers}
                focusedDriverId={focusedDriverId}
                onClearFocusedDriver={() => setFocusedDriverId(null)}
                onScan={() => void runScan()}
                onOpenExternal={handleOpenExternal}
                onOpenDeviceManager={() => handleOpenTool('devmgmt')}
                onNotify={notify}
              />
            )}

            {activeTab === 'vendors' && (
              <VendorsView
                scan={scan}
                scanning={scanning}
                onScan={() => void runScan()}
                onOpenExternal={handleOpenExternal}
              />
            )}

            {activeTab === 'backups' && (
              <BackupsView
                backups={backups}
                restorePoints={restorePoints}
                storePackages={storePackages}
                busy={backupBusy}
                progress={progress}
                onRefresh={() => void refreshBackupsAndHistory()}
                onCreateBackup={handleCreateBackup}
                onRestoreBackup={handleRestoreBackup}
                onDeleteBackup={handleDeleteBackup}
                onOpenFolder={(p) => void window.kapsulDriver?.backups.openFolder(p)}
                onCreateRestorePoint={handleCreateRestorePoint}
                onOpenSystemRestoreUi={() => handleOpenTool('rstrui')}
                onRemoveOldPackage={handleRemoveOldPackage}
              />
            )}

            {activeTab === 'history' && (
              <HistoryView
                scan={scan}
                history={history}
                onClearHistory={async () => {
                  await window.kapsulDriver?.history.clear();
                  setHistory([]);
                }}
                onExportReport={handleExportReport}
              />
            )}

            {activeTab === 'settings' && (
              <SettingsView
                settings={settings}
                isAdmin={scan ? scan.hardware.isAdmin : null}
                updateState={updateState}
                onUpdate={handleSaveSettings}
                onChooseBackupDir={async () => {
                  const chosen = await window.kapsulDriver?.settings.chooseBackupDir();
                  if (chosen) {
                    setSettings((prev) => ({ ...prev, backupDirectory: chosen }));
                    await refreshBackupsAndHistory();
                  }
                }}
                onRestartAdmin={handleRestartAdmin}
                onCheckAppUpdate={handleCheckAppUpdate}
                onOpenUpdateModal={() => setUpdateModalOpen(true)}
              />
            )}

            {activeTab === 'about' && (
              <AboutView
                updateState={updateState}
                onCheckAppUpdate={handleCheckAppUpdate}
                onOpenUpdateModal={() => setUpdateModalOpen(true)}
                onOpenExternal={handleOpenExternal}
                onOpenTool={handleOpenTool}
              />
            )}
          </div>
        </main>

        <FloatingDock activeTab={activeTab} onSelectTab={setActiveTab} />

        <CommandPalette
          open={paletteOpen}
          onClose={() => setPaletteOpen(false)}
          onSelectTab={setActiveTab}
          onScan={() => void runScan()}
          onCreateBackup={() => void handleCreateBackup()}
          onCreateRestorePoint={() => void handleCreateRestorePoint()}
          onExportReport={() => void handleExportReport()}
          onInspectDriver={handleInspectDriver}
          drivers={scan?.drivers || []}
          updates={scan?.updates || []}
        />

        {updateState && (
          <UpdateModal
            open={updateModalOpen}
            state={updateState}
            onClose={() => setUpdateModalOpen(false)}
            onCheck={handleCheckAppUpdate}
            onDownload={handleDownloadAppUpdate}
            onCancelDownload={handleCancelAppDownload}
            onInstall={() => void handleInstallAppUpdate()}
            onSkipVersion={handleSkipAppVersion}
            onOpenExternal={handleOpenExternal}
          />
        )}

        {toast && (
          <div className={`toast-pill ${toast.tone}`} role="status">
            <span>{toast.message}</span>
            <button
              type="button"
              className="toast-close"
              onClick={() => setToast(null)}
              aria-label="Close"
            >
              <X size={14} />
            </button>
          </div>
        )}
      </div>
    </I18nProvider>
  );
}
