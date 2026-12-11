/**
 * Rank-tracking timestamps as stored. D1's `current_timestamp` default writes
 * UTC as "YYYY-MM-DD HH:MM:SS" with no zone marker, which `new Date` (and
 * `intl.formatDate`) read as the viewer's local time — shifting every check by
 * the UTC offset, enough to move a check near midnight onto the wrong day.
 * Values written by app code carry their own zone (`Z` or `±HH:MM`) and pass
 * through untouched.
 */
export function parseRankTimestamp(value: string): Date {
  if (/(?:Z|[+-]\d{2}:\d{2})$/.test(value)) return new Date(value);
  return new Date(`${value.replace(" ", "T")}Z`);
}

/**
 * A stored timestamp as "YYYY-MM-DD HH:MM" in UTC, which spreadsheets sort and
 * parse as a date. Empty when the value can't be read.
 */
export function formatExportTimestamp(value: string): string {
  const date = parseRankTimestamp(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString().slice(0, 16).replace("T", " ");
}
