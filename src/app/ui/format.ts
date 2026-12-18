/** Formatting shared by every page, so a date or a count reads the same everywhere. */

/** Backend datetimes from SQLite come without a zone; they are UTC. */
export function utc(iso: string | null | undefined): Date | null {
  if (!iso) return null;
  return new Date(iso.endsWith('Z') || /[+-]\d\d:\d\d$/.test(iso) ? iso : iso + 'Z');
}

/** "3 days ago", "yesterday", "just now", or a date for anything older than two weeks. */
export function ago(iso: string | null | undefined): string {
  const then = utc(iso);
  if (!then) return '—';
  const ms = Date.now() - then.getTime();
  const days = Math.floor(ms / 86_400_000);
  if (days <= 0) {
    const hours = Math.floor(ms / 3_600_000);
    return hours <= 0 ? 'just now' : `${hours}h ago`;
  }
  if (days === 1) return 'yesterday';
  if (days < 14) return `${days} days ago`;
  return then.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

/** "18 Nov, 11:06": the short date and time used for runs. */
export function shortDateTime(iso: string | null | undefined): string {
  const d = utc(iso);
  return d ? d.toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—';
}

/** "example.com" from a URL (no www.); the input itself when it isn't a URL. */
export function hostOf(url: string | null | undefined): string {
  if (!url) return '';
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

/** "1 item", "3 items". */
export function plural(count: number, word: string, many = `${word}s`): string {
  return `${count} ${count === 1 ? word : many}`;
}
