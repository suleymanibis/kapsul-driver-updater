import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import {
  Activity,
  AlertTriangle,
  ArrowUpCircle,
  Cpu,
  Download,
  HardDriveDownload,
  Info,
  Layers,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
} from 'lucide-react';
import type { ActiveTab, InstalledDriver, PendingDriverUpdate } from '@shared/types';
import { normalizeTurkish } from '@shared/driverUtils';
import { useI18n } from '../i18n';
import { CategoryIcon } from './CategoryIcon';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  onSelectTab: (tab: ActiveTab) => void;
  onScan: () => void;
  onCreateBackup: () => void;
  onCreateRestorePoint: () => void;
  onExportReport: () => void;
  onInspectDriver: (driverId: string) => void;
  drivers: InstalledDriver[];
  updates: PendingDriverUpdate[];
}

interface PaletteItem {
  id: string;
  label: string;
  sub: string;
  icon: ReactNode;
  run: () => void;
}

export function CommandPalette({
  open,
  onClose,
  onSelectTab,
  onScan,
  onCreateBackup,
  onCreateRestorePoint,
  onExportReport,
  onInspectDriver,
  drivers,
  updates,
}: CommandPaletteProps) {
  const { lang, t } = useI18n();
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setSelectedIndex(0);
    const id = requestAnimationFrame(() => inputRef.current?.focus());
    return () => cancelAnimationFrame(id);
  }, [open]);

  const items = useMemo<PaletteItem[]>(() => {
    const q = normalizeTurkish(query.trim());

    const actions: PaletteItem[] = [
      {
        id: 'act-scan',
        label: t('scanNow'),
        sub: lang === 'en' ? 'Scan hardware, WUA & vendors' : 'Donanım, WUA ve üreticileri tara',
        icon: <RefreshCw size={15} />,
        run: onScan,
      },
      {
        id: 'act-backup',
        label: t('createBackup'),
        sub: lang === 'en' ? 'Export OEM drivers via pnputil' : 'OEM sürücülerini pnputil ile yedekle',
        icon: <HardDriveDownload size={15} />,
        run: onCreateBackup,
      },
      {
        id: 'act-rp',
        label: t('createRestorePoint'),
        sub: lang === 'en' ? 'Create Windows restore checkpoint' : 'Windows geri yükleme noktası oluştur',
        icon: <ShieldCheck size={15} />,
        run: onCreateRestorePoint,
      },
      {
        id: 'act-report',
        label: t('exportReport'),
        sub: lang === 'en' ? 'Save hardware & driver JSON report' : 'Donanım ve sürücü JSON raporu kaydet',
        icon: <Download size={15} />,
        run: onExportReport,
      },
      {
        id: 'nav-updates',
        label: t('tabUpdates'),
        sub: t('tabUpdatesSub'),
        icon: <ArrowUpCircle size={15} />,
        run: () => onSelectTab('updates'),
      },
      {
        id: 'nav-drivers',
        label: t('tabDrivers'),
        sub: t('tabDriversSub'),
        icon: <Cpu size={15} />,
        run: () => onSelectTab('drivers'),
      },
      {
        id: 'nav-issues',
        label: t('tabIssues'),
        sub: t('tabIssuesSub'),
        icon: <AlertTriangle size={15} />,
        run: () => onSelectTab('issues'),
      },
      {
        id: 'nav-vendors',
        label: t('tabVendors'),
        sub: t('tabVendorsSub'),
        icon: <Layers size={15} />,
        run: () => onSelectTab('vendors'),
      },
      {
        id: 'nav-backups',
        label: t('tabBackups'),
        sub: t('tabBackupsSub'),
        icon: <ShieldCheck size={15} />,
        run: () => onSelectTab('backups'),
      },
      {
        id: 'nav-history',
        label: t('tabHistory'),
        sub: t('tabHistorySub'),
        icon: <Activity size={15} />,
        run: () => onSelectTab('history'),
      },
      {
        id: 'nav-settings',
        label: t('tabSettings'),
        sub: t('tabSettingsSub'),
        icon: <Settings size={15} />,
        run: () => onSelectTab('settings'),
      },
      {
        id: 'nav-about',
        label: t('tabAbout'),
        sub: t('tabAboutSub'),
        icon: <Info size={15} />,
        run: () => onSelectTab('about'),
      },
    ];

    const updateItems: PaletteItem[] = updates
      .filter((u) => !u.isIgnored)
      .map((u) => ({
        id: `upd-${u.id}`,
        label: u.title,
        sub: `${u.provider} · ${u.availableVersion || 'WHQL'}`,
        icon: <ArrowUpCircle size={15} />,
        run: () => onSelectTab('updates'),
      }));

    const driverItems: PaletteItem[] = q
      ? drivers
          .filter((d) =>
            normalizeTurkish(`${d.friendlyName} ${d.manufacturer} ${d.infName} ${d.primaryHardwareId}`).includes(q),
          )
          .slice(0, 12)
          .map((d) => ({
            id: `drv-${d.id}`,
            label: d.friendlyName,
            sub: `${d.driverProvider} · v${d.driverVersion}`,
            icon: <CategoryIcon category={d.category} size={15} />,
            run: () => onInspectDriver(d.id),
          }))
      : [];

    const all = [...actions, ...updateItems];
    const filtered = q
      ? [
          ...all.filter((it) => normalizeTurkish(`${it.label} ${it.sub}`).includes(q)),
          ...driverItems,
        ]
      : all;

    return filtered.slice(0, 18);
  }, [
    query,
    drivers,
    updates,
    lang,
    t,
    onScan,
    onCreateBackup,
    onCreateRestorePoint,
    onExportReport,
    onSelectTab,
    onInspectDriver,
  ]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((i) => Math.min(items.length - 1, i + 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((i) => Math.max(0, i - 1));
      } else if (e.key === 'Enter' && items[selectedIndex]) {
        e.preventDefault();
        items[selectedIndex].run();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, items, selectedIndex, onClose]);

  if (!open) return null;

  return createPortal(
    <div className="modal-backdrop" onClick={onClose}>
      <div className="palette-box" onClick={(e) => e.stopPropagation()}>
        <div className="palette-input-row">
          <Search size={16} color="var(--ink-muted)" />
          <input
            ref={inputRef}
            className="palette-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('searchPlaceholder')}
          />
          <span className="titlebar-kbd" style={{ position: 'static' }}>
            ESC
          </span>
        </div>

        <div className="palette-list">
          {items.length === 0 ? (
            <div style={{ padding: '24px 12px', textAlign: 'center', color: 'var(--ink-muted)' }}>
              {lang === 'en' ? 'No matching command or driver.' : 'Eşleşen komut veya sürücü bulunamadı.'}
            </div>
          ) : (
            items.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                className={`palette-item ${idx === selectedIndex ? 'active' : ''}`}
                onMouseEnter={() => setSelectedIndex(idx)}
                onClick={() => {
                  item.run();
                  onClose();
                }}
              >
                <div className="palette-item-left">
                  <span style={{ color: 'var(--ink-secondary)', display: 'grid', placeItems: 'center' }}>
                    {item.icon}
                  </span>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {item.label}
                    </div>
                    <div className="palette-item-sub">{item.sub}</div>
                  </div>
                </div>
              </button>
            ))
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
