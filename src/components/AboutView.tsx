import { ExternalLink, RefreshCw, ShieldCheck, Wrench } from 'lucide-react';
import type { UpdateState } from '@shared/types';
import { useI18n } from '../i18n';

interface AboutViewProps {
  updateState: UpdateState | null;
  onCheckAppUpdate: () => void;
  onOpenUpdateModal: () => void;
  onOpenExternal: (url: string) => void;
  onOpenTool: (tool: 'devmgmt' | 'windowsupdate' | 'rstrui') => void;
}

export function AboutView({
  updateState,
  onCheckAppUpdate,
  onOpenUpdateModal,
  onOpenExternal,
  onOpenTool,
}: AboutViewProps) {
  const { lang, t } = useI18n();
  const isEn = lang === 'en';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="view-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="view-title">{t('tabAbout')}</h1>
          <p className="view-sub">
            {isEn
              ? 'Part of the Kapsül Windows utility family — 100% local, zero telemetry, official driver sources only.'
              : 'Kapsül Windows araç ailesinin parçası — %100 yerel, sıfır telemetri, yalnızca resmi sürücü kaynakları.'}
          </p>
        </div>
      </div>

      <section className="panel-card" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div className="brand-mark" style={{ width: 46, height: 46, borderRadius: 13 }}>
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none">
              <rect x="3" y="3" width="8" height="8" rx="2.5" fill="#0f0f11" />
              <rect x="13" y="3" width="8" height="8" rx="2.5" fill="#76767c" />
              <rect x="3" y="13" width="8" height="8" rx="2.5" fill="#76767c" />
              <circle cx="17" cy="17" r="4" fill="#0f0f11" />
              <path
                d="M17 19V15M15.4 16.6L17 15L18.6 16.6"
                stroke="#ffffff"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
          <div>
            <div style={{ fontFamily: 'var(--font-display)', fontSize: 18, fontWeight: 700 }}>
              Kapsül: Driver Updater
            </div>
            <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)' }}>
              v{__APP_VERSION__} · MIT License · Suleyman Ibis
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-sm btn-primary"
            disabled={updateState?.status === 'checking'}
            onClick={() => {
              onCheckAppUpdate();
              onOpenUpdateModal();
            }}
          >
            <RefreshCw size={13} className={updateState?.status === 'checking' ? 'spin' : ''} />
            <span>{isEn ? 'Check Updates' : 'Güncelleme Kontrol Et'}</span>
          </button>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => onOpenExternal('https://github.com/suleymanibis/kapsul-driver-updater')}
          >
            <ExternalLink size={13} />
            <span>GitHub</span>
          </button>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => onOpenExternal('https://github.com/suleymanibis/kapsul-desk')}
          >
            <ExternalLink size={13} />
            <span>Kapsül Desk</span>
          </button>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => onOpenExternal('https://suleymanibis.dev')}
          >
            <ExternalLink size={13} />
            <span>suleymanibis.dev</span>
          </button>
        </div>
      </section>

      <section className="panel-card">
        <h2 className="panel-heading">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <ShieldCheck size={16} />
            <span>{isEn ? 'Trust & Privacy Architecture' : 'Güven ve Gizlilik Mimarisi'}</span>
          </span>
        </h2>
        <div className="inspector-kv">
          <div className="kv-row">
            <span className="kv-label">{isEn ? 'Driver Sources' : 'Sürücü Kaynakları'}</span>
            <span className="kv-value">
              {isEn
                ? 'Microsoft Windows Update Agent (WHQL), Windows PnPUtil / CIM, and official NVIDIA / AMD / Intel / Realtek portals. Never third-party mirror packs.'
                : 'Microsoft Windows Update Agent (WHQL), Windows PnPUtil / CIM ve resmi NVIDIA / AMD / Intel / Realtek portalları. Üçüncü parti paket mirror yok.'}
            </span>
          </div>
          <div className="kv-row">
            <span className="kv-label">{isEn ? 'Safety First' : 'Önce Güvenlik'}</span>
            <span className="kv-value">
              {isEn
                ? 'Automatic Windows Restore Point and pnputil OEM backup options before every driver install. No forced Driver Store removals.'
                : 'Her sürücü kurulumu öncesi otomatik Windows Geri Yükleme Noktası ve pnputil OEM yedekleme. Zorla Driver Store silme yok.'}
            </span>
          </div>
        </div>
      </section>

      <section className="panel-card">
        <h2 className="panel-heading">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <Wrench size={16} />
            <span>{isEn ? 'Windows Built-In Driver Tools' : 'Windows Yerleşik Sürücü Araçları'}</span>
          </span>
        </h2>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-sm" onClick={() => onOpenTool('devmgmt')}>
            <ExternalLink size={13} />
            <span>{isEn ? 'Device Manager (devmgmt.msc)' : 'Aygıt Yöneticisi'}</span>
          </button>
          <button type="button" className="btn btn-sm" onClick={() => onOpenTool('windowsupdate')}>
            <ExternalLink size={13} />
            <span>{isEn ? 'Windows Optional Updates' : 'Windows İsteğe Bağlı Güncellemeler'}</span>
          </button>
          <button type="button" className="btn btn-sm" onClick={() => onOpenTool('rstrui')}>
            <ExternalLink size={13} />
            <span>{isEn ? 'System Restore (rstrui.exe)' : 'Sistem Geri Yükleme'}</span>
          </button>
        </div>
      </section>
    </div>
  );
}
