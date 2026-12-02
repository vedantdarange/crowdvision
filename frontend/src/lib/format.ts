export function formatDensity(value: number | null): string {
  return value === null ? '—' : value.toFixed(1);
}

export function relativeTime(value: string | null, now = Date.now()): string {
  if (value === null) return 'No data yet';
  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp)) return 'Unknown time';
  const seconds = Math.max(0, Math.floor((now - timestamp) / 1000));
  if (seconds < 60) return `${seconds} s ago`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)} min ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)} h ago`;
  return `${Math.floor(seconds / 86400)} d ago`;
}

export function relativeFutureTime(
  value: string | null,
  now = Date.now(),
): string {
  if (value === null) return 'No expiry';
  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp)) return 'Unknown time';
  const diffSeconds = Math.floor((timestamp - now) / 1000);
  if (diffSeconds <= 0) return 'Expired';
  if (diffSeconds < 60) return `in ${diffSeconds} s`;
  if (diffSeconds < 3600) return `in ${Math.ceil(diffSeconds / 60)} min`;
  if (diffSeconds < 86400) return `in ${Math.round(diffSeconds / 3600)} h`;
  return `in ${Math.round(diffSeconds / 86400)} d`;
}

export function isStaleTimestamp(
  value: string | null,
  staleAfterS = 15,
  now = Date.now(),
): boolean {
  if (value === null) return false;
  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp)) return false;
  return now - timestamp > staleAfterS * 1000;
}
