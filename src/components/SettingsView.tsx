import { FolderOpen, RefreshCw, Shield } from 'lucide-react';
import type { AppSettings, UpdateState } from '@shared/types';
import { useI18n } from '../i18n';

interface SettingsViewProps {
  settings: AppSettings;
  isAdmin: boolean | null;
  updateState: UpdateState | null;
  onUpdate: (partial: Partial<AppSettings>) => Promise<void>;
  onChooseBackupDir: () => Promise<void>;
  onRestartAdmin: () => void;
  onCheckAppUpdate: () => void;
  onOpenUpdateModal: () => void;
}

function Toggle({ on, onClick }: { on: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      className={`toggle-switch ${on ? 'on' : ''}`}
      onClick={onClick}
    >
      <span className="toggle-knob" />
    </button>
  );
}

export function SettingsView({
  settings,
  isAdmin,
  updateState,
  onUpdate,
  onChooseBackupDir,
  onRestartAdmin,
  onCheckAppUpdate,
  onOpenUpdateModal,
}: SettingsViewProps) {
  const { lang, t } = useI18n();
  const isEn = lang === 'en';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="view-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="view-title">{t('tabSettings')}</h1>
          <p className="view-sub">
            {isEn
              ? 'Safety guardrails, pre-update backups, appearance, and scan behavior.'
              : 'Güvenlik korumaları, güncelleme öncesi yedekleme, görünüm ve tarama tercihleri.'}
          </p>
        </div>
      </div>

      <section className="panel-card">
        <h2 className="panel-heading">
          <span>{isEn ? 'Update Safety & Recovery' : 'Güncelleme Güvenliği ve Kurtarma'}</span>
        </h2>

        <div className="setting-row">
          <div>
            <div className="setting-title">
              {isEn
                ? 'Create Windows System Restore Point before updates'
                : 'Güncelleme öncesi Windows Geri Yükleme Noktası oluştur'}
            </div>
            <div className="setting-desc">
              {isEn
                ? 'Recommended safeguard before installing GPU, chipset, or storage drivers.'
                : 'Ekran kartı, yonga seti veya depolama sürücülerini kurmadan önce önerilen güvenlik adımı.'}
            </div>
          </div>
          <Toggle
            on={settings.autoCreateRestorePoint}
            onClick={() => onUpdate({ autoCreateRestorePoint: !settings.autoCreateRestorePoint })}
          />
        </div>

        <div className="setting-row">
          <div>
            <div className="setting-title">
              {isEn
                ? 'Automatically back up OEM drivers via pnputil'
                : 'Kurulum öncesi OEM sürücülerini pnputil ile otomatik yedekle'}
            </div>
            <div className="setting-desc">
              {isEn
                ? 'Exports working driver packages locally so you can restore anytime.'
                : 'Çalışan sürücü paketlerini yerel diske aktarır, istediğin zaman geri dönebilirsin.'}
            </div>
          </div>
          <Toggle
            on={settings.autoBackupBeforeUpdate}
            onClick={() => onUpdate({ autoBackupBeforeUpdate: !settings.autoBackupBeforeUpdate })}
          />
        </div>

        <div className="setting-row">
          <div style={{ minWidth: 0 }}>
            <div className="setting-title">{isEn ? 'Backup Directory' : 'Yedek Klasörü'}</div>
            <div className="setting-desc mono" style={{ wordBreak: 'break-all' }}>
              {settings.backupDirectory}
            </div>
          </div>
          <button type="button" className="btn btn-sm" onClick={onChooseBackupDir}>
            <FolderOpen size={13} />
            <span>{isEn ? 'Change' : 'Değiştir'}</span>
          </button>
        </div>
      </section>

      <section className="panel-card">
        <h2 className="panel-heading">
          <span>{isEn ? 'Scanning & Engine' : 'Tarama ve Motor'}</span>
        </h2>

        <div className="setting-row">
          <div>
            <div className="setting-title">
              {isEn ? 'Auto-scan drivers on launch' : 'Açılışta sürücüleri otomatik tara'}
            </div>
            <div className="setting-desc">
              {isEn
                ? 'Reads real WMI inventory and checks Windows Update Agent automatically when opened.'
                : 'Uygulama açıldığında donanım envanterini ve Windows Update sürücülerini otomatik tarar.'}
            </div>
          </div>
          <Toggle
            on={settings.scanOnLaunch}
            onClick={() => onUpdate({ scanOnLaunch: !settings.scanOnLaunch })}
          />
        </div>

        <div className="setting-row">
          <div>
            <div className="setting-title">
              {isEn ? 'Check official GPU & chipset vendors' : 'Resmi ekran kartı ve yonga seti üreticilerini kontrol et'}
            </div>
            <div className="setting-desc">
              {isEn
                ? 'Queries official vendor release metadata alongside Windows Update Agent.'
                : 'Windows Update Agent yanında resmi üretici sürüm bilgilerini de kontrol eder.'}
            </div>
          </div>
          <Toggle
            on={settings.includeVendorChecks}
            onClick={() => onUpdate({ includeVendorChecks: !settings.includeVendorChecks })}
          />
        </div>

        <div className="setting-row">
          <div>
            <div className="setting-title">
              {isEn ? 'Show Windows inbox generic drivers by default' : 'Dahili genel Windows sürücülerini varsayılan göster'}
            </div>
            <div className="setting-desc">
              {isEn
                ? 'Off by default to keep the driver list focused on OEM hardware.'
                : 'Listeyi donanım üreticisi sürücülerine odaklı tutmak için varsayılan kapalıdır.'}
            </div>
          </div>
          <Toggle
            on={settings.showMicrosoftCoreDrivers}
            onClick={() => onUpdate({ showMicrosoftCoreDrivers: !settings.showMicrosoftCoreDrivers })}
          />
        </div>

        <div className="setting-row">
          <div>
            <div className="setting-title">
              {isEn ? 'Check for app updates on startup' : 'Açılışta uygulama güncellemelerini kontrol et'}
            </div>
            <div className="setting-desc">
              {isEn
                ? 'Checks GitHub Releases and Microsoft Store catalog silently in the background.'
                : 'Arka planda sessizce GitHub Releases ve Microsoft Store kataloğunu kontrol eder.'}
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <button
              type="button"
              className="btn btn-sm"
              disabled={updateState?.status === 'checking'}
              onClick={() => {
                onCheckAppUpdate();
                onOpenUpdateModal();
              }}
            >
              <RefreshCw size={13} className={updateState?.status === 'checking' ? 'spin' : ''} />
              <span>{isEn ? 'Check Now' : 'Kontrol Et'}</span>
            </button>
            <Toggle
              on={settings.autoCheckAppUpdates}
              onClick={() => onUpdate({ autoCheckAppUpdates: !settings.autoCheckAppUpdates })}
            />
          </div>
        </div>

        {isAdmin === false && (
          <div className="setting-row">
            <div>
              <div className="setting-title">
                {isEn ? 'Administrator Session' : 'Yönetici Oturumu'}
              </div>
              <div className="setting-desc">
                {isEn
                  ? 'Running in Standard mode. UAC prompts appear per install/backup, or restart elevated.'
                  : 'Standart modda çalışıyor. Kurulum/yedekleme sırasında UAC istenir veya doğrudan yönetici olarak başlatabilirsin.'}
              </div>
            </div>
            <button type="button" className="btn btn-sm" onClick={onRestartAdmin}>
              <Shield size={13} />
              <span>{t('restartAdmin')}</span>
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
