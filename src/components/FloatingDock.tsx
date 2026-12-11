import type { ReactNode } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowUpCircle,
  Cpu,
  Grid2x2,
  Info,
  Layers,
  Settings,
  ShieldCheck,
} from 'lucide-react';
import type { ActiveTab } from '@shared/types';
import { useI18n } from '../i18n';

interface FloatingDockProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
}

export function FloatingDock({ activeTab, onSelectTab }: FloatingDockProps) {
  const { lang, t } = useI18n();
  if (activeTab === 'home') return null;

  const items: Array<{ id: Exclude<ActiveTab, 'home'>; label: string; icon: ReactNode }> = [
    { id: 'updates', label: t('tabUpdates'), icon: <ArrowUpCircle size={15} /> },
    { id: 'drivers', label: t('tabDrivers'), icon: <Cpu size={15} /> },
    { id: 'issues', label: t('tabIssues'), icon: <AlertTriangle size={15} /> },
    { id: 'vendors', label: t('tabVendors'), icon: <Layers size={15} /> },
    { id: 'backups', label: t('tabBackups'), icon: <ShieldCheck size={15} /> },
    { id: 'history', label: t('tabHistory'), icon: <Activity size={15} /> },
    { id: 'settings', label: t('tabSettings'), icon: <Settings size={15} /> },
    { id: 'about', label: t('tabAbout'), icon: <Info size={15} /> },
  ];

  return (
    <div className="floating-dock-wrap">
      <nav
        className="floating-dock"
        aria-label={lang === 'en' ? 'Quick Navigation' : 'Hızlı Gezinme'}
      >
        <button
          type="button"
          className="dock-btn"
          title={t('mainMenu')}
          onClick={() => onSelectTab('home')}
        >
          <Grid2x2 size={15} />
          <span className="dock-label">{t('mainMenu')}</span>
        </button>

        <span className="dock-divider" aria-hidden="true" />

        {items.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`dock-btn ${activeTab === item.id ? 'active' : ''}`}
            title={item.label}
            onClick={() => onSelectTab(item.id)}
          >
            {item.icon}
            <span className="dock-label">{item.label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
