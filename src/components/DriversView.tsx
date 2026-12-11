import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  ExternalLink,
  Loader2,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import type { DriverCategory, DriverScanSummary, InstalledDriver } from '@shared/types';
import {
  buildCatalogSearchUrl,
  getOfficialVendorPortalUrl,
  normalizeTurkish,
} from '@shared/driverUtils';
import { useI18n } from '../i18n';
import { formatAge } from '../utils/format';
import { CategoryIcon } from './CategoryIcon';

interface DriversViewProps {
  mode: 'all' | 'issues';
  scan: DriverScanSummary | null;
  scanning: boolean;
  showMicrosoftCore: boolean;
  focusedDriverId: string | null;
  onClearFocusedDriver: () => void;
  onScan: () => void;
  onOpenExternal: (url: string) => void;
  onOpenDeviceManager: () => void;
  onNotify: (msg: string, tone?: 'default' | 'safe' | 'warn' | 'danger') => void;
}

const CATEGORIES: Array<DriverCategory | 'all'> = [
  'all',
  'gpu',
  'network',
  'audio',
  'chipset',
  'storage',
  'bluetooth',
  'usb',
  'firmware',
  'other',
];

export function DriversView({
  mode,
  scan,
  scanning,
  showMicrosoftCore,
  focusedDriverId,
  onClearFocusedDriver,
  onScan,
  onOpenExternal,
  onOpenDeviceManager,
  onNotify,
}: DriversViewProps) {
  const { lang, t, catLabel } = useI18n();
  const isEn = lang === 'en';

  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<DriverCategory | 'all'>('all');
  const [includeMsGeneric, setIncludeMsGeneric] = useState(showMicrosoftCore);
  const [selectedId, setSelectedId] = useState<string | null>(focusedDriverId);

  useEffect(() => {
    if (focusedDriverId) {
      setSelectedId(focusedDriverId);
      setIncludeMsGeneric(true);
      onClearFocusedDriver();
    }
  }, [focusedDriverId, onClearFocusedDriver]);

  const drivers = scan?.drivers || [];

  const filtered = useMemo(() => {
    const q = normalizeTurkish(query.trim());
    return drivers.filter((d) => {
      if (mode === 'issues') {
        if (d.status !== 'error' && d.isSigned && d.problemCode === 0) return false;
      } else if (!includeMsGeneric && d.isMicrosoftGeneric && d.status === 'ok') {
        return false;
      }
      if (category !== 'all' && d.category !== category) return false;
      if (q) {
        const hay = normalizeTurkish(
          `${d.friendlyName} ${d.manufacturer} ${d.driverProvider} ${d.driverVersion} ${d.infName} ${d.primaryHardwareId}`,
        );
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [drivers, mode, includeMsGeneric, category, query]);

  const selectedDriver: InstalledDriver | null = useMemo(() => {
    if (selectedId) {
      const found = filtered.find((d) => d.id === selectedId) || drivers.find((d) => d.id === selectedId);
      if (found) return found;
    }
    return filtered[0] || null;
  }, [selectedId, filtered, drivers]);

  const errorCount = drivers.filter((d) => d.status === 'error').length;
  const unsignedCount = drivers.filter((d) => !d.isSigned).length;

  const copyText = (text: string) => {
    navigator.clipboard.writeText(text).then(() => {
      onNotify(isEn ? 'Copied to clipboard' : 'Panoya kopyalandı', 'safe');
    });
  };

  return (
    <div>
      <div className="view-header">
        <div>
          <h1 className="view-title">{mode === 'issues' ? t('tabIssues') : t('tabDrivers')}</h1>
          <p className="view-sub">
            {mode === 'issues'
              ? isEn
                ? 'Devices reporting missing, broken, disabled, or unsigned drivers.'
                : 'Eksik, hatalı, devre dışı veya imzasız sürücü bildiren aygıtlar.'
              : isEn
                ? 'Complete signed and unsigned Windows hardware driver inventory.'
                : 'Sistemde kurulu tüm Windows donanım sürücü envanteri.'}
          </p>
        </div>

        <div className="view-actions">
          <button type="button" className="btn" onClick={onOpenDeviceManager}>
            <ExternalLink size={14} />
            <span>{isEn ? 'Device Manager' : 'Aygıt Yöneticisi'}</span>
          </button>
          <button type="button" className="btn btn-primary" disabled={scanning} onClick={onScan}>
            {scanning ? <Loader2 size={14} className="spin" /> : <RefreshCw size={14} />}
            <span>{scanning ? t('scanning') : t('rescan')}</span>
          </button>
        </div>
      </div>

      {/* Single-line summary strip */}
      <div className="summary-line">
        <div className="summary-metrics">
          <span className="summary-metric">
            <span>{isEn ? 'Showing' : 'Gösterilen'}</span>
            <strong>{filtered.length}</strong>
          </span>
          <span className="summary-metric">
            <span>{isEn ? 'Total' : 'Toplam'}</span>
            <strong>{drivers.length}</strong>
          </span>
          <span className="summary-metric">
            <span>{isEn ? 'Errors' : 'Hatalı'}</span>
            <strong style={{ color: errorCount > 0 ? 'var(--status-danger-ink)' : undefined }}>
              {errorCount}
            </strong>
          </span>
          <span className="summary-metric">
            <span>{t('unsignedTag')}</span>
            <strong style={{ color: unsignedCount > 0 ? 'var(--status-warn-ink)' : undefined }}>
              {unsignedCount}
            </strong>
          </span>
        </div>

        {mode === 'all' && (
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: 12.5 }}>
            <input
              type="checkbox"
              checked={includeMsGeneric}
              onChange={(e) => setIncludeMsGeneric(e.target.checked)}
            />
            <span>{isEn ? 'Include Windows inbox drivers' : 'Windows dahili sürücülerini göster'}</span>
          </label>
        )}
      </div>

      {/* Single unified toolbar */}
      <div className="unified-toolbar">
        <div className="toolbar-group">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              className={`chip-btn ${category === cat ? 'active' : ''}`}
              onClick={() => setCategory(cat)}
            >
              {catLabel(cat)}
            </button>
          ))}
        </div>

        <div className="search-input-wrap">
          <Search size={14} />
          <input
            className="search-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={isEn ? 'Filter driver, INF or Hardware ID...' : 'Sürücü, INF veya Donanım ID...'}
          />
        </div>
      </div>

      {!scan && scanning ? (
        <div className="empty-state">
          <Loader2 size={24} className="spin" />
          <h3>{t('scanning')}</h3>
        </div>
      ) : filtered.length === 0 ? (
        <div className="empty-state">
          <CheckCircle2 size={26} color="var(--status-safe)" />
          <h3>
            {mode === 'issues'
              ? isEn
                ? 'No problematic or unsigned drivers found'
                : 'Sorunlu veya imzasız sürücü bulunamadı'
              : isEn
                ? 'No drivers match this filter'
                : 'Bu filtreyle eşleşen sürücü yok'}
          </h3>
          <p>
            {mode === 'issues'
              ? isEn
                ? 'All detected Windows PnP hardware devices report healthy signed status.'
                : 'Algılanan tüm Windows PnP aygıtları sağlıklı ve imzalı durumda.'
              : isEn
                ? 'Try clearing search or enabling Windows inbox drivers.'
                : 'Aramayı temizle veya dahili Windows sürücülerini aç.'}
          </p>
        </div>
      ) : (
        <div className="split-workspace">
          <div className="row-list">
            {filtered.map((d) => {
              const isSelected = selectedDriver?.id === d.id;
              return (
                <div
                  key={d.id}
                  className={`item-row clickable ${isSelected ? 'selected' : ''}`}
                  onClick={() => setSelectedId(d.id)}
                >
                  <div className="row-main">
                    <div className="row-icon">
                      <CategoryIcon category={d.category} size={17} />
                    </div>
                    <div className="row-info">
                      <div className="row-title-line">
                        <span className="row-title">{d.friendlyName}</span>
                        {d.status === 'error' && (
                          <span className="status-pill danger">
                            <AlertTriangle size={11} />
                            {isEn ? `Code ${d.problemCode}` : `Kod ${d.problemCode}`}
                          </span>
                        )}
                        {!d.isSigned && (
                          <span className="status-pill warn">
                            <ShieldAlert size={11} />
                            {t('unsignedTag')}
                          </span>
                        )}
                        {d.isSystemCritical && (
                          <span className="status-pill">{t('criticalTag')}</span>
                        )}
                      </div>
                      <div className="row-meta">
                        <span>{d.driverProvider}</span>
                        <span className="mono">· v{d.driverVersion}</span>
                        {d.driverDate && <span className="mono">· {d.driverDate}</span>}
                        {d.infName && <span className="mono">· {d.infName}</span>}
                      </div>
                    </div>
                  </div>

                  <div className="row-actions">
                    <div className="row-secondary-actions">
                      <button
                        type="button"
                        className="btn btn-sm btn-ghost"
                        title={t('catalogSearch')}
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenExternal(buildCatalogSearchUrl(d.primaryHardwareId, d.friendlyName));
                        }}
                      >
                        <ExternalLink size={13} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Right single-focus inspector panel (Kapsül UX standard) */}
          {selectedDriver && (
            <aside className="inspector-panel">
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                <div className="row-icon">
                  <CategoryIcon category={selectedDriver.category} size={18} />
                </div>
                <div style={{ minWidth: 0 }}>
                  <h3 className="inspector-title">{selectedDriver.friendlyName}</h3>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 6 }}>
                    <span className="status-pill">{catLabel(selectedDriver.category)}</span>
                    <span className={`status-pill ${selectedDriver.isSigned ? 'safe' : 'warn'}`}>
                      {selectedDriver.isSigned ? <ShieldCheck size={11} /> : <ShieldAlert size={11} />}
                      {selectedDriver.isSigned ? t('signedTag') : t('unsignedTag')}
                    </span>
                  </div>
                </div>
              </div>

              {selectedDriver.problemSummary && (
                <div
                  className="status-pill danger"
                  style={{ borderRadius: 10, padding: '8px 10px', width: '100%' }}
                >
                  <AlertTriangle size={14} />
                  <span>{selectedDriver.problemSummary}</span>
                </div>
              )}

              <div className="inspector-kv">
                <div className="kv-row">
                  <span className="kv-label">{isEn ? 'Provider / Manufacturer' : 'Sağlayıcı / Üretici'}</span>
                  <span className="kv-value">
                    {selectedDriver.driverProvider}
                    {selectedDriver.manufacturer !== selectedDriver.driverProvider
                      ? ` · ${selectedDriver.manufacturer}`
                      : ''}
                  </span>
                </div>

                <div className="kv-row">
                  <span className="kv-label">{isEn ? 'Version & Date' : 'Sürüm & Tarih'}</span>
                  <span className="kv-value mono">
                    v{selectedDriver.driverVersion} · {selectedDriver.driverDate || '—'} ·{' '}
                    {formatAge(selectedDriver.ageDays, lang)}
                  </span>
                </div>

                <div className="kv-row">
                  <span className="kv-label">INF</span>
                  <span className="kv-value mono">{selectedDriver.infName || '—'}</span>
                </div>

                {selectedDriver.signer && (
                  <div className="kv-row">
                    <span className="kv-label">{isEn ? 'Digital Signer' : 'Dijital İmzalayan'}</span>
                    <span className="kv-value">{selectedDriver.signer}</span>
                  </div>
                )}

                {selectedDriver.primaryHardwareId && (
                  <div className="kv-row">
                    <span className="kv-label">Hardware ID</span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span className="kv-value mono selectable" style={{ fontSize: 11.5, flex: 1 }}>
                        {selectedDriver.primaryHardwareId}
                      </span>
                      <button
                        type="button"
                        className="btn btn-sm btn-ghost"
                        onClick={() => copyText(selectedDriver.primaryHardwareId)}
                        title={isEn ? 'Copy Hardware ID' : 'Donanım ID Kopyala'}
                      >
                        <Copy size={12} />
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() =>
                    onOpenExternal(
                      buildCatalogSearchUrl(
                        selectedDriver.primaryHardwareId,
                        selectedDriver.friendlyName,
                      ),
                    )
                  }
                >
                  <ExternalLink size={13} />
                  <span>{isEn ? 'Search Microsoft Update Catalog' : 'Microsoft Update Kataloğunda Ara'}</span>
                </button>

                {selectedDriver.vendorKey && (
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() =>
                      onOpenExternal(
                        getOfficialVendorPortalUrl(
                          selectedDriver.vendorKey!,
                          selectedDriver.friendlyName,
                        ),
                      )
                    }
                  >
                    <ExternalLink size={13} />
                    <span>{t('officialPortal')}</span>
                  </button>
                )}
              </div>
            </aside>
          )}
        </div>
      )}
    </div>
  );
}
