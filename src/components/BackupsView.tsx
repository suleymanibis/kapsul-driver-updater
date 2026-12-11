import { useState } from 'react';
import {
  Archive,
  FolderOpen,
  HardDriveDownload,
  Loader2,
  Package,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import type {
  DriverBackupSnapshot,
  DriverStorePackage,
  OperationProgress,
  RestorePointInfo,
} from '@shared/types';
import { useI18n } from '../i18n';
import { formatBytes, formatTimestamp } from '../utils/format';
import { ConfirmModal } from './ConfirmModal';

interface BackupsViewProps {
  backups: DriverBackupSnapshot[];
  restorePoints: RestorePointInfo[];
  storePackages: DriverStorePackage[];
  busy: boolean;
  progress: OperationProgress | null;
  onRefresh: () => void;
  onCreateBackup: () => Promise<void>;
  onRestoreBackup: (folderPath: string) => Promise<void>;
  onDeleteBackup: (folderPath: string) => Promise<void>;
  onOpenFolder: (folderPath?: string) => void;
  onCreateRestorePoint: () => Promise<void>;
  onOpenSystemRestoreUi: () => void;
  onRemoveOldPackage: (publishedName: string) => Promise<void>;
}

export function BackupsView({
  backups,
  restorePoints,
  storePackages,
  busy,
  progress,
  onRefresh,
  onCreateBackup,
  onRestoreBackup,
  onDeleteBackup,
  onOpenFolder,
  onCreateRestorePoint,
  onOpenSystemRestoreUi,
  onRemoveOldPackage,
}: BackupsViewProps) {
  const { lang, t } = useI18n();
  const isEn = lang === 'en';

  const [subTab, setSubTab] = useState<'snapshots' | 'restore-points' | 'driver-store'>('snapshots');
  const [confirmRestore, setConfirmRestore] = useState<DriverBackupSnapshot | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<DriverBackupSnapshot | null>(null);
  const [confirmRemovePkg, setConfirmRemovePkg] = useState<DriverStorePackage | null>(null);

  const totalBackupBytes = backups.reduce((acc, b) => acc + b.sizeBytes, 0);
  const duplicateOldCount = storePackages.filter((p) => p.isDuplicateOlder).length;

  return (
    <div>
      <div className="view-header">
        <div>
          <h1 className="view-title">{t('tabBackups')}</h1>
          <p className="view-sub">
            {isEn
              ? 'Export working OEM drivers via pnputil, manage Windows restore points, and inspect superseded Driver Store packages.'
              : 'Çalışan OEM sürücülerini pnputil ile yedekle, geri yükleme noktalarını yönet ve eski Driver Store paketlerini incele.'}
          </p>
        </div>

        <div className="view-actions">
          <button type="button" className="btn" disabled={busy} onClick={onRefresh}>
            <RefreshCw size={14} />
          </button>
          <button type="button" className="btn" disabled={busy} onClick={onCreateRestorePoint}>
            <ShieldCheck size={14} />
            <span>{t('createRestorePoint')}</span>
          </button>
          <button type="button" className="btn btn-primary" disabled={busy} onClick={onCreateBackup}>
            {busy ? <Loader2 size={14} className="spin" /> : <HardDriveDownload size={14} />}
            <span>{t('createBackup')}</span>
          </button>
        </div>
      </div>

      <div className="summary-line">
        <div className="summary-metrics">
          <span className="summary-metric">
            <Archive size={14} />
            <span>{isEn ? 'Snapshots' : 'Yedekler'}</span>
            <strong>{backups.length}</strong>
          </span>
          <span className="summary-metric">
            <span>{isEn ? 'Disk Size' : 'Yedek Boyutu'}</span>
            <strong>{formatBytes(totalBackupBytes)}</strong>
          </span>
          <span className="summary-metric">
            <span>{isEn ? 'Driver Store OEM' : 'Driver Store OEM'}</span>
            <strong>{storePackages.length}</strong>
          </span>
          {duplicateOldCount > 0 && (
            <span className="summary-metric">
              <span>{isEn ? 'Superseded Old' : 'Eski Sürüm'}</span>
              <strong style={{ color: 'var(--status-warn-ink)' }}>{duplicateOldCount}</strong>
            </span>
          )}
        </div>

        <button type="button" className="btn btn-sm btn-ghost" onClick={() => onOpenFolder()}>
          <FolderOpen size={13} />
          <span>{t('openFolder')}</span>
        </button>
      </div>

      {busy && progress && (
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

      <div className="unified-toolbar">
        <div className="toolbar-group">
          <button
            type="button"
            className={`chip-btn ${subTab === 'snapshots' ? 'active' : ''}`}
            onClick={() => setSubTab('snapshots')}
          >
            {isEn ? `Driver Snapshots (${backups.length})` : `Sürücü Yedekleri (${backups.length})`}
          </button>
          <button
            type="button"
            className={`chip-btn ${subTab === 'restore-points' ? 'active' : ''}`}
            onClick={() => setSubTab('restore-points')}
          >
            {isEn
              ? `Restore Points (${restorePoints.length})`
              : `Geri Yükleme Noktaları (${restorePoints.length})`}
          </button>
          <button
            type="button"
            className={`chip-btn ${subTab === 'driver-store' ? 'active' : ''}`}
            onClick={() => setSubTab('driver-store')}
          >
            {isEn
              ? `Driver Store (${storePackages.length})`
              : `Driver Store (${storePackages.length})`}
          </button>
        </div>
      </div>

      {subTab === 'snapshots' && (
        <>
          {backups.length === 0 ? (
            <div className="empty-state">
              <Archive size={26} />
              <h3>{isEn ? 'No driver backups yet' : 'Henüz sürücü yedeği yok'}</h3>
              <p>
                {isEn
                  ? 'Create a full snapshot of your working OEM drivers before updating critical hardware.'
                  : 'Kritik donanım güncellemelerinden önce çalışan OEM sürücülerinin tam yedeğini oluştur.'}
              </p>
              <button type="button" className="btn btn-primary" disabled={busy} onClick={onCreateBackup}>
                <HardDriveDownload size={14} />
                <span>{t('createBackup')}</span>
              </button>
            </div>
          ) : (
            <div className="row-list">
              {backups.map((bk) => (
                <div key={bk.id} className="item-row">
                  <div className="row-main">
                    <div className="row-icon">
                      <Archive size={17} />
                    </div>
                    <div className="row-info">
                      <div className="row-title-line">
                        <span className="row-title">{bk.name}</span>
                        <span className="status-pill safe">{bk.driverCount} INF</span>
                      </div>
                      <div className="row-meta">
                        <span className="mono">{formatTimestamp(bk.createdAt, lang)}</span>
                        <span className="mono">· {formatBytes(bk.sizeBytes)}</span>
                        {bk.note && <span>· {bk.note}</span>}
                      </div>
                    </div>
                  </div>

                  <div className="row-actions">
                    <div className="row-secondary-actions">
                      <button
                        type="button"
                        className="btn btn-sm btn-ghost"
                        title={t('openFolder')}
                        onClick={() => onOpenFolder(bk.folderPath)}
                      >
                        <FolderOpen size={13} />
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm btn-ghost"
                        title={t('delete')}
                        onClick={() => setConfirmDelete(bk)}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>

                    <button
                      type="button"
                      className="btn btn-sm"
                      disabled={busy}
                      onClick={() => setConfirmRestore(bk)}
                    >
                      <RotateCcw size={13} />
                      <span>{t('restore')}</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {subTab === 'restore-points' && (
        <div className="row-list">
          <div className="item-row">
            <div className="row-main">
              <div className="row-icon">
                <ShieldCheck size={17} />
              </div>
              <div className="row-info">
                <div className="row-title">
                  {isEn ? 'Windows System Restore Wizard' : 'Windows Sistem Geri Yükleme Sihirbazı'}
                </div>
                <div className="row-meta">
                  {isEn
                    ? 'Open rstrui.exe to roll back Windows to a previous restore point.'
                    : 'Windows sistemini önceki bir geri yükleme noktasına döndürmek için rstrui.exe aç.'}
                </div>
              </div>
            </div>
            <button type="button" className="btn btn-sm" onClick={onOpenSystemRestoreUi}>
              {isEn ? 'Open rstrui' : 'Sihirbazı Aç'}
            </button>
          </div>

          {restorePoints.length === 0 ? (
            <div className="empty-state">
              <ShieldCheck size={24} />
              <h3>{isEn ? 'No visible restore points' : 'Görüntülenebilen geri yükleme noktası yok'}</h3>
              <p>
                {isEn
                  ? 'Reading Windows restore points may require Administrator privileges, or System Protection may be disabled on C:.'
                  : 'Geri yükleme noktalarını listelemek Yönetici yetkisi gerektirebilir veya C: sürücüsünde Sistem Koruması kapalı olabilir.'}
              </p>
            </div>
          ) : (
            restorePoints.map((rp) => (
              <div key={rp.sequenceNumber} className="item-row">
                <div className="row-main">
                  <div className="row-icon">
                    <ShieldCheck size={16} />
                  </div>
                  <div className="row-info">
                    <div className="row-title-line">
                      <span className="row-title">{rp.description}</span>
                      <span className="status-pill mono">#{rp.sequenceNumber}</span>
                    </div>
                    <div className="row-meta">
                      <span className="mono">{rp.createdAt}</span>
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {subTab === 'driver-store' && (
        <div className="row-list">
          {storePackages.length === 0 ? (
            <div className="empty-state">
              <Package size={24} />
              <h3>{isEn ? 'No OEM packages listed' : 'OEM sürücü paketi bulunamadı'}</h3>
            </div>
          ) : (
            storePackages.map((pkg) => (
              <div key={pkg.publishedName} className="item-row">
                <div className="row-main">
                  <div className="row-icon">
                    <Package size={16} />
                  </div>
                  <div className="row-info">
                    <div className="row-title-line">
                      <span className="row-title">{pkg.originalName}</span>
                      <span className="status-pill mono">{pkg.publishedName}</span>
                      {pkg.isDuplicateOlder && (
                        <span className="status-pill warn">
                          {isEn ? 'Superseded Old Version' : 'Eski Yedek Sürüm'}
                        </span>
                      )}
                    </div>
                    <div className="row-meta">
                      <span>{pkg.provider}</span>
                      <span>· {pkg.className}</span>
                      <span className="mono">· v{pkg.version}</span>
                      {pkg.date && <span className="mono">· {pkg.date}</span>}
                    </div>
                  </div>
                </div>

                {pkg.isDuplicateOlder && (
                  <div className="row-actions">
                    <button
                      type="button"
                      className="btn btn-sm btn-danger"
                      disabled={busy}
                      onClick={() => setConfirmRemovePkg(pkg)}
                    >
                      <Trash2 size={13} />
                      <span>{isEn ? 'Clean Old' : 'Eskiyi Temizle'}</span>
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      <ConfirmModal
        open={Boolean(confirmRestore)}
        title={isEn ? 'Restore driver snapshot?' : 'Sürücü yedeği geri yüklensin mi?'}
        variant="warning"
        confirmLabel={t('restore')}
        cancelLabel={t('cancel')}
        busy={busy}
        description={
          confirmRestore
            ? isEn
              ? `pnputil will reinstall drivers from "${confirmRestore.name}" (${confirmRestore.driverCount} INF packages). Administrator approval is required.`
              : `pnputil "${confirmRestore.name}" yedeğindeki sürücüleri (${confirmRestore.driverCount} INF paketi) geri yükleyecek. Yönetici izni gerekir.`
            : undefined
        }
        onCancel={() => setConfirmRestore(null)}
        onConfirm={async () => {
          if (!confirmRestore) return;
          const target = confirmRestore.folderPath;
          setConfirmRestore(null);
          await onRestoreBackup(target);
        }}
      />

      <ConfirmModal
        open={Boolean(confirmDelete)}
        title={isEn ? 'Delete backup snapshot?' : 'Yedek klasörü silinsin mi?'}
        variant="danger"
        confirmLabel={t('delete')}
        cancelLabel={t('cancel')}
        description={
          confirmDelete
            ? isEn
              ? `"${confirmDelete.name}" (${formatBytes(confirmDelete.sizeBytes)}) will be removed from disk.`
              : `"${confirmDelete.name}" (${formatBytes(confirmDelete.sizeBytes)}) diskten kaldırılacak.`
            : undefined
        }
        onCancel={() => setConfirmDelete(null)}
        onConfirm={async () => {
          if (!confirmDelete) return;
          const target = confirmDelete.folderPath;
          setConfirmDelete(null);
          await onDeleteBackup(target);
        }}
      />

      <ConfirmModal
        open={Boolean(confirmRemovePkg)}
        title={
          confirmRemovePkg
            ? isEn
              ? `Remove old Driver Store package ${confirmRemovePkg.publishedName}?`
              : `Eski Driver Store paketi ${confirmRemovePkg.publishedName} kaldırılsın mı?`
            : ''
        }
        variant="warning"
        confirmLabel={isEn ? 'Remove Package' : 'Paketi Kaldır'}
        cancelLabel={t('cancel')}
        description={
          isEn
            ? 'Runs pnputil /delete-driver without /force. Windows will block removal if any active device still depends on this package.'
            : 'pnputil /delete-driver /force olmadan çalıştırılır. Aktif bir aygıt bu paketi kullanıyorsa Windows kaldırmayı otomatik engeller.'
        }
        onCancel={() => setConfirmRemovePkg(null)}
        onConfirm={async () => {
          if (!confirmRemovePkg) return;
          const name = confirmRemovePkg.publishedName;
          setConfirmRemovePkg(null);
          await onRemoveOldPackage(name);
        }}
      />
    </div>
  );
}
