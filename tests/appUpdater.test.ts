import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  buildUpdaterPowerShellScript,
  compareSemver,
  detectInstallMode,
  isTrustedDownloadUrl,
  MICROSOFT_STORE_PFN_PREFIX,
  MICROSOFT_STORE_PRODUCT_ID,
  parseSha256Sums,
  parseStoreCatalogVersion,
  selectReleaseAsset,
  verifyWindowsExecutable,
} from '../electron/services/appUpdater';

describe('electron/services/appUpdater', () => {
  it('configures exact Kapsül Driver Updater Store identity constants', () => {
    expect(MICROSOFT_STORE_PRODUCT_ID).toBe('9PGH3NLV79FZ');
    expect(MICROSOFT_STORE_PFN_PREFIX).toBe('SuleymanIbis.KapslDriverUpdater');
  });

  it('compares semver including prerelease and 4-part store revisions', () => {
    expect(compareSemver('0.0.2', '0.0.1')).toBe(1);
    expect(compareSemver('1.0.0', '1.0.0-beta.1')).toBe(1);
    expect(compareSemver('1.2.3.0', '1.2.3')).toBe(0);
    expect(compareSemver('1.2.3.1', '1.2.3.0')).toBe(1);
  });

  it('parses Microsoft Store DisplayCatalog response for KapslDriverUpdater PFN', () => {
    const payload = {
      Products: [
        {
          LastModifiedDate: '2026-12-11T10:00:00Z',
          DisplaySkuAvailabilities: [
            {
              Sku: {
                Properties: {
                  Packages: [
                    {
                      PackageFullName:
                        'SuleymanIbis.KapslDriverUpdater_0.2.0.0_x64__g56vcdrqkbqn8',
                    },
                  ],
                },
              },
            },
          ],
        },
      ],
    };
    const parsed = parseStoreCatalogVersion(payload);
    expect(parsed?.version).toBe('0.2.0');
    expect(parsed?.packageFullName).toContain('SuleymanIbis.KapslDriverUpdater');
  });

  it('parses SHA256SUMS.txt and validates trusted GitHub URLs only', () => {
    const hash = 'a'.repeat(64);
    const map = parseSha256Sums(`${hash}  Kapsul-Driver-Updater-Setup-0.1.0.exe\n`);
    expect(map.get('kapsul-driver-updater-setup-0.1.0.exe')).toBe(hash);

    expect(
      isTrustedDownloadUrl(
        'https://github.com/suleymanibis/kapsul-driver-updater/releases/download/v0.1.0/Kapsul-Driver-Updater-Setup-0.1.0.exe',
      ),
    ).toBe(true);
    expect(isTrustedDownloadUrl('https://evil.example.com/setup.exe')).toBe(false);
    expect(isTrustedDownloadUrl('http://github.com/suleymanibis/kapsul-driver-updater')).toBe(false);
  });

  it('detects store, portable, and installer modes and selects matching asset', () => {
    expect(detectInstallMode({}, { isWindowsStore: true }).mode).toBe('store');
    expect(
      detectInstallMode(
        { PORTABLE_EXECUTABLE_FILE: 'C:\\Tools\\Kapsul-Driver-Updater-0.0.1-Portable.exe' },
        { isWindowsStore: false },
      ).mode,
    ).toBe('portable');
    expect(detectInstallMode({}, { isWindowsStore: false, execPath: 'C:\\Program Files\\Kapsul\\app.exe' }).mode).toBe(
      'installer',
    );

    const assets = [
      {
        name: 'Kapsul-Driver-Updater-Setup-0.1.0.exe',
        browser_download_url:
          'https://github.com/suleymanibis/kapsul-driver-updater/releases/download/v0.1.0/Kapsul-Driver-Updater-Setup-0.1.0.exe',
        size: 80_000_000,
      },
      {
        name: 'Kapsul-Driver-Updater-0.1.0-Portable.exe',
        browser_download_url:
          'https://github.com/suleymanibis/kapsul-driver-updater/releases/download/v0.1.0/Kapsul-Driver-Updater-0.1.0-Portable.exe',
        size: 80_000_000,
      },
    ];
    expect(selectReleaseAsset(assets, 'installer')?.name).toContain('Setup');
    expect(selectReleaseAsset(assets, 'portable')?.name).toContain('Portable');
    expect(selectReleaseAsset(assets, 'store')).toBeNull();
  });

  it('verifies Windows MZ executable header and SHA-256 digest', async () => {
    const tmpFile = path.join(os.tmpdir(), `kapsul-test-mz-${Date.now()}.exe`);
    const buf = Buffer.alloc(70_000, 0x00);
    buf[0] = 0x4d; // M
    buf[1] = 0x5a; // Z
    const expectedHash = crypto.createHash('sha256').update(buf).digest('hex');

    await fs.writeFile(tmpFile, buf);
    try {
      const ok = await verifyWindowsExecutable(tmpFile, buf.length, 65536, expectedHash);
      expect(ok.ok).toBe(true);
      expect(ok.sha256Verified).toBe(true);

      const badHash = await verifyWindowsExecutable(tmpFile, buf.length, 65536, 'f'.repeat(64));
      expect(badHash.ok).toBe(false);
    } finally {
      await fs.rm(tmpFile, { force: true });
    }
  });

  it('builds valid PowerShell scripts for portable swap and installer launch', () => {
    const portablePs = buildUpdaterPowerShellScript({
      pid: 1234,
      mode: 'portable',
      downloadedPath: 'C:\\Temp\\new.exe',
      portableExePath: 'C:\\Tools\\Kapsul-Driver-Updater.exe',
      scriptPath: 'C:\\Temp\\apply.ps1',
    });
    expect(portablePs).toContain('Move-Item -LiteralPath $stagedPortable -Destination $targetPortable');

    const installerPs = buildUpdaterPowerShellScript({
      pid: 1234,
      mode: 'installer',
      downloadedPath: 'C:\\Temp\\setup.exe',
      installDir: 'C:\\Program Files\\Kapsul Driver Updater',
      scriptPath: 'C:\\Temp\\apply.ps1',
    });
    expect(installerPs).toContain('Start-Process -FilePath $downloaded');
  });
});
