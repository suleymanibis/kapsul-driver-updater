export function formatBytes(bytes: number | null | undefined): string {
  if (!bytes || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const val = bytes / 1024 ** i;
  return `${val >= 100 || i === 0 ? val.toFixed(0) : val.toFixed(1)} ${units[i]}`;
}

export function formatAge(ageDays: number | null | undefined, lang: 'tr' | 'en'): string {
  if (ageDays === null || ageDays === undefined) return '—';
  if (ageDays < 30) {
    return lang === 'en' ? `${ageDays}d` : `${ageDays} gün`;
  }
  if (ageDays < 365) {
    const months = Math.floor(ageDays / 30);
    return lang === 'en' ? `${months} mo` : `${months} ay`;
  }
  const years = (ageDays / 365).toFixed(1);
  return lang === 'en' ? `${years} yr` : `${years} yıl`;
}

export function formatTimestamp(iso: string | null | undefined, lang: 'tr' | 'en'): string {
  if (!iso) return '—';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleString(lang === 'en' ? 'en-US' : 'tr-TR', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}
