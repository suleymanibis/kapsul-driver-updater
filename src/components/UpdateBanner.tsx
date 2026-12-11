import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  RefreshCw,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import type { UpdateState } from '@shared/types';
import { useI18n } from '../i18n';
import { formatBytes } from '../utils/format';

const STORE_PDP_URI = 'ms-windows-store://pdp/?productid=9PGH3NLV79FZ';

interface UpdateBannerProps {
  state: UpdateState;
  dismissed: boolean;
  onDismiss: () => void;
  onDownload: () => void;
  onCancelDownload: () => void;
  onInstall: () => void;
  onOpenModal: () => void;
  onOpenExternal: (url: string) => void;
}

export function UpdateBanner({
  state,
  dismissed,
  onDismiss,
  onDownload,
  onCancelDownload,
  onInstall,
  onOpenModal,
  onOpenExternal,
}: UpdateBannerProps) {
  const { lang } = useI18n();
  const isEn = lang === 'en';
  const release = state.release;
  if (!release) return null;

  const isStoreMode = state.installMode === 'store';
  const isActiveTransfer = state.status === 'downloading' || state.status === 'installing';
  const isDismissableReady = state.status === 'downloaded';
  const isSkipped =
    state.status === 'available' &&
    Boolean(state.skippedVersion && state.skippedVersion === release.version);

  if (state.status !== 'available' && !isActiveTransfer && !isDismissableReady) return null;
  if (!isActiveTransfer && (dismissed || isSkipped)) return null;

  const isReady = state.status === 'downloaded';

  return (
    <div
      className={`update-banner ${isReady ? 'ready' : ''}`}
      role="region"
      aria-label={isEn ? 'Application Update' : 'Uygulama Güncellemesi'}
    >
      <div className="update-banner-left">
        <div className="update-banner-icon">
          {isReady ? (
            <CheckCircle2 size={16} />
          ) : isActiveTransfer ? (
            <RefreshCw size={15} className="spin" />
          ) : (
            <Sparkles size={15} />
          )}
        </div>

        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <strong style={{ fontSize: 13.5, color: 'var(--ink-primary)' }}>
              {isReady
                ? isEn
                  ? 'Update ready to install'
                  : 'Güncelleme kuruluma hazır'
                : state.status === 'installing'
                  ? isEn
                    ? 'Installing update...'
                    : 'Güncelleme kuruluyor...'
                  : state.status === 'downloading'
                    ? isEn
                      ? 'Downloading update...'
                      : 'Güncelleme indiriliyor...'
                    : isEn
                      ? 'New Kapsül: Driver Updater version available'
                      : 'Yeni Kapsül: Driver Updater sürümü hazır'}
            </strong>
            <span className="status-pill mono">
              v{state.currentVersion} → v{release.version}
            </span>
          </div>

          {state.status === 'downloading' ? (
            <div>
              <div className="mono" style={{ fontSize: 11, color: 'var(--ink-secondary)', marginTop: 3 }}>
                {state.percent}% · {formatBytes(state.downloadedBytes)}
                {state.totalBytes > 0 ? ` / ${formatBytes(state.totalBytes)}` : ''}
                {state.bytesPerSec > 0 ? ` · ${formatBytes(state.bytesPerSec)}/s` : ''}
              </div>
              <div className="progress-track" style={{ marginTop: 6 }}>
                <div className="progress-fill" style={{ width: `${state.percent}%` }} />
              </div>
            </div>
          ) : (
            <div style={{ fontSize: 12, color: 'var(--ink-secondary)', marginTop: 2 }}>
              {isReady && state.verifiedSha256
                ? isEn
                  ? 'SHA-256 verified · Install now or later anytime.'
                  : 'SHA-256 doğrulandı · Şimdi veya istediğin zaman kur.'
                : isEn
                  ? 'Optional update · Your backups and settings stay preserved.'
                  : 'İsteğe bağlı güncelleme · Yedeklerin ve ayarların korunur.'}
            </div>
          )}
        </div>
      </div>

      <div className="update-banner-actions">
        {state.status === 'available' && (
          <>
            {isStoreMode ? (
              <button
                type="button"
                className="btn btn-sm btn-primary"
                onClick={() => onOpenExternal(STORE_PDP_URI)}
              >
                <ExternalLink size={13} />
                <span>{isEn ? 'Update in Microsoft Store' : "Microsoft Store'da Güncelle"}</span>
              </button>
            ) : release.downloadUrl ? (
              <button type="button" className="btn btn-sm btn-primary" onClick={onDownload}>
                <Download size={13} />
                <span>{isEn ? 'Update Now' : 'Şimdi Güncelle'}</span>
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-sm btn-primary"
                onClick={() => onOpenExternal(release.releaseUrl)}
              >
                <ExternalLink size={13} />
                <span>{isEn ? 'Open Release' : 'Sürümü Aç'}</span>
              </button>
            )}
            <button type="button" className="btn btn-sm" onClick={onOpenModal}>
              <FileText size={13} />
              <span>{isEn ? 'Details' : 'Detaylar'}</span>
            </button>
            <button type="button" className="btn btn-sm btn-ghost" onClick={onDismiss}>
              {isEn ? 'Later' : 'Sonra'}
            </button>
          </>
        )}

        {state.status === 'downloading' && (
          <button type="button" className="btn btn-sm btn-danger" onClick={onCancelDownload}>
            <X size={13} />
            <span>{isEn ? 'Cancel' : 'İptal'}</span>
          </button>
        )}

        {state.status === 'downloaded' && (
          <>
            <button type="button" className="btn btn-sm btn-primary" onClick={onInstall}>
              <RotateCcw size={13} />
              <span>{isEn ? 'Install & Restart' : 'Kur ve Yeniden Başlat'}</span>
            </button>
            <button type="button" className="btn btn-sm" onClick={onOpenModal}>
              <FileText size={13} />
              <span>{isEn ? 'Details' : 'Detaylar'}</span>
            </button>
            <button type="button" className="btn btn-sm btn-ghost" onClick={onDismiss}>
              {isEn ? 'Later' : 'Sonra'}
            </button>
          </>
        )}
      </div>
    </div>
  );
}

interface UpdateModalProps {
  open: boolean;
  state: UpdateState;
  onClose: () => void;
  onCheck: () => void;
  onDownload: () => void;
  onCancelDownload: () => void;
  onInstall: () => void;
  onSkipVersion: (version: string) => void;
  onOpenExternal: (url: string) => void;
}

export function UpdateModal({
  open,
  state,
  onClose,
  onCheck,
  onDownload,
  onCancelDownload,
  onInstall,
  onSkipVersion,
  onOpenExternal,
}: UpdateModalProps) {
  const { lang } = useI18n();
  const isEn = lang === 'en';
  const isStoreMode = state.installMode === 'store';

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const release = state.release;
  const isSkipped = Boolean(release && state.skippedVersion === release.version);

  return createPortal(
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-box"
        role="dialog"
        aria-modal="true"
        style={{ maxWidth: 560 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 14,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
            <Sparkles size={17} />
            <h3 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: 16 }}>
              {isEn ? 'Application Updates' : 'Uygulama Güncellemeleri'}
            </h3>
          </div>
          <button type="button" className="btn btn-sm btn-ghost" onClick={onClose}>
            <X size={15} />
          </button>
        </div>

        <div className="update-meta-grid">
          <div className="update-meta-cell">
            <span>{isEn ? 'Current' : 'Mevcut'}</span>
            <strong className="mono">v{state.currentVersion}</strong>
          </div>
          <div className="update-meta-cell">
            <span>{isEn ? 'Latest' : 'En Güncel'}</span>
            <strong className="mono">
              {release ? `v${release.version}` : `v${state.currentVersion}`}
            </strong>
          </div>
          <div className="update-meta-cell">
            <span>{isEn ? 'Package' : 'Paket'}</span>
            <strong>
              {state.installMode === 'store'
                ? 'Microsoft Store'
                : state.installMode === 'portable'
                  ? 'Portable'
                  : isEn
                    ? 'Installer'
                    : 'Kurulum'}
            </strong>
          </div>
        </div>

        {isStoreMode && state.pendingStoreVersion && state.status === 'up-to-date' && (
          <div className="update-alert warn">
            <strong>v{state.pendingStoreVersion}</strong> —{' '}
            {isEn
              ? 'Published on GitHub and waiting for Microsoft Store certification.'
              : 'GitHub üzerinde yayınlandı, Microsoft Store onayı bekleniyor.'}
          </div>
        )}

        {isSkipped && state.status === 'available' && (
          <div className="update-alert warn">
            {isEn ? 'This version was skipped previously.' : 'Bu sürüm daha önce atlandı.'}
          </div>
        )}

        {state.status === 'error' && state.errorMessage && (
          <div className="update-alert danger">
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600, marginBottom: 3 }}>
              <AlertCircle size={14} />
              <span>{isEn ? 'Update check failed' : 'Güncelleme kontrolü başarısız'}</span>
            </div>
            <div className="mono" style={{ fontSize: 11.5 }}>
              {state.errorMessage}
            </div>
          </div>
        )}

        {release && (
          <div style={{ marginBottom: 12 }}>
            <div
              className="mono"
              style={{
                fontSize: 10.5,
                color: 'var(--ink-muted)',
                marginBottom: 6,
                letterSpacing: '0.06em',
              }}
            >
              {isEn ? 'RELEASE NOTES' : 'SÜRÜM NOTLARI'}
              {release.assetSize > 0 ? ` · ${formatBytes(release.assetSize)}` : ''}
            </div>
            <div className="update-notes-box">
              {release.notes || (isEn ? 'No release notes provided.' : 'Sürüm notu eklenmemiş.')}
            </div>
          </div>
        )}

        {state.status === 'downloading' && (
          <div style={{ marginBottom: 12 }}>
            <div
              className="mono"
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: 11.5,
                color: 'var(--ink-secondary)',
                marginBottom: 5,
              }}
            >
              <span>
                {state.percent}% · {formatBytes(state.downloadedBytes)}
                {state.totalBytes > 0 ? ` / ${formatBytes(state.totalBytes)}` : ''}
              </span>
              <span>{state.bytesPerSec > 0 ? `${formatBytes(state.bytesPerSec)}/s` : ''}</span>
            </div>
            <div className="progress-track">
              <div className="progress-fill" style={{ width: `${state.percent}%` }} />
            </div>
          </div>
        )}

        <p style={{ margin: '0 0 14px', fontSize: 12, color: 'var(--ink-muted)', lineHeight: 1.5 }}>
          {state.installMode === 'store'
            ? isEn
              ? 'Microsoft Store build detected. Updates install through Microsoft Store.'
              : 'Microsoft Store sürümü kullanılıyor. Güncellemeler Store üzerinden kurulur.'
            : state.installMode === 'portable'
              ? isEn
                ? 'Portable executable swaps atomically after restart.'
                : 'Portable sürüm kapanış sonrası güvenli şekilde güncellenip yeniden açılır.'
              : isEn
                ? 'Installer launches automatically after closing the app.'
                : 'Kurulum sihirbazı uygulama kapandıktan sonra otomatik başlar.'}
        </p>

        <div
          className="modal-actions"
          style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}
        >
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {release && state.status === 'available' && !isSkipped && (
              <button
                type="button"
                className="btn btn-sm btn-ghost"
                onClick={() => {
                  onSkipVersion(release.version);
                  onClose();
                }}
              >
                {isEn ? 'Skip Version' : 'Bu Sürümü Atla'}
              </button>
            )}
            {release && (
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => onOpenExternal(release.releaseUrl)}
              >
                <ExternalLink size={13} />
                <span>GitHub</span>
              </button>
            )}
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-sm" onClick={onClose}>
              {isEn ? 'Close' : 'Kapat'}
            </button>

            {state.status === 'available' && isStoreMode && (
              <button
                type="button"
                className="btn btn-sm btn-primary"
                onClick={() => onOpenExternal(STORE_PDP_URI)}
              >
                <ExternalLink size={13} />
                <span>{isEn ? 'Update in Microsoft Store' : "Microsoft Store'da Güncelle"}</span>
              </button>
            )}

            {state.status === 'available' &&
              !isStoreMode &&
              (release?.downloadUrl ? (
                <button type="button" className="btn btn-sm btn-primary" onClick={onDownload}>
                  <Download size={13} />
                  <span>{isEn ? 'Download Update' : 'Güncellemeyi İndir'}</span>
                </button>
              ) : release ? (
                <button
                  type="button"
                  className="btn btn-sm btn-primary"
                  onClick={() => onOpenExternal(release.releaseUrl)}
                >
                  <ExternalLink size={13} />
                  <span>{isEn ? 'Open Release' : 'Sürümü Aç'}</span>
                </button>
              ) : null)}

            {state.status === 'downloading' && (
              <button type="button" className="btn btn-sm btn-danger" onClick={onCancelDownload}>
                <X size={13} />
                <span>{isEn ? 'Cancel' : 'İptal'}</span>
              </button>
            )}

            {state.status === 'downloaded' && (
              <button type="button" className="btn btn-sm btn-primary" onClick={onInstall}>
                <RotateCcw size={13} />
                <span>{isEn ? 'Install & Restart' : 'Kur ve Yeniden Başlat'}</span>
              </button>
            )}

            {(state.status === 'error' ||
              state.status === 'idle' ||
              state.status === 'up-to-date') && (
              <button type="button" className="btn btn-sm btn-primary" onClick={onCheck}>
                <RefreshCw size={13} />
                <span>
                  {state.status === 'error'
                    ? isEn
                      ? 'Retry'
                      : 'Tekrar Dene'
                    : isEn
                      ? 'Check for Updates'
                      : 'Güncelleme Kontrol Et'}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
