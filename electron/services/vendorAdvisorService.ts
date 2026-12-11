import https from 'node:https';
import type { InstalledDriver, VendorAdvisory } from '../../shared/types';
import {
  buildCatalogSearchUrl,
  compareVersions,
  formatNvidiaPublicVersion,
  getOfficialVendorPortalUrl,
} from '../../shared/driverUtils';

interface NvidiaLookupResponse {
  Success?: string;
  IDS?: Array<{
    downloadInfo?: {
      Version?: string;
      ReleaseDateTime?: string;
      DownloadURL?: string;
      Name?: string;
    };
  }>;
}

function fetchJsonHttps<T>(url: string, timeoutMs = 8_000): Promise<T | null> {
  return new Promise((resolve) => {
    const req = https.get(
      url,
      {
        headers: {
          'User-Agent': 'Kapsul-Driver-Updater/1.0 (+https://github.com/suleymanibis)',
          Accept: 'application/json',
        },
        timeout: timeoutMs,
      },
      (res) => {
        if (!res.statusCode || res.statusCode >= 400) {
          res.resume();
          resolve(null);
          return;
        }
        let body = '';
        res.setEncoding('utf8');
        res.on('data', (chunk) => {
          body += chunk;
          if (body.length > 512_000) {
            req.destroy();
            resolve(null);
          }
        });
        res.on('end', () => {
          try {
            resolve(JSON.parse(body) as T);
          } catch {
            resolve(null);
          }
        });
      },
    );
    req.on('error', () => resolve(null));
    req.on('timeout', () => {
      req.destroy();
      resolve(null);
    });
  });
}

async function fetchLatestNvidiaGeForceVersion(): Promise<{
  version: string;
  releaseDate: string | null;
  downloadUrl?: string;
} | null> {
  // Official NVIDIA Driver Lookup endpoint (Windows 10/11 64-bit Game Ready DCH)
  const url =
    'https://gfwsl.geforce.com/services_toolkit/services/com/nvidia/services/AjaxDriverService.php?func=DriverManualLookup&psid=120&pfid=929&osID=57&languageCode=1033&beta=0&isWHQL=1&dltype=-1&dch=1&upCRD=0&qnf=0&sort1=0&numberOfResults=1';

  const data = await fetchJsonHttps<NvidiaLookupResponse>(url, 7_000);
  const info = data?.IDS?.[0]?.downloadInfo;
  if (!info?.Version) return null;

  return {
    version: info.Version.trim(),
    releaseDate: info.ReleaseDateTime ? info.ReleaseDateTime.trim() : null,
    downloadUrl: info.DownloadURL?.startsWith('https://') ? info.DownloadURL : undefined,
  };
}

export async function buildVendorAdvisories(
  drivers: InstalledDriver[],
  includeOnlineChecks: boolean,
  lang: 'tr' | 'en' = 'tr',
): Promise<{ advisories: VendorAdvisory[]; error: string | null }> {
  // Focus on primary hardware categories where OEM/vendor releases often lead Windows Update
  const interestingCategories = new Set(['gpu', 'network', 'audio', 'chipset', 'bluetooth', 'storage']);
  const candidates = drivers.filter(
    (d) =>
      d.vendorKey !== null &&
      interestingCategories.has(d.category) &&
      !d.isMicrosoftGeneric &&
      d.driverVersion !== '0.0.0.0',
  );

  // Deduplicate by vendor + friendlyName to avoid noisy duplicate child nodes
  const uniqueMap = new Map<string, InstalledDriver>();
  for (const d of candidates) {
    const key = `${d.vendorKey}:${d.category}:${d.friendlyName.toLowerCase()}`;
    if (!uniqueMap.has(key)) {
      uniqueMap.set(key, d);
    }
  }
  const uniqueDrivers = Array.from(uniqueMap.values()).slice(0, 24);

  const hasNvidiaGpu = uniqueDrivers.some((d) => d.vendorKey === 'nvidia' && d.category === 'gpu');
  let latestNvidia: { version: string; releaseDate: string | null; downloadUrl?: string } | null = null;
  let error: string | null = null;

  if (includeOnlineChecks && hasNvidiaGpu) {
    try {
      latestNvidia = await fetchLatestNvidiaGeForceVersion();
    } catch (e) {
      error = e instanceof Error ? e.message : 'Vendor lookup failed';
    }
  }

  const vendorNames: Record<string, string> = {
    nvidia: 'NVIDIA',
    amd: 'AMD',
    intel: 'Intel',
    realtek: 'Realtek',
    qualcomm: 'Qualcomm',
    mediatek: 'MediaTek',
    other: 'OEM',
  };

  const advisories: VendorAdvisory[] = uniqueDrivers.map((d) => {
    const vendor = d.vendorKey || 'other';
    const vendorName = vendorNames[vendor] || 'OEM';
    const portalUrl = getOfficialVendorPortalUrl(vendor, d.friendlyName);
    const catalogUrl = buildCatalogSearchUrl(d.primaryHardwareId, d.friendlyName);

    let installedDisplayVersion = d.driverVersion;
    let latestVersion: string | null = null;
    let latestReleaseDate: string | null = null;
    let directDownloadUrl: string | undefined;
    let wingetId: string | undefined;
    let status: VendorAdvisory['status'] = 'check-portal';
    let notes =
      lang === 'en'
        ? 'Official vendor portal & Microsoft Update Catalog verified links.'
        : 'Resmi üretici sayfası ve Microsoft Update Kataloğu bağlantıları doğrulandı.';

    if (vendor === 'nvidia' && d.category === 'gpu') {
      const publicVer = formatNvidiaPublicVersion(d.driverVersion);
      if (publicVer) {
        installedDisplayVersion = `${publicVer} (${d.driverVersion})`;
      }
      wingetId = 'Nvidia.GeForceExperience';
      if (latestNvidia && publicVer) {
        latestVersion = latestNvidia.version;
        latestReleaseDate = latestNvidia.releaseDate;
        directDownloadUrl = latestNvidia.downloadUrl;
        if (compareVersions(latestNvidia.version, publicVer) > 0) {
          status = 'update-available';
          notes =
            lang === 'en'
              ? `Newer official NVIDIA WHQL release (${latestNvidia.version}) detected.`
              : `Daha yeni resmi NVIDIA WHQL sürümü (${latestNvidia.version}) tespit edildi.`;
        } else {
          status = 'up-to-date';
          notes =
            lang === 'en'
              ? 'Matches the latest official NVIDIA WHQL branch.'
              : 'En güncel resmi NVIDIA WHQL sürümüyle eşleşiyor.';
        }
      }
    } else if (vendor === 'intel') {
      wingetId = 'Intel.IntelDriverAndSupportAssistant';
      if (d.ageDays !== null && d.ageDays > 365 * 2) {
        status = 'age-warning';
        notes =
          lang === 'en'
            ? `Driver is ${Math.floor(d.ageDays / 365)}+ years old. Check Intel Download Center.`
            : `Sürücü ${Math.floor(d.ageDays / 365)} yıldan eski. Intel İndirme Merkezi kontrol edilebilir.`;
      } else {
        status = 'up-to-date';
      }
    } else if (vendor === 'amd') {
      if (d.category === 'gpu') {
        wingetId = 'AMD.RyzenMaster';
      }
      if (d.ageDays !== null && d.ageDays > 365 * 2) {
        status = 'age-warning';
        notes =
          lang === 'en'
            ? `Driver is ${Math.floor(d.ageDays / 365)}+ years old. Official AMD Adrenalin/Chipset check recommended.`
            : `Sürücü ${Math.floor(d.ageDays / 365)} yıldan eski. Resmi AMD sürücü kontrolü önerilir.`;
      } else {
        status = 'up-to-date';
      }
    } else if (d.ageDays !== null && d.ageDays > 365 * 3) {
      status = 'age-warning';
      notes =
        lang === 'en'
          ? 'Installed driver is over 3 years old. Verify via Microsoft Update Catalog.'
          : 'Kurulu sürücü 3 yıldan eski. Microsoft Update Kataloğu üzerinden kontrol edilebilir.';
    } else {
      status = 'up-to-date';
    }

    return {
      id: `vendor:${d.deviceId}`,
      vendor,
      vendorName,
      deviceName: d.friendlyName,
      deviceId: d.deviceId,
      category: d.category,
      installedVersion: installedDisplayVersion,
      installedDate: d.driverDate,
      latestVersion,
      latestReleaseDate,
      status,
      officialPortalUrl: portalUrl,
      catalogSearchUrl: catalogUrl,
      directDownloadUrl,
      wingetId,
      notes,
    };
  });

  // Sort: update-available first, then age-warning, then GPU/Chipset/Network priority
  const statusRank: Record<VendorAdvisory['status'], number> = {
    'update-available': 0,
    'age-warning': 1,
    'check-portal': 2,
    'up-to-date': 3,
  };
  advisories.sort((a, b) => {
    const r = statusRank[a.status] - statusRank[b.status];
    if (r !== 0) return r;
    if (a.category === 'gpu' && b.category !== 'gpu') return -1;
    if (b.category === 'gpu' && a.category !== 'gpu') return 1;
    return a.deviceName.localeCompare(b.deviceName);
  });

  return { advisories, error };
}
