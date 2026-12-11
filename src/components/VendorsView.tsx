import { useState } from 'react';
import {
  AlertTriangle,
  ArrowUpCircle,
  CheckCircle2,
  Download,
  ExternalLink,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import type { DriverScanSummary, VendorKey } from '@shared/types';
import { useI18n } from '../i18n';
import { CategoryIcon } from './CategoryIcon';

interface VendorsViewProps {
  scan: DriverScanSummary | null;
  scanning: boolean;
  onScan: () => void;
  onOpenExternal: (url: string) => void;
}

export function VendorsView({ scan, scanning, onScan, onOpenExternal }: VendorsViewProps) {
  const { lang, t, catLabel } = useI18n();
  const isEn = lang === 'en';
  const [vendorFilter, setVendorFilter] = useState<VendorKey | 'all'>('all');

  const advisories = scan?.advisories || [];
  const vendorsPresent = Array.from(new Set(advisories.map((a) => a.vendor)));
  const filtered =
    vendorFilter === 'all' ? advisories : advisories.filter((a) => a.vendor === vendorFilter);

  const updateCount = advisories.filter((a) => a.status === 'update-available').length;
  const ageWarnCount = advisories.filter((a) => a.status === 'age-warning').length;

  return (
    <div>
      <div className="view-header">
        <div>
          <h1 className="view-title">{t('tabVendors')}</h1>
          <p className="view-sub">
            {isEn
              ? 'Official NVIDIA, AMD, Intel, and Realtek hardware checks with verified vendor portals.'
              : 'Algılanan NVIDIA, AMD, Intel ve Realtek donanımları için doğrulanmış resmi üretici merkezi.'}
          </p>
        </div>

        <div className="view-actions">
          <button type="button" className="btn btn-primary" disabled={scanning} onClick={onScan}>
            {scanning ? <Loader2 size={14} className="spin" /> : <RefreshCw size={14} />}
            <span>{scanning ? t('scanning') : t('rescan')}</span>
          </button>
        </div>
      </div>

      <div className="summary-line">
        <div className="summary-metrics">
          <span className="summary-metric">
            <span>{isEn ? 'Tracked Hardware' : 'Takip Edilen Donanım'}</span>
            <strong>{advisories.length}</strong>
          </span>
          <span className="summary-metric">
            <span>{isEn ? 'Newer Vendor Release' : 'Yeni Üretici Sürümü'}</span>
            <strong style={{ color: updateCount > 0 ? 'var(--status-info-ink)' : undefined }}>
              {updateCount}
            </strong>
          </span>
          <span className="summary-metric">
            <span>{isEn ? 'Older Than 2 Yr' : '2 Yıldan Eski'}</span>
            <strong style={{ color: ageWarnCount > 0 ? 'var(--status-warn-ink)' : undefined }}>
              {ageWarnCount}
            </strong>
          </span>
        </div>

        <span style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
          {isEn ? 'Official HTTPS vendor domains only' : 'Yalnızca resmi HTTPS üretici alan adları'}
        </span>
      </div>

      {vendorsPresent.length > 0 && (
        <div className="unified-toolbar">
          <div className="toolbar-group">
            <button
              type="button"
              className={`chip-btn ${vendorFilter === 'all' ? 'active' : ''}`}
              onClick={() => setVendorFilter('all')}
            >
              {t('catAll')}
            </button>
            {vendorsPresent.map((v) => (
              <button
                key={v}
                type="button"
                className={`chip-btn ${vendorFilter === v ? 'active' : ''}`}
                onClick={() => setVendorFilter(v)}
              >
                {v.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
      )}

      {!scan && scanning ? (
        <div className="empty-state">
          <Loader2 size={24} className="spin" />
          <h3>{t('scanning')}</h3>
        </div>
      ) : filtered.length === 0 ? (
        <div className="empty-state">
          <CheckCircle2 size={24} />
          <h3>{isEn ? 'No vendor hardware detected yet' : 'Henüz üretici donanımı taranmadı'}</h3>
          <p>
            {isEn
              ? 'Run a scan to inspect your GPU, chipset, network, and audio vendors.'
              : 'Ekran kartı, yonga seti, ağ ve ses üreticilerini görmek için tarama başlat.'}
          </p>
        </div>
      ) : (
        <div className="row-list">
          {filtered.map((adv) => (
            <div key={adv.id} className="item-row">
              <div className="row-main">
                <div className="row-icon">
                  <CategoryIcon category={adv.category} size={17} />
                </div>
                <div className="row-info">
                  <div className="row-title-line">
                    <span className="row-title">{adv.deviceName}</span>
                    <span className="status-pill">{adv.vendorName}</span>
                    <span className="status-pill">{catLabel(adv.category)}</span>
                    {adv.status === 'update-available' && (
                      <span className="status-pill info">
                        <ArrowUpCircle size={11} />
                        {isEn ? `New v${adv.latestVersion}` : `Yeni v${adv.latestVersion}`}
                      </span>
                    )}
                    {adv.status === 'age-warning' && (
                      <span className="status-pill warn">
                        <AlertTriangle size={11} />
                        {isEn ? 'Aging Driver' : 'Eski Sürücü'}
                      </span>
                    )}
                    {adv.status === 'up-to-date' && (
                      <span className="status-pill safe">
                        <CheckCircle2 size={11} />
                        {t('healthy')}
                      </span>
                    )}
                  </div>
                  <div className="row-meta">
                    <span className="mono">{adv.installedVersion}</span>
                    {adv.installedDate && <span className="mono">· {adv.installedDate}</span>}
                    <span>· {adv.notes}</span>
                  </div>
                </div>
              </div>

              <div className="row-actions">
                <div className="row-secondary-actions">
                  <button
                    type="button"
                    className="btn btn-sm btn-ghost"
                    onClick={() => onOpenExternal(adv.catalogSearchUrl)}
                  >
                    <ExternalLink size={13} />
                    <span>{t('catalogSearch')}</span>
                  </button>
                </div>

                {adv.directDownloadUrl ? (
                  <button
                    type="button"
                    className="btn btn-sm btn-primary"
                    onClick={() => onOpenExternal(adv.directDownloadUrl!)}
                  >
                    <Download size={13} />
                    <span>{t('directDownload')}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => onOpenExternal(adv.officialPortalUrl)}
                  >
                    <ExternalLink size={13} />
                    <span>{t('officialPortal')}</span>
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
