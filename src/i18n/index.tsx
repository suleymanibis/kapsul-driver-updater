import { createContext, useContext, type ReactNode } from 'react';
import type { AppLang, DriverCategory } from '@shared/types';

const translations = {
  tr: {
    appBrand: 'KAPSÜL',
    appSubBrand: 'DRIVER',
    mainMenu: 'Ana Menü',
    searchPlaceholder: 'Sürücü, donanım, güncelleme veya komut ara...',
    tabUpdates: 'Güncellemeler',
    tabUpdatesSub: 'Resmi Windows Update & WHQL',
    tabDrivers: 'Tüm Sürücüler',
    tabDriversSub: 'Donanım envanteri & inceleme',
    tabIssues: 'Sorunlu Aygıtlar',
    tabIssuesSub: 'Eksik, hatalı veya imzasız',
    tabVendors: 'Üretici Merkezi',
    tabVendorsSub: 'NVIDIA, AMD, Intel & OEM',
    tabBackups: 'Yedek & Kurtarma',
    tabBackupsSub: 'pnputil yedek & geri yükleme',
    tabHistory: 'Donanım & Geçmiş',
    tabHistorySub: 'Sistem özeti & işlem günlüğü',
    tabSettings: 'Ayarlar',
    tabSettingsSub: 'Tema, dil & güvenlik otomasyonu',
    tabAbout: 'Hakkında',
    tabAboutSub: 'Sürüm, gizlilik & sistem araçları',
    deckTitle: 'Sürücü Komuta Merkezi',
    deckSub: 'Bir araç seç, sürücüleri tara veya Ctrl+K ile komut paletini aç.',
    scanNow: 'Sürücüleri Tara',
    scanning: 'Taranıyor...',
    rescan: 'Yeniden Tara',
    healthy: 'Güncel',
    updatesAvailable: 'Güncelleme Var',
    issuesFound: 'Sorun Tespit Edildi',
    adminOn: 'Yönetici',
    adminOff: 'Standart',
    ramLabel: 'Bellek',
    diskLabel: 'Disk',
    driversLabel: 'Sürücü',
    backupLabel: 'Yedek',
    lightLabel: 'Açık',
    darkLabel: 'Koyu',
    switchToLight: 'Açık temaya geç',
    switchToDark: 'Koyu temaya geç',
    winMinimize: 'Küçült',
    winMaximize: 'Büyüt',
    winRestore: 'Geri Yükle',
    winClose: 'Kapat',
    cancel: 'İptal',
    confirm: 'Onayla',
    close: 'Kapat',
    installSelected: 'Seçilenleri Kur',
    installAll: 'Tümünü Güncelle',
    selectAll: 'Tümünü Seç',
    clearSelection: 'Seçimi Temizle',
    createBackup: 'Yedek Oluştur',
    createRestorePoint: 'Geri Yükleme Noktası',
    restore: 'Geri Yükle',
    delete: 'Sil',
    openFolder: 'Klasörü Aç',
    exportReport: 'Raporu Dışa Aktar',
    restartAdmin: 'Yönetici Olarak Başlat',
    criticalTag: 'Kritik',
    signedTag: 'İmzalı',
    unsignedTag: 'İmzasız',
    rebootTag: 'Yeniden Başlatma',
    ignoredTag: 'Gizlendi',
    ignore: 'Gizle',
    unignore: 'Göster',
    officialPortal: 'Resmi Sayfa',
    catalogSearch: 'MS Katalog',
    directDownload: 'Resmi İndir',
    catAll: 'Tümü',
    catGpu: 'Ekran Kartı',
    catNetwork: 'Ağ & Wi-Fi',
    catAudio: 'Ses',
    catChipset: 'Yonga Seti',
    catStorage: 'Depolama',
    catBluetooth: 'Bluetooth',
    catUsb: 'USB',
    catDisplay: 'Monitör',
    catInput: 'Giriş',
    catFirmware: 'Firmware',
    catOther: 'Diğer',
  },
  en: {
    appBrand: 'KAPSÜL',
    appSubBrand: 'DRIVER',
    mainMenu: 'Main Menu',
    searchPlaceholder: 'Search drivers, hardware, updates or commands...',
    tabUpdates: 'Updates',
    tabUpdatesSub: 'Official Windows Update & WHQL',
    tabDrivers: 'All Drivers',
    tabDriversSub: 'Hardware inventory & inspector',
    tabIssues: 'Device Issues',
    tabIssuesSub: 'Missing, broken or unsigned',
    tabVendors: 'Vendor Hub',
    tabVendorsSub: 'NVIDIA, AMD, Intel & OEM',
    tabBackups: 'Backup & Restore',
    tabBackupsSub: 'pnputil snapshots & restore points',
    tabHistory: 'Hardware & Log',
    tabHistorySub: 'System specs & activity timeline',
    tabSettings: 'Settings',
    tabSettingsSub: 'Theme, language & safety automation',
    tabAbout: 'About',
    tabAboutSub: 'Version, privacy & Windows tools',
    deckTitle: 'Driver Command Deck',
    deckSub: 'Pick a workspace tile, scan drivers, or press Ctrl+K to jump anywhere.',
    scanNow: 'Scan Drivers',
    scanning: 'Scanning...',
    rescan: 'Rescan',
    healthy: 'Up to Date',
    updatesAvailable: 'Updates Found',
    issuesFound: 'Issues Detected',
    adminOn: 'Admin',
    adminOff: 'Standard',
    ramLabel: 'RAM',
    diskLabel: 'Disk',
    driversLabel: 'Drivers',
    backupLabel: 'Backups',
    lightLabel: 'Light',
    darkLabel: 'Dark',
    switchToLight: 'Switch to light theme',
    switchToDark: 'Switch to dark theme',
    winMinimize: 'Minimize',
    winMaximize: 'Maximize',
    winRestore: 'Restore',
    winClose: 'Close',
    cancel: 'Cancel',
    confirm: 'Confirm',
    close: 'Close',
    installSelected: 'Install Selected',
    installAll: 'Update All',
    selectAll: 'Select All',
    clearSelection: 'Clear Selection',
    createBackup: 'Create Backup',
    createRestorePoint: 'Restore Point',
    restore: 'Restore',
    delete: 'Delete',
    openFolder: 'Open Folder',
    exportReport: 'Export Report',
    restartAdmin: 'Restart as Admin',
    criticalTag: 'Critical',
    signedTag: 'Signed',
    unsignedTag: 'Unsigned',
    rebootTag: 'Reboot Required',
    ignoredTag: 'Ignored',
    ignore: 'Ignore',
    unignore: 'Restore',
    officialPortal: 'Official Portal',
    catalogSearch: 'MS Catalog',
    directDownload: 'Official Download',
    catAll: 'All',
    catGpu: 'Graphics',
    catNetwork: 'Network & Wi-Fi',
    catAudio: 'Audio',
    catChipset: 'Chipset',
    catStorage: 'Storage',
    catBluetooth: 'Bluetooth',
    catUsb: 'USB',
    catDisplay: 'Monitor',
    catInput: 'Input',
    catFirmware: 'Firmware',
    catOther: 'Other',
  },
} as const;

export type TranslationKey = keyof typeof translations.tr;

interface I18nContextValue {
  lang: AppLang;
  setLang: (lang: AppLang) => void;
  t: (key: TranslationKey) => string;
  catLabel: (cat: DriverCategory | 'all') => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({
  lang,
  setLang,
  children,
}: {
  lang: AppLang;
  setLang: (lang: AppLang) => void;
  children: ReactNode;
}) {
  const dict = translations[lang];
  const t = (key: TranslationKey) => dict[key];
  const catLabel = (cat: DriverCategory | 'all') => {
    const map: Record<DriverCategory | 'all', TranslationKey> = {
      all: 'catAll',
      gpu: 'catGpu',
      network: 'catNetwork',
      audio: 'catAudio',
      chipset: 'catChipset',
      storage: 'catStorage',
      bluetooth: 'catBluetooth',
      usb: 'catUsb',
      display: 'catDisplay',
      input: 'catInput',
      firmware: 'catFirmware',
      other: 'catOther',
    };
    return dict[map[cat]];
  };

  return (
    <I18nContext.Provider value={{ lang, setLang, t, catLabel }}>{children}</I18nContext.Provider>
  );
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used inside I18nProvider');
  return ctx;
}
