import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpCircle,
  Check,
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Loader2,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
} from 'lucide-react';
import type { AppSettings, DriverScanSummary, OperationProgress, PendingDriverUpdate } from '@shared/types';
import { buildCatalogSearchUrl } from '@shared/driverUtils';
import { useI18n } from '../i18n';
import { formatBytes } from '../utils/format';
import { CategoryIcon } from './CategoryIcon';
import { ConfirmModal } from './ConfirmModal';

interface UpdatesViewProps {
  scan: DriverScanSummary | null;
  scanning: boolean;
  installing: boolean;
  progress: OperationProgress | null;
  settings: AppSettings;
  onScan: () => void;
  onInstall: (payload: {
    updateIds: string[];
    createRestorePoint: boolean;
    createBackup: boolean;
  }) => Promise<void>;
  onToggleIgnore: (updateId: string) => Promise<void>;
  onOpenExternal: (url: string) => void;
  onOpenWindowsUpdate: () => void;
}

export function UpdatesView({
  scan,
  scanning,
  installing,
  progress,
  settings,
  onScan,
  onInstall,
  onToggleIgnore,
  onOpenExternal,
  onOpenWindowsUpdate,
}: UpdatesViewProps) {
  const { lang, t, catLabel } = useI18n();
  const isEn = lang === 'en';

  const [showIgnored, setShowIgnored] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [optRestorePoint, setOptRestorePoint] = useState(settings.autoCreateRestorePoint);
  const [optBackup, setOptBackup] = useState(settings.autoBackupBeforeUpdate);

  const allUpdates = scan?.updates || [];
  const activeUpdates = useMemo(() => allUpdates.filter((u) => !u.isIgnored), [allUpdates]);
  const ignoredUpdates = useMemo(() => allUpdates.filter((u) => u.isIgnored), [allUpdates]);
  const visibleUpdates = showIgnored ? allUpdates : activeUpdates;

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const selectedObjects = useMemo(
    () => activeUpdates.filter((u) => selectedSet.has(u.updateId)),
    [activeUpdates, selectedSet],
  );
  const hasCriticalSelected = selectedObjects.some((u) => u.isCritical);

  const toggleItem = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const openInstallConfirm = (ids: string[]) => {
    setSelectedIds(ids);
    setOptRestorePoint(settings.autoCreateRestorePoint);
    setOptBackup(settings.autoBackupBeforeUpdate);
    setConfirmOpen(true);
  };

  const handleConfirmInstall = async () => {
    const ids = selectedObjects.map((u) => u.updateId);
    setConfirmOpen(false);
    if (ids.length > 0) {
      await onInstall({
        updateIds: ids,
        createRestorePoint: optRestorePoint,
        createBackup: optBackup,
      });
      setSelectedIds([]);
    }
  };

  const totalDownloadBytes = activeUpdates.reduce((acc, u) => acc + (u.sizeBytes || 0), 0);

  return (
    <div>
      <div className="view-header">
        <div>
          <h1 className="view-title">{t('tabUpdates')}</h1>
          <p className="view-sub">
            {isEn
              ? 'Official Microsoft Windows Update Agent WHQL drivers with pre-install backup protection.'
              : 'Resmi Microsoft Windows Update WHQL sürücüleri, kurulum öncesi otomatik yedek korumasıyla.'}
          </p>
        </div>

        <div className="view-actions">
          <button type="button" className="btn" disabled={scanning || installing} onClick={onScan}>
            {scanning ? <Loader2 size={14} className="spin" /> : <RefreshCw size={14} />}
            <span>{scanning ? t('scanning') : t('rescan')}</span>
          </button>

          {activeUpdates.length > 0 && (
            <button
              type="button"
              className="btn btn-primary"
              disabled={scanning || installing}
              onClick={() =>
                openInstallConfirm(
                  selectedObjects.length > 0
                    ? selectedObjects.map((u) => u.updateId)
                    : activeUpdates.map((u) => u.updateId),
                )
              }
            >
              {installing ? <Loader2 size={14} className="spin" /> : <Download size={14} />}
              <span>
                {selectedObjects.length > 0
                  ? `${t('installSelected')} (${selectedObjects.length})`
                  : `${t('installAll')} (${activeUpdates.length})`}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Single-line summary strip */}
      <div className="summary-line">
        <div className="summary-metrics">
          <span className="summary-metric">
            <ArrowUpCircle size={14} />
            <span>{isEn ? 'Pending' : 'Bekleyen'}</span>
            <strong>{activeUpdates.length}</strong>
          </span>
          <span className="summary-metric">
            <span>{isEn ? 'Estimated Size' : 'Tahmini Boyut'}</span>
            <strong>{formatBytes(totalDownloadBytes)}</strong>
          </span>
          {ignoredUpdates.length > 0 && (
            <span className="summary-metric">
              <span>{t('ignoredTag')}</span>
              <strong>{ignoredUpdates.length}</strong>
            </span>
          )}
        </div>

        <button
          type="button"
          className="btn btn-sm btn-ghost"
          onClick={onOpenWindowsUpdate}
        >
          <ExternalLink size={13} />
          <span>{isEn ? 'Windows Optional Updates' : 'Windows İsteğe Bağlı Güncellemeler'}</span>
        </button>
      </div>

      {(scanning || installing) && progress && (
        <div className="progress-banner">
          <div className="progress-top">
            <span>{progress.stage}</span>
            <span className="mono">{progress.percent}%</span>
          </div>
          <div className="progress-track">
            <div className="progress-fill" style={{ width: `${progress.percent}%` }} />
          </div>
        </div>
      )}

      {scan?.wuaError && (
        <div
          className="summary-line"
          style={{
            borderColor: 'var(--status-warn-border)',
            background: 'var(--status-warn-dim)',
            color: 'var(--status-warn-ink)',
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <AlertTriangle size={15} />
            <span>{scan.wuaError}</span>
          </span>
        </div>
      )}

      {/* Single unified toolbar */}
      {allUpdates.length > 0 && (
        <div className="unified-toolbar">
          <div className="toolbar-group">
            <button
              type="button"
              className="chip-btn"
              onClick={() =>
                setSelectedIds(
                  selectedObjects.length === activeUpdates.length
                    ? []
                    : activeUpdates.map((u) => u.updateId),
                )
              }
            >
              {selectedObjects.length === activeUpdates.length
                ? t('clearSelection')
                : t('selectAll')}
            </button>

            {ignoredUpdates.length > 0 && (
              <button
                type="button"
                className={`chip-btn ${showIgnored ? 'active' : ''}`}
                onClick={() => setShowIgnored((v) => !v)}
              >
                {showIgnored ? <Eye size={13} /> : <EyeOff size={13} />}
                <span>
                  {isEn ? `Show Ignored (${ignoredUpdates.length})` : `Gizlenenler (${ignoredUpdates.length})`}
                </span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Updates list */}
      {!scan && scanning ? (
        <div className="empty-state">
          <Loader2 size={24} className="spin" />
          <h3>{t('scanning')}</h3>
          <p>
            {isEn
              ? 'Checking Windows Update Agent for signed hardware driver packages.'
              : 'İmzalı donanım sürücü paketleri için Windows Update Agent sorgulanıyor.'}
          </p>
        </div>
      ) : visibleUpdates.length === 0 ? (
        <div className="empty-state">
          <CheckCircle2 size={26} color="var(--status-safe)" />
          <h3>
            {isEn
              ? 'All Windows Update drivers are up to date'
              : 'Tüm Windows Update sürücüleri güncel'}
          </h3>
          <p>
            {isEn
              ? 'No pending WHQL driver updates were reported by Windows Update Agent. Check Vendor Hub for newer GPU or chipset releases.'
              : 'Windows Update Agent bekleyen WHQL sürücü güncellemesi bildirmedi. Yeni ekran kartı veya yonga seti sürümleri için Üretici Merkezi bölümünü kontrol edebilirsin.'}
          </p>
        </div>
      ) : (
        <div className="row-list">
          {visibleUpdates.map((upd: PendingDriverUpdate) => {
            const isSelected = selectedSet.has(upd.updateId);
            const catalogUrl = buildCatalogSearchUrl(upd.hardwareIds[0] || '', upd.title);

            return (
              <div
                key={upd.id}
                className={`item-row ${isSelected ? 'selected' : ''}`}
                style={{ opacity: upd.isIgnored ? 0.58 : 1 }}
              >
                <div className="row-main">
                  {!upd.isIgnored && (
                    <button
                      type="button"
                      className={`check-box ${isSelected ? 'checked' : ''}`}
                      onClick={() => toggleItem(upd.updateId)}
                      aria-label={upd.title}
                    >
                      {isSelected && <Check size={12} strokeWidth={3} />}
                    </button>
                  )}

                  <div className="row-icon">
                    <CategoryIcon category={upd.category} size={17} />
                  </div>

                  <div className="row-info">
                    <div className="row-title-line">
                      <span className="row-title" title={upd.title}>
                        {upd.title}
                      </span>
                      <span className="status-pill">{catLabel(upd.category)}</span>
                      {upd.isCritical && (
                        <span className="status-pill warn">
                          <ShieldAlert size={11} />
                          {t('criticalTag')}
                        </span>
                      )}
                      {upd.rebootRequired && (
                        <span className="status-pill info">
                          <RotateCcw size={11} />
                          {t('rebootTag')}
                        </span>
                      )}
                      {upd.isIgnored && <span className="status-pill">{t('ignoredTag')}</span>}
                    </div>

                    <div className="row-meta">
                      <span>{upd.provider}</span>
                      {upd.matchedDeviceName && <span>· {upd.matchedDeviceName}</span>}
                      {upd.installedVersion && upd.availableVersion && (
                        <span className="mono">
                          · {upd.installedVersion} → {upd.availableVersion}
                        </span>
                      )}
                      {!upd.installedVersion && upd.availableVersion && (
                        <span className="mono">· v{upd.availableVersion}</span>
                      )}
                      {upd.availableDate && <span className="mono">· {upd.availableDate}</span>}
                      {upd.sizeBytes > 0 && <span className="mono">· {formatBytes(upd.sizeBytes)}</span>}
                    </div>
                  </div>
                </div>

                <div className="row-actions">
                  <div className="row-secondary-actions">
                    <button
                      type="button"
                      className="btn btn-sm btn-ghost"
                      title={t('catalogSearch')}
                      onClick={() => onOpenExternal(catalogUrl)}
                    >
                      <ExternalLink size={13} />
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-ghost"
                      title={upd.isIgnored ? t('unignore') : t('ignore')}
                      onClick={() => onToggleIgnore(upd.updateId)}
                    >
                      {upd.isIgnored ? <Eye size={13} /> : <EyeOff size={13} />}
                    </button>
                  </div>

                  {!upd.isIgnored && (
                    <button
                      type="button"
                      className="btn btn-sm btn-primary"
                      disabled={installing}
                      onClick={() => openInstallConfirm([upd.updateId])}
                    >
                      <Download size={13} />
                      <span>{isEn ? 'Update' : 'Güncelle'}</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ConfirmModal
        open={confirmOpen}
        title={
          isEn
            ? `Install ${selectedObjects.length} driver update(s)`
            : `${selectedObjects.length} sürücü güncellemesi kurulacak`
        }
        variant={hasCriticalSelected ? 'warning' : 'primary'}
        confirmLabel={isEn ? 'Start Installation' : 'Kurulumu Başlat'}
        cancelLabel={t('cancel')}
        busy={installing}
        confirmIcon={<Download size={14} />}
        description={
          hasCriticalSelected
            ? isEn
              ? 'Selection includes system-critical hardware drivers (chipset, storage, or firmware). Keep power connected and allow a restart if required.'
              : 'Seçimde sistem için kritik donanım sürücüleri bulunuyor. Güç bağlantısını kesme ve gerekirse yeniden başlatmaya izin ver.'
            : isEn
              ? 'Official Windows Update packages will be downloaded and installed. Windows UAC approval may be requested.'
              : 'Resmi Windows Update paketleri indirilip kurulacak. Yönetici izni istenebilir.'
        }
        onCancel={() => setConfirmOpen(false)}
        onConfirm={handleConfirmInstall}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              fontSize: 13,
              cursor: 'pointer',
            }}
          >
            <input
              type="checkbox"
              checked={optRestorePoint}
              onChange={(e) => setOptRestorePoint(e.target.checked)}
            />
            <span>
              {isEn
                ? 'Create Windows System Restore Point before installing'
                : 'Kurulum öncesi Windows Sistem Geri Yükleme Noktası oluştur'}
            </span>
          </label>

          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              fontSize: 13,
              cursor: 'pointer',
            }}
          >
            <input
              type="checkbox"
              checked={optBackup}
              onChange={(e) => setOptBackup(e.target.checked)}
            />
            <span>
              {isEn
                ? 'Back up current OEM drivers via pnputil first'
                : 'Önce mevcut OEM sürücülerini pnputil ile yedekle'}
            </span>
          </label>
        </div>
      </ConfirmModal>
    </div>
  );
}
