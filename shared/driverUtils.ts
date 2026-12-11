import type { DriverCategory, InstalledDriver, VendorKey } from './types';

export function normalizeTurkish(input: string): string {
  return input
    .replace(/İ/g, 'i')
    .replace(/I/g, 'i')
    .replace(/ı/g, 'i')
    .replace(/Ş/g, 's')
    .replace(/ş/g, 's')
    .replace(/Ğ/g, 'g')
    .replace(/ğ/g, 'g')
    .replace(/Ü/g, 'u')
    .replace(/ü/g, 'u')
    .replace(/Ö/g, 'o')
    .replace(/ö/g, 'o')
    .replace(/Ç/g, 'c')
    .replace(/ç/g, 'c')
    .toLowerCase();
}

export function classifyDriverCategory(deviceClass: string, deviceName: string): DriverCategory {
  const cls = (deviceClass || '').toLowerCase();
  const name = (deviceName || '').toLowerCase();

  if (cls === 'display' || /\b(nvidia|geforce|rtx|gtx|radeon|rx \d|arc a\d|uhd graphics|iris xe)\b/.test(name)) {
    return 'gpu';
  }
  if (cls === 'bluetooth' || /\bbluetooth\b/.test(name)) {
    return 'bluetooth';
  }
  if (
    cls === 'net' ||
    cls === 'netclient' ||
    /\b(wi-fi|wifi|wireless|ethernet|gigabit|lan controller|network adapter|realtek pcie gbe|killer e\d|ax2\d\d|be2\d\d)\b/.test(
      name,
    )
  ) {
    return 'network';
  }
  if (
    cls === 'media' ||
    cls === 'audioendpoint' ||
    /\b(audio|sound|high definition audio|realtek.*audio|nahimic|dolby|speaker|microphone|headset)\b/.test(name)
  ) {
    return 'audio';
  }
  if (
    cls === 'hdc' ||
    cls === 'scsiadapter' ||
    cls === 'diskdrive' ||
    cls === 'nvme' ||
    /\b(nvme|sata|ahci|raid|storage controller|ssd|disk drive|irst|vmd)\b/.test(name)
  ) {
    return 'storage';
  }
  if (
    cls === 'usb' ||
    cls === 'usbdevice' ||
    /\b(usb|xhci|ehci|thunderbolt|type-c|hub)\b/.test(name)
  ) {
    return 'usb';
  }
  if (cls === 'monitor' || /\b(monitor|display panel)\b/.test(name)) {
    return 'display';
  }
  if (
    cls === 'hidclass' ||
    cls === 'keyboard' ||
    cls === 'mouse' ||
    /\b(keyboard|mouse|touchpad|trackpad|gamepad|hid-compliant)\b/.test(name)
  ) {
    return 'input';
  }
  if (
    cls === 'firmware' ||
    /\b(firmware|uefi|bios|tpm|trusted platform|system firmware|capsule)\b/.test(name)
  ) {
    return 'firmware';
  }
  if (
    cls === 'system' ||
    cls === 'processor' ||
    /\b(chipset|pci express|smbus|lpc|acpi|management engine|mei|psp|gpio|i2c|spi|serial io|host bridge|root complex|amd ryzen|intel\(r\) core)\b/.test(
      name,
    )
  ) {
    return 'chipset';
  }
  return 'other';
}

export function extractPciVendorId(hardwareIds: string[]): string | null {
  for (const id of hardwareIds) {
    const pciMatch = /VEN_([0-9A-Fa-f]{4})/i.exec(id);
    if (pciMatch) return pciMatch[1].toUpperCase();
    const usbMatch = /VID_([0-9A-Fa-f]{4})/i.exec(id);
    if (usbMatch) return usbMatch[1].toUpperCase();
  }
  return null;
}

export function detectVendorKey(
  manufacturer: string,
  provider: string,
  deviceName: string,
  pciVendorId: string | null,
): VendorKey | null {
  if (pciVendorId === '10DE') return 'nvidia';
  if (pciVendorId === '1002' || pciVendorId === '1022') return 'amd';
  if (pciVendorId === '8086' || pciVendorId === '8087') return 'intel';
  if (pciVendorId === '10EC' || pciVendorId === '0BDA') return 'realtek';
  if (pciVendorId === '17CB' || pciVendorId === '168C' || pciVendorId === '5143') return 'qualcomm';
  if (pciVendorId === '14C3' || pciVendorId === '0E8D') return 'mediatek';

  const combined = `${manufacturer} ${provider} ${deviceName}`.toLowerCase();
  if (/\bnvidia\b/.test(combined)) return 'nvidia';
  if (/\b(amd|advanced micro devices|radeon|ryzen)\b/.test(combined)) return 'amd';
  if (/\bintel\b/.test(combined)) return 'intel';
  if (/\brealtek\b/.test(combined)) return 'realtek';
  if (/\b(qualcomm|atheros)\b/.test(combined)) return 'qualcomm';
  if (/\bmediatek\b/.test(combined)) return 'mediatek';
  return null;
}

export function isSystemCriticalDriver(category: DriverCategory, deviceClass: string, deviceName: string): boolean {
  if (category === 'storage' || category === 'firmware' || category === 'chipset') {
    return true;
  }
  const lower = `${deviceClass} ${deviceName}`.toLowerCase();
  return /\b(nvme|ahci|raid|acpi|bios|uefi|tpm|bitlocker|pci express root|boot)\b/.test(lower);
}

export function parseDriverDateToIso(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // WMI CimDateTime format: 20250115000000.******+***
  const wmiMatch = /^(\d{4})(\d{2})(\d{2})/.exec(trimmed);
  if (wmiMatch) {
    const [, y, m, d] = wmiMatch;
    const year = Number(y);
    if (year >= 1995 && year <= 2100) {
      return `${y}-${m}-${d}`;
    }
  }

  // ISO or slash dates
  const isoMatch = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(trimmed);
  if (isoMatch) {
    return `${isoMatch[1]}-${isoMatch[2].padStart(2, '0')}-${isoMatch[3].padStart(2, '0')}`;
  }

  const slashMatch = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(trimmed);
  if (slashMatch) {
    return `${slashMatch[3]}-${slashMatch[1].padStart(2, '0')}-${slashMatch[2].padStart(2, '0')}`;
  }

  // /Date(1736899200000)/ JSON date from PowerShell ConvertTo-Json
  const msMatch = /\/Date\((-?\d+)\)\//.exec(trimmed);
  if (msMatch) {
    const dt = new Date(Number(msMatch[1]));
    if (!Number.isNaN(dt.getTime()) && dt.getUTCFullYear() >= 1995) {
      return dt.toISOString().slice(0, 10);
    }
  }

  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime()) && parsed.getUTCFullYear() >= 1995) {
    return parsed.toISOString().slice(0, 10);
  }
  return null;
}

export function computeAgeDays(isoDate: string | null, now = new Date()): number | null {
  if (!isoDate) return null;
  const ts = Date.parse(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(ts)) return null;
  const diff = now.getTime() - ts;
  if (diff < 0) return 0;
  return Math.floor(diff / (1000 * 60 * 60 * 24));
}

export function compareVersions(a: string | null | undefined, b: string | null | undefined): number {
  const partsA = String(a || '')
    .split(/[^0-9]+/)
    .filter(Boolean)
    .map(Number);
  const partsB = String(b || '')
    .split(/[^0-9]+/)
    .filter(Boolean)
    .map(Number);
  const len = Math.max(partsA.length, partsB.length);
  for (let i = 0; i < len; i++) {
    const numA = partsA[i] ?? 0;
    const numB = partsB[i] ?? 0;
    if (numA !== numB) return numA > numB ? 1 : -1;
  }
  return 0;
}

/**
 * NVIDIA Windows DCH driver versions look like 32.0.15.6636 where the last 5 digits
 * map to the public GeForce version 566.36.
 */
export function formatNvidiaPublicVersion(windowsDriverVersion: string): string | null {
  const parts = windowsDriverVersion.trim().split('.');
  if (parts.length !== 4) return null;
  const third = parts[2];
  const fourth = parts[3].padStart(4, '0');
  const combined = `${third.slice(-1)}${fourth}`;
  if (!/^\d{5}$/.test(combined)) return null;
  return `${combined.slice(0, 3)}.${combined.slice(3)}`;
}

export function buildCatalogSearchUrl(hardwareId: string, fallbackName: string): string {
  const query = hardwareId || fallbackName;
  return `https://www.catalog.update.microsoft.com/Search.aspx?q=${encodeURIComponent(query)}`;
}

export function getOfficialVendorPortalUrl(vendor: VendorKey, deviceName: string): string {
  switch (vendor) {
    case 'nvidia':
      return 'https://www.nvidia.com/en-us/drivers/';
    case 'amd':
      return 'https://www.amd.com/en/support/download/drivers.html';
    case 'intel':
      return 'https://www.intel.com/content/www/us/en/download-center/home.html';
    case 'realtek':
      return 'https://www.realtek.com/Download/Index?cate_id=193';
    case 'qualcomm':
      return 'https://www.qualcomm.com/support';
    case 'mediatek':
      return 'https://www.mediatek.com/products/connectivity-and-networking';
    default:
      return buildCatalogSearchUrl('', deviceName);
  }
}

export function matchHardwareId(updateHardwareIds: string[], driver: InstalledDriver): boolean {
  if (!updateHardwareIds.length || !driver.hardwareIds.length) return false;
  const driverSet = new Set(driver.hardwareIds.map((h) => h.toUpperCase()));
  for (const hwid of updateHardwareIds) {
    const upper = hwid.toUpperCase();
    if (driverSet.has(upper)) return true;
    // Match PCI\VEN_XXXX&DEV_YYYY prefix
    const venDev = /(PCI\\VEN_[0-9A-F]{4}&DEV_[0-9A-F]{4}|USB\\VID_[0-9A-F]{4}&PID_[0-9A-F]{4})/i.exec(upper);
    if (venDev) {
      const prefix = venDev[1].toUpperCase();
      for (const localId of driverSet) {
        if (localId.startsWith(prefix)) return true;
      }
    }
  }
  return false;
}

export function describeProblemCode(code: number, lang: 'tr' | 'en'): string | null {
  if (!code || code === 0) return null;
  const map: Record<number, { tr: string; en: string }> = {
    1: { tr: 'Aygıt düzgün yapılandırılmamış', en: 'Device is not configured correctly' },
    10: { tr: 'Aygıt başlatılamadı (Kod 10)', en: 'Device cannot start (Code 10)' },
    12: { tr: 'Yeterli sistem kaynağı bulunamadı (Kod 12)', en: 'Not enough free resources (Code 12)' },
    14: { tr: 'Değişiklikler için yeniden başlatma gerekli (Kod 14)', en: 'Restart required (Code 14)' },
    18: { tr: 'Sürücünün yeniden yüklenmesi gerekiyor (Kod 18)', en: 'Reinstall drivers for this device (Code 18)' },
    22: { tr: 'Aygıt devre dışı bırakılmış (Kod 22)', en: 'Device is disabled (Code 22)' },
    28: { tr: 'Sürücü yüklü değil (Kod 28)', en: 'Drivers are not installed (Code 28)' },
    31: { tr: 'Gerekli sürücüler yüklenemedi (Kod 31)', en: 'Windows cannot load drivers (Code 31)' },
    39: { tr: 'Sürücü bozuk veya eksik (Kod 39)', en: 'Driver may be corrupted or missing (Code 39)' },
    43: { tr: 'Aygıt sorun bildirdi ve durduruldu (Kod 43)', en: 'Device reported problems and was stopped (Code 43)' },
    52: { tr: 'Sürücü dijital imzası doğrulanamadı (Kod 52)', en: 'Driver digital signature cannot be verified (Code 52)' },
  };
  const found = map[code];
  if (found) return found[lang];
  return lang === 'en' ? `Device error (Code ${code})` : `Aygıt hatası (Kod ${code})`;
}
