const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

/** Format the session's most recent update as an elapsed age or a calendar date. */
export function formatSessionLastReplyDate(
  value: string | undefined,
  now = new Date(),
  locale?: string,
  justNow = "Just now",
): string {
  if (!value) return "";

  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp)) return "";

  const date = new Date(timestamp);
  const elapsed = now.getTime() - timestamp;

  try {
    // The sidebar's minute clock can precede an update received within that
    // minute. Treat that small negative age as recent rather than as a date.
    if (elapsed >= -MINUTE_MS && elapsed < MINUTE_MS) return justNow;
    if (elapsed >= MINUTE_MS && elapsed < 8 * DAY_MS) {
      const formatter = new Intl.RelativeTimeFormat(locale || undefined, {
        numeric: "always",
      });
      if (elapsed < HOUR_MS) return formatter.format(-Math.floor(elapsed / MINUTE_MS), "minute");
      if (elapsed < DAY_MS) return formatter.format(-Math.floor(elapsed / HOUR_MS), "hour");
      return formatter.format(-Math.floor(elapsed / DAY_MS), "day");
    }

    return new Intl.DateTimeFormat(locale || undefined, {
      month: "short",
      day: "numeric",
    }).format(date);
  } catch {
    return new Intl.DateTimeFormat(undefined, {
      month: "short",
      day: "numeric",
    }).format(date);
  }
}
