import { describe, expect, it } from 'vitest';
import {
  buildCatalogSearchUrl,
  classifyDriverCategory,
  compareVersions,
  computeAgeDays,
  describeProblemCode,
  detectVendorKey,
  extractPciVendorId,
  formatNvidiaPublicVersion,
  isSystemCriticalDriver,
  matchHardwareId,
  normalizeTurkish,
  parseDriverDateToIso,
} from '../shared/driverUtils';
import { parsePnputilEnumOutput } from '../electron/services/driverBackupService';
import type { InstalledDriver } from '../shared/types';

describe('shared/driverUtils', () => {
  it('classifies hardware drivers into accurate categories', () => {
    expect(classifyDriverCategory('Display', 'NVIDIA GeForce RTX 4070')).toBe('gpu');
    expect(classifyDriverCategory('Net', 'Intel(R) Wi-Fi 6E AX211 160MHz')).toBe('network');
    expect(classifyDriverCategory('MEDIA', 'Realtek High Definition Audio')).toBe('audio');
    expect(classifyDriverCategory('SCSIAdapter', 'Standard NVM Express Controller')).toBe('storage');
    expect(classifyDriverCategory('Bluetooth', 'Intel(R) Wireless Bluetooth(R)')).toBe('bluetooth');
    expect(classifyDriverCategory('Firmware', 'System Firmware')).toBe('firmware');
    expect(classifyDriverCategory('System', 'AMD PCI Express Root Complex')).toBe('chipset');
  });

  it('extracts PCI and USB vendor IDs and detects vendors', () => {
    expect(extractPciVendorId(['PCI\\VEN_10DE&DEV_2786&SUBSYS_1234'])).toBe('10DE');
    expect(extractPciVendorId(['USB\\VID_8087&PID_0033'])).toBe('8087');
    expect(detectVendorKey('NVIDIA', 'NVIDIA', 'RTX 4070', '10DE')).toBe('nvidia');
    expect(detectVendorKey('Advanced Micro Devices', 'AMD', 'Radeon RX 7800 XT', '1002')).toBe('amd');
    expect(detectVendorKey('Intel', 'Intel', 'Wi-Fi 6E', '8086')).toBe('intel');
    expect(detectVendorKey('Realtek', 'Realtek', 'PCIe GbE', '10EC')).toBe('realtek');
  });

  it('flags system-critical drivers properly', () => {
    expect(isSystemCriticalDriver('storage', 'SCSIAdapter', 'NVMe Controller')).toBe(true);
    expect(isSystemCriticalDriver('firmware', 'Firmware', 'UEFI Capsule')).toBe(true);
    expect(isSystemCriticalDriver('chipset', 'System', 'PCI Root')).toBe(true);
    expect(isSystemCriticalDriver('audio', 'MEDIA', 'Realtek Audio')).toBe(false);
  });

  it('parses WMI, ISO, slash and JSON dates to ISO YYYY-MM-DD', () => {
    expect(parseDriverDateToIso('20250115000000.000000+000')).toBe('2025-01-15');
    expect(parseDriverDateToIso('2024-9-5')).toBe('2024-09-05');
    expect(parseDriverDateToIso('03/21/2025')).toBe('2025-03-21');
    expect(parseDriverDateToIso('/Date(1735689600000)/')).toBe('2025-01-01');
    expect(parseDriverDateToIso('')).toBeNull();
  });

  it('computes driver age in days', () => {
    const ref = new Date('2026-01-11T00:00:00Z');
    expect(computeAgeDays('2026-01-01', ref)).toBe(10);
    expect(computeAgeDays(null, ref)).toBeNull();
  });

  it('compares dotted version numbers accurately', () => {
    expect(compareVersions('566.36', '566.14')).toBe(1);
    expect(compareVersions('23.100.0.4', '23.100.0.4')).toBe(0);
    expect(compareVersions('10.0.19041.1', '10.0.22621.1')).toBe(-1);
  });

  it('converts NVIDIA Windows DCH driver versions to GeForce public versions', () => {
    expect(formatNvidiaPublicVersion('32.0.15.6636')).toBe('566.36');
    expect(formatNvidiaPublicVersion('31.0.15.5186')).toBe('551.86');
    expect(formatNvidiaPublicVersion('invalid')).toBeNull();
  });

  it('normalizes Turkish characters for search', () => {
    expect(normalizeTurkish('İSTANBUL Şehir Öğrenci Çıktı')).toBe('istanbul sehir ogrenci cikti');
  });

  it('matches updates to local devices by PCI VEN/DEV prefix', () => {
    const mockDriver: InstalledDriver = {
      id: 'dev-1',
      deviceId: 'PCI\\VEN_8086&DEV_51F1&SUBSYS_00948086',
      deviceName: 'Intel Wi-Fi 6E AX211',
      friendlyName: 'Intel Wi-Fi 6E AX211',
      deviceClass: 'Net',
      category: 'network',
      manufacturer: 'Intel',
      driverProvider: 'Intel',
      driverVersion: '23.40.0.4',
      driverDate: '2024-03-01',
      ageDays: 300,
      infName: 'oem12.inf',
      hardwareIds: ['PCI\\VEN_8086&DEV_51F1&SUBSYS_00948086&REV_01', 'PCI\\VEN_8086&DEV_51F1'],
      primaryHardwareId: 'PCI\\VEN_8086&DEV_51F1&SUBSYS_00948086&REV_01',
      isSigned: true,
      signer: 'Microsoft Windows Hardware Compatibility Publisher',
      status: 'ok',
      problemCode: 0,
      problemSummary: null,
      isSystemCritical: false,
      isMicrosoftGeneric: false,
      vendorKey: 'intel',
      pciVendorId: '8086',
    };

    expect(matchHardwareId(['PCI\\VEN_8086&DEV_51F1&REV_01'], mockDriver)).toBe(true);
    expect(matchHardwareId(['PCI\\VEN_10DE&DEV_2786'], mockDriver)).toBe(false);
  });

  it('builds Microsoft Update Catalog URL and describes problem codes', () => {
    expect(buildCatalogSearchUrl('PCI\\VEN_10DE&DEV_2786', 'RTX')).toContain(
      'catalog.update.microsoft.com/Search.aspx?q=PCI',
    );
    expect(describeProblemCode(28, 'tr')).toContain('Kod 28');
    expect(describeProblemCode(43, 'en')).toContain('Code 43');
    expect(describeProblemCode(0, 'en')).toBeNull();
  });
});

describe('electron/services/driverBackupService.parsePnputilEnumOutput', () => {
  it('parses pnputil output and flags older superseded duplicate OEM packages', () => {
    const sample = `
Microsoft PnP Utility

Published Name:     oem14.inf
Original Name:      nv_dispi.inf
Provider Name:      NVIDIA
Class Name:         Display adapters
Driver Version:     09/15/2024 32.0.15.6109
Signer Name:        Microsoft Windows Hardware Compatibility Publisher

Published Name:     oem29.inf
Original Name:      nv_dispi.inf
Provider Name:      NVIDIA
Class Name:         Display adapters
Driver Version:     12/05/2024 32.0.15.6636
Signer Name:        Microsoft Windows Hardware Compatibility Publisher

Yayınlanan Ad:      oem31.inf
Özgün Ad:           netwtw6e.inf
Sağlayıcı Adı:      Intel
Sınıf Adı:          Net
Sürücü Sürümü:      11/10/2024 23.90.0.2
İmzalayan Adı:      Microsoft Windows Hardware Compatibility Publisher
`;

    const parsed = parsePnputilEnumOutput(sample);
    expect(parsed).toHaveLength(3);

    const oldNv = parsed.find((p) => p.publishedName === 'oem14.inf');
    const newNv = parsed.find((p) => p.publishedName === 'oem29.inf');
    const intel = parsed.find((p) => p.publishedName === 'oem31.inf');

    expect(oldNv?.isDuplicateOlder).toBe(true);
    expect(newNv?.isDuplicateOlder).toBe(false);
    expect(intel?.provider).toBe('Intel');
    expect(intel?.version).toBe('23.90.0.2');
    expect(intel?.isDuplicateOlder).toBe(false);
  });
});
