import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpCircle,
  CheckCircle2,
  Copy,
  Minus,
  Moon,
  RefreshCw,
  Search,
  Shield,
  ShieldCheck,
  Square,
  Sun,
  X,
} from 'lucide-react';
import type { ActiveTab, AppTheme, UpdateState } from '@shared/types';
import { useI18n } from '../i18n';

interface TitleBarProps {
  activeTab: ActiveTab;
  onGoHome: () => void;
  onOpenPalette: () => void;
  resolvedTheme: AppTheme;
  onToggleTheme: (next: AppTheme) => void;
  isAdmin: boolean | null;
  onRestartAdmin: () => void;
  updateState?: UpdateState | null;
  onOpenUpdateModal?: () => void;
}

export function TitleBar({
  activeTab,
  onGoHome,
  onOpenPalette,
  resolvedTheme,
  onToggleTheme,
  isAdmin,
  onRestartAdmin,
  updateState,
  onOpenUpdateModal,
}: TitleBarProps) {
  const { lang, setLang, t } = useI18n();
  const [isMaximized, setIsMaximized] = useState(false);

  const tabTitles: Record<ActiveTab, string> = {
    home: t('mainMenu'),
    updates: t('tabUpdates'),
    drivers: t('tabDrivers'),
    issues: t('tabIssues'),
    vendors: t('tabVendors'),
    backups: t('tabBackups'),
    history: t('tabHistory'),
    settings: t('tabSettings'),
    about: t('tabAbout'),
  };

  useEffect(() => {
    window.kapsulDriver?.window.isMaximized().then(setIsMaximized).catch(() => {});
    const unsub = window.kapsulDriver?.window.onMaximizedChange(setIsMaximized);

    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        onOpenPalette();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      unsub?.();
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onOpenPalette]);

  return (
    <header className="titlebar">
      <div className="titlebar-left">
        <button type="button" className="brand-btn" onClick={onGoHome} title={t('mainMenu')}>
          <div className="brand-mark" aria-hidden="true">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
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
          <span className="brand-title">{t('appBrand')}</span>
          <span className="brand-sub-tag">{t('appSubBrand')}</span>
        </button>

        {activeTab !== 'home' ? (
          <>
            <button type="button" className="titlebar-home-pill" onClick={onGoHome}>
              <ArrowLeft size={13} />
              <span>{t('mainMenu')}</span>
            </button>
            <span className="brand-sep">/</span>
            <span className="brand-section">{tabTitles[activeTab]}</span>
          </>
        ) : (
          <>
            <span className="brand-sep">/</span>
            <span className="brand-section">{tabTitles.home}</span>
          </>
        )}
      </div>

      <button type="button" className="titlebar-search" onClick={onOpenPalette}>
        <Search size={14} className="titlebar-search-icon" />
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {t('searchPlaceholder')}
        </span>
        <span className="titlebar-kbd">Ctrl K</span>
      </button>

      <div className="titlebar-right">
        {updateState?.release &&
          (updateState.status === 'downloading' ||
            updateState.status === 'downloaded' ||
            updateState.status === 'installing' ||
            (updateState.status === 'available' &&
              updateState.skippedVersion !== updateState.release.version)) && (
            <button
              type="button"
              className={`update-title-pill ${updateState.status === 'downloaded' ? 'ready' : ''}`}
              onClick={onOpenUpdateModal}
            >
              {updateState.status === 'downloaded' ? (
                <CheckCircle2 size={13} />
              ) : updateState.status === 'downloading' || updateState.status === 'installing' ? (
                <RefreshCw size={12} className="spin" />
              ) : (
                <ArrowUpCircle size={13} />
              )}
              <span>
                {updateState.status === 'downloading'
                  ? `${updateState.percent}%`
                  : `v${updateState.release.version}`}
              </span>
            </button>
          )}

        {isAdmin !== null && (
          <button
            type="button"
            className={`admin-pill ${isAdmin ? 'elevated' : ''}`}
            onClick={() => {
              if (!isAdmin) onRestartAdmin();
            }}
            title={isAdmin ? t('adminOn') : t('restartAdmin')}
          >
            {isAdmin ? <ShieldCheck size={13} /> : <Shield size={13} />}
            <span>{isAdmin ? t('adminOn') : t('adminOff')}</span>
          </button>
        )}

        <button
          type="button"
          className="theme-toggle-btn"
          title={resolvedTheme === 'dark' ? t('switchToLight') : t('switchToDark')}
          onClick={() => onToggleTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}
        >
          {resolvedTheme === 'dark' ? <Sun size={13} /> : <Moon size={13} />}
          <span>{resolvedTheme === 'dark' ? t('lightLabel') : t('darkLabel')}</span>
        </button>

        <div className="lang-pill">
          <button
            type="button"
            className={lang === 'tr' ? 'active' : ''}
            onClick={() => setLang('tr')}
          >
            TR
          </button>
          <button
            type="button"
            className={lang === 'en' ? 'active' : ''}
            onClick={() => setLang('en')}
          >
            EN
          </button>
        </div>

        <div className="titlebar-controls">
          <button
            type="button"
            className="win-btn"
            title={t('winMinimize')}
            onClick={() => window.kapsulDriver?.window.minimize()}
          >
            <Minus size={14} />
          </button>
          <button
            type="button"
            className="win-btn"
            title={isMaximized ? t('winRestore') : t('winMaximize')}
            onClick={() => window.kapsulDriver?.window.maximize().then(setIsMaximized)}
          >
            {isMaximized ? <Copy size={12} /> : <Square size={12} />}
          </button>
          <button
            type="button"
            className="win-btn close"
            title={t('winClose')}
            onClick={() => window.kapsulDriver?.window.close()}
          >
            <X size={15} />
          </button>
        </div>
      </div>
    </header>
  );
}
