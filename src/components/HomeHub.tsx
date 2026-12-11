import type { ReactNode } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowUpCircle,
  Cpu,
  HardDrive,
  Info,
  Layers,
  Loader2,
  MonitorPlay,
  RefreshCw,
  Settings,
  ShieldCheck,
  Wifi,
} from 'lucide-react';
import type {
  ActiveTab,
  DriverBackupSnapshot,
  DriverScanSummary,
  OperationProgress,
  TelemetrySnapshot,
} from '@shared/types';
import { useI18n } from '../i18n';
import { formatBytes } from '../utils/format';

interface HomeHubProps {
  onSelectTab: (tab: ActiveTab) => void;
  onScan: () => void;
  onInspectDriver: (driverId: string) => void;
  scan: DriverScanSummary | null;
  scanning: boolean;
  progress: OperationProgress | null;
  telemetry: TelemetrySnapshot | null;
  backups: DriverBackupSnapshot[];
}

interface HubTileDef {
  id: Exclude<ActiveTab, 'home'>;
  title: string;
  sub: string;
  icon: ReactNode;
  badge?: string;
  badgeVariant?: 'default' | 'highlight' | 'danger';
  accent: string;
  glow: string;
  border: string;
}

export function HomeHub({
  onSelectTab,
  onScan,
  onInspectDriver,
  scan,
  scanning,
  progress,
  telemetry,
  backups,
}: HomeHubProps) {
  const { lang, t } = useI18n();
  const isEn = lang === 'en';

  const activeUpdates = scan ? scan.updates.filter((u) => !u.isIgnored) : [];
  const vendorUpdates = scan ? scan.advisories.filter((a) => a.status === 'update-available') : [];
  const issueDrivers = scan
    ? scan.drivers.filter((d) => d.status === 'error' || !d.isSigned)
    : [];

  const totalPending = activeUpdates.length + vendorUpdates.length;

  const ramUsed = telemetry ? Math.max(0, telemetry.totalMemBytes - telemetry.freeMemBytes) : 0;
  const ramPct =
    telemetry && telemetry.totalMemBytes > 0 ? (ramUsed / telemetry.totalMemBytes) * 100 : null;

  const diskUsed = telemetry ? Math.max(0, telemetry.diskTotalBytes - telemetry.diskFreeBytes) : 0;
  const diskPct =
    telemetry && telemetry.diskTotalBytes > 0 ? (diskUsed / telemetry.diskTotalBytes) * 100 : null;

  // Never show fake health on initial launch (Kapsül rule)
  const healthLabel =
    !scan || scanning
      ? t('scanning')
      : issueDrivers.some((d) => d.status === 'error')
        ? `${issueDrivers.filter((d) => d.status === 'error').length} ${t('issuesFound')}`
        : totalPending > 0
          ? `${totalPending} ${t('updatesAvailable')}`
          : t('healthy');

  const healthDotColor =
    !scan || scanning
      ? 'var(--ink-muted)'
      : issueDrivers.some((d) => d.status === 'error')
        ? 'var(--status-danger)'
        : totalPending > 0
          ? 'var(--status-warn)'
          : 'var(--status-safe)';

  const tiles: HubTileDef[] = [
    {
      id: 'updates',
      title: t('tabUpdates'),
      sub: t('tabUpdatesSub'),
      icon: <ArrowUpCircle size={30} strokeWidth={1.85} />,
      badge: scan ? String(activeUpdates.length) : undefined,
      badgeVariant: activeUpdates.length > 0 ? 'highlight' : 'default',
      accent: '#7aa2d4',
      glow: 'rgba(122, 162, 212, 0.1)',
      border: 'rgba(122, 162, 212, 0.22)',
    },
    {
      id: 'drivers',
      title: t('tabDrivers'),
      sub: t('tabDriversSub'),
      icon: <Cpu size={30} strokeWidth={1.85} />,
      badge: scan ? String(scan.drivers.length) : undefined,
      accent: '#9b8ec9',
      glow: 'rgba(155, 142, 201, 0.1)',
      border: 'rgba(155, 142, 201, 0.22)',
    },
    {
      id: 'issues',
      title: t('tabIssues'),
      sub: t('tabIssuesSub'),
      icon: <AlertTriangle size={30} strokeWidth={1.85} />,
      badge: scan && issueDrivers.length > 0 ? String(issueDrivers.length) : undefined,
      badgeVariant: issueDrivers.some((d) => d.status === 'error') ? 'danger' : 'default',
      accent: '#d49635',
      glow: 'rgba(212, 150, 53, 0.1)',
      border: 'rgba(212, 150, 53, 0.22)',
    },
    {
      id: 'vendors',
      title: t('tabVendors'),
      sub: t('tabVendorsSub'),
      icon: <Layers size={30} strokeWidth={1.85} />,
      badge: scan && scan.advisories.length > 0 ? String(scan.advisories.length) : undefined,
      badgeVariant: vendorUpdates.length > 0 ? 'highlight' : 'default',
      accent: '#5ea8b5',
      glow: 'rgba(94, 168, 181, 0.1)',
      border: 'rgba(94, 168, 181, 0.22)',
    },
    {
      id: 'backups',
      title: t('tabBackups'),
      sub: t('tabBackupsSub'),
      icon: <ShieldCheck size={30} strokeWidth={1.85} />,
      badge: backups.length > 0 ? String(backups.length) : undefined,
      accent: '#55ad83',
      glow: 'rgba(85, 173, 131, 0.1)',
      border: 'rgba(85, 173, 131, 0.22)',
    },
    {
      id: 'history',
      title: t('tabHistory'),
      sub: t('tabHistorySub'),
      icon: <Activity size={30} strokeWidth={1.85} />,
      badge: scan ? `${scan.durationMs} ms` : undefined,
      accent: '#6fa4c7',
      glow: 'rgba(111, 164, 199, 0.1)',
      border: 'rgba(111, 164, 199, 0.22)',
    },
    {
      id: 'settings',
      title: t('tabSettings'),
      sub: t('tabSettingsSub'),
      icon: <Settings size={30} strokeWidth={1.85} />,
      accent: 'var(--ink-secondary)',
      glow: 'var(--bg-inset)',
      border: 'var(--border-hairline)',
    },
    {
      id: 'about',
      title: t('tabAbout'),
      sub: t('tabAboutSub'),
      icon: <Info size={30} strokeWidth={1.85} />,
      badge: `v${__APP_VERSION__}`,
      accent: '#63a69f',
      glow: 'rgba(99, 166, 159, 0.1)',
      border: 'rgba(99, 166, 159, 0.22)',
    },
  ];

  // Key detected hardware chips for the bottom quick strip (matches Kapsül's bottom strip)
  const keyDrivers = scan
    ? [
        scan.drivers.find((d) => d.category === 'gpu'),
        scan.drivers.find((d) => d.category === 'network'),
        scan.drivers.find((d) => d.category === 'audio'),
        scan.drivers.find((d) => d.category === 'storage'),
      ].filter((d): d is NonNullable<typeof d> => Boolean(d))
    : [];

  return (
    <div className="home-hub">
      <div className="home-deck-header">
        <div>
          <h1 className="home-deck-title">{t('deckTitle')}</h1>
          <p className="home-deck-sub">{t('deckSub')}</p>
        </div>

        <div className="home-telemetry-strip">
          <button
            type="button"
            className="home-stat-pill"
            onClick={() => onSelectTab(issueDrivers.length > 0 ? 'issues' : 'updates')}
          >
            <span className="home-stat-dot" style={{ background: healthDotColor }} />
            <span>{healthLabel}</span>
          </button>

          <div
            className="home-stat-pill"
            title={
              telemetry
                ? `${formatBytes(ramUsed)} / ${formatBytes(telemetry.totalMemBytes)}`
                : undefined
            }
          >
            <Cpu size={14} color="var(--accent-primary)" />
            <span>{t('ramLabel')}</span>
            <strong className="mono">{ramPct !== null ? `${ramPct.toFixed(0)}%` : '—'}</strong>
          </div>

          <div
            className="home-stat-pill"
            title={
              telemetry
                ? `${formatBytes(diskUsed)} / ${formatBytes(telemetry.diskTotalBytes)}`
                : undefined
            }
          >
            <HardDrive size={14} color="var(--accent-secondary)" />
            <span>{t('diskLabel')}</span>
            <strong className="mono">{diskPct !== null ? `${diskPct.toFixed(0)}%` : '—'}</strong>
          </div>

          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={scanning}
            onClick={onScan}
            style={{ height: 34, borderRadius: 999, padding: '0 14px' }}
          >
            {scanning ? <Loader2 size={14} className="spin" /> : <RefreshCw size={14} />}
            <span>{scanning ? t('scanning') : t('scanNow')}</span>
          </button>
        </div>
      </div>

      {scanning && progress && (
        <div className="progress-banner" style={{ marginBottom: 0 }}>
          <div className="progress-top">
            <span>{progress.stage}</span>
            <span className="mono">{progress.percent}%</span>
          </div>
          <div className="progress-track">
            <div className="progress-fill" style={{ width: `${progress.percent}%` }} />
          </div>
        </div>
      )}

      <div className="home-grid">
        {tiles.map((tile) => (
          <button
            key={tile.id}
            type="button"
            className="hub-tile"
            onClick={() => onSelectTab(tile.id)}
          >
            {tile.badge && (
              <span
                className={`hub-tile-badge ${
                  tile.badgeVariant === 'highlight'
                    ? 'highlight'
                    : tile.badgeVariant === 'danger'
                      ? 'danger'
                      : ''
                }`}
              >
                {tile.badge}
              </span>
            )}
            <div
              className="hub-tile-icon"
              style={{
                color: tile.accent,
                background: tile.glow,
                border: `1px solid ${tile.border}`,
              }}
            >
              {tile.icon}
            </div>
            <div className="hub-tile-title">{tile.title}</div>
            <div className="hub-tile-sub">{tile.sub}</div>
          </button>
        ))}
      </div>

      <div className="home-bottom-strip">
        <div className="home-hw-chips">
          <span className="home-hw-label">
            <MonitorPlay size={14} />
            <span>{isEn ? 'Detected Hardware' : 'Algılanan Donanım'}</span>
          </span>

          {keyDrivers.length === 0 ? (
            <span style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>
              {scanning
                ? t('scanning')
                : isEn
                  ? 'Run a scan to inspect your hardware drivers.'
                  : 'Donanım sürücülerini görmek için tarama başlat.'}
            </span>
          ) : (
            keyDrivers.map((d) => (
              <button
                key={d.id}
                type="button"
                className="hw-chip"
                onClick={() => onInspectDriver(d.id)}
                title={`${d.friendlyName} · v${d.driverVersion}`}
              >
                {d.category === 'network' ? <Wifi size={12} /> : <Cpu size={12} />}
                <span>{d.friendlyName}</span>
                <span className="hw-chip-tag">v{d.driverVersion}</span>
              </button>
            ))
          )}
        </div>

        <button
          type="button"
          className="version-pill-btn"
          onClick={() => onSelectTab('about')}
          title={t('tabAbout')}
        >
          v{__APP_VERSION__}
        </button>
      </div>
    </div>
  );
}
