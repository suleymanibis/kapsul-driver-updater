import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Download,
  MonitorPlay,
  Trash2,
} from 'lucide-react';
import type { DriverHistoryEntry, DriverScanSummary } from '@shared/types';
import { useI18n } from '../i18n';
import { formatBytes, formatTimestamp } from '../utils/format';

interface HistoryViewProps {
  scan: DriverScanSummary | null;
  history: DriverHistoryEntry[];
  onClearHistory: () => Promise<void>;
  onExportReport: () => Promise<void>;
}

export function HistoryView({
  scan,
  history,
  onClearHistory,
  onExportReport,
}: HistoryViewProps) {
  const { lang, t } = useI18n();
  const isEn = lang === 'en';
  const hw = scan?.hardware;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="view-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="view-title">{t('tabHistory')}</h1>
          <p className="view-sub">
            {isEn
              ? 'Motherboard, BIOS, CPU, GPU hardware profile and chronological driver operation log.'
              : 'Anakart, BIOS, işlemci, ekran kartı profili ve kronolojik sürücü işlem günlüğü.'}
          </p>
        </div>

        <div className="view-actions">
          <button
            type="button"
            className="btn"
            disabled={!scan}
            onClick={onExportReport}
          >
            <Download size={14} />
            <span>{t('exportReport')}</span>
          </button>
          {history.length > 0 && (
            <button type="button" className="btn btn-ghost" onClick={onClearHistory}>
              <Trash2 size={14} />
              <span>{isEn ? 'Clear Log' : 'Günlüğü Temizle'}</span>
            </button>
          )}
        </div>
      </div>

      {hw && (
        <section className="panel-card">
          <h2 className="panel-heading">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <Cpu size={16} />
              <span>{isEn ? 'System Hardware Profile' : 'Sistem Donanım Profili'}</span>
            </span>
            <span className="status-pill mono">{hw.computerName}</span>
          </h2>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
              gap: '12px 24px',
            }}
          >
            <div className="kv-row">
              <span className="kv-label">{isEn ? 'Operating System' : 'İşletim Sistemi'}</span>
              <span className="kv-value">
                {hw.osName} · Build <span className="mono">{hw.osBuild || hw.osVersion}</span>
              </span>
            </div>

            <div className="kv-row">
              <span className="kv-label">{isEn ? 'Processor' : 'İşlemci'}</span>
              <span className="kv-value">
                {hw.cpuName} · <span className="mono">{hw.cpuCores} threads</span>
              </span>
            </div>

            <div className="kv-row">
              <span className="kv-label">{isEn ? 'Motherboard' : 'Anakart'}</span>
              <span className="kv-value">
                {hw.motherboardManufacturer} {hw.motherboardProduct}
              </span>
            </div>

            <div className="kv-row">
              <span className="kv-label">BIOS / UEFI</span>
              <span className="kv-value mono">
                {hw.biosVersion}
                {hw.biosDate ? ` · ${hw.biosDate}` : ''}
              </span>
            </div>

            <div className="kv-row">
              <span className="kv-label">{isEn ? 'Memory & System Drive' : 'Bellek & Sistem Diski'}</span>
              <span className="kv-value mono">
                RAM {formatBytes(hw.totalMemBytes)} · C: {formatBytes(hw.diskFreeBytes)} /{' '}
                {formatBytes(hw.diskTotalBytes)}
              </span>
            </div>

            <div className="kv-row">
              <span className="kv-label">{isEn ? 'Graphics Adapter' : 'Ekran Kartı'}</span>
              <span className="kv-value">
                {hw.gpus.length > 0 ? (
                  hw.gpus.map((g, i) => (
                    <div key={`${g.name}-${i}`} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <MonitorPlay size={12} />
                      <span>{g.name}</span>
                      {g.driverVersion && <span className="mono" style={{ color: 'var(--ink-muted)' }}>v{g.driverVersion}</span>}
                    </div>
                  ))
                ) : (
                  '—'
                )}
              </span>
            </div>
          </div>
        </section>
      )}

      <section className="panel-card">
        <h2 className="panel-heading">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <Activity size={16} />
            <span>{isEn ? 'Activity Timeline' : 'İşlem Geçmişi'}</span>
          </span>
          <span className="status-pill mono">{history.length}</span>
        </h2>

        {history.length === 0 ? (
          <div style={{ padding: '24px 0', textAlign: 'center', color: 'var(--ink-muted)' }}>
            {isEn ? 'No driver operations recorded yet.' : 'Henüz kayıtlı sürücü işlemi yok.'}
          </div>
        ) : (
          <div className="row-list">
            {history.map((entry) => (
              <div key={entry.id} className="item-row">
                <div className="row-main">
                  <div className="row-icon">
                    {entry.status === 'error' ? (
                      <AlertTriangle size={15} color="var(--status-danger)" />
                    ) : entry.status === 'warning' ? (
                      <AlertTriangle size={15} color="var(--status-warn)" />
                    ) : (
                      <CheckCircle2 size={15} color="var(--status-safe)" />
                    )}
                  </div>
                  <div className="row-info">
                    <div className="row-title-line">
                      <span className="row-title">{entry.title}</span>
                      <span className="status-pill mono">{entry.action}</span>
                    </div>
                    <div className="row-meta">
                      <span className="mono">{formatTimestamp(entry.timestamp, lang)}</span>
                      <span>· {entry.details}</span>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
