import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import type { AppSettings, DriverHistoryEntry } from '../../shared/types';

export function getDefaultSettings(userDataPath: string): AppSettings {
  return {
    theme: 'dark',
    lang: 'tr',
    autoCreateRestorePoint: true,
    autoBackupBeforeUpdate: true,
    includeVendorChecks: true,
    showMicrosoftCoreDrivers: false,
    backupDirectory: path.join(userDataPath, 'driver-backups'),
    ignoredUpdateIds: [],
    scanOnLaunch: true,
    checkUpdatesFrequency: 'manual',
    autoCheckAppUpdates: true,
    skippedUpdateVersion: null,
  };
}

export class StorageService {
  private readonly settingsPath: string;
  private readonly historyPath: string;
  private readonly userDataPath: string;

  constructor(userDataPath: string) {
    this.userDataPath = userDataPath;
    this.settingsPath = path.join(userDataPath, 'settings.json');
    this.historyPath = path.join(userDataPath, 'history.json');
  }

  async loadSettings(): Promise<AppSettings> {
    const defaults = getDefaultSettings(this.userDataPath);
    try {
      const raw = await fs.readFile(this.settingsPath, 'utf8');
      const parsed = JSON.parse(raw) as Partial<AppSettings>;
      return {
        ...defaults,
        ...parsed,
        ignoredUpdateIds: Array.isArray(parsed.ignoredUpdateIds) ? parsed.ignoredUpdateIds : [],
        backupDirectory: parsed.backupDirectory || defaults.backupDirectory,
      };
    } catch {
      return defaults;
    }
  }

  async saveSettings(partial: Partial<AppSettings>): Promise<AppSettings> {
    const current = await this.loadSettings();
    const next: AppSettings = {
      ...current,
      ...partial,
      ignoredUpdateIds: Array.isArray(partial.ignoredUpdateIds)
        ? partial.ignoredUpdateIds
        : current.ignoredUpdateIds,
    };
    await fs.mkdir(this.userDataPath, { recursive: true });
    await fs.writeFile(this.settingsPath, JSON.stringify(next, null, 2), 'utf8');
    return next;
  }

  async loadHistory(): Promise<DriverHistoryEntry[]> {
    try {
      const raw = await fs.readFile(this.historyPath, 'utf8');
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as DriverHistoryEntry[]) : [];
    } catch {
      return [];
    }
  }

  async appendHistory(
    entry: Omit<DriverHistoryEntry, 'id' | 'timestamp'>,
  ): Promise<DriverHistoryEntry> {
    const list = await this.loadHistory();
    const full: DriverHistoryEntry = {
      ...entry,
      id: crypto.randomBytes(6).toString('hex'),
      timestamp: new Date().toISOString(),
    };
    const next = [full, ...list].slice(0, 200);
    await fs.mkdir(this.userDataPath, { recursive: true });
    await fs.writeFile(this.historyPath, JSON.stringify(next, null, 2), 'utf8');
    return full;
  }

  async clearHistory(): Promise<void> {
    await fs.mkdir(this.userDataPath, { recursive: true });
    await fs.writeFile(this.historyPath, '[]', 'utf8');
  }
}
