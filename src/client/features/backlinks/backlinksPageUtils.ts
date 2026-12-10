import type { IntlShape } from "react-intl";
import type { MessageId } from "@/client/i18n/messages";
import type { BacklinksTab } from "@/types/schemas/backlinks";

export const TAB_DESCRIPTIONS: Record<BacklinksTab, MessageId> = {
  backlinks: "backlinksTables.tab.description.backlinks",
  domains: "backlinksTables.tab.description.domains",
  pages: "backlinksTables.tab.description.pages",
};

// Non-hook utilities: take `intl` as a parameter rather than calling
// useIntl() themselves, matching formatSavedKeywordNumber
// (src/client/features/saved-keywords/savedKeywordsUtils.ts).
export function formatNumber(
  intl: IntlShape,
  value: number | null | undefined,
) {
  if (value == null) return "-";
  return intl.formatNumber(Math.round(value));
}

export function formatDecimal(
  intl: IntlShape,
  value: number | null | undefined,
) {
  if (value == null) return "-";
  const fractionDigits = value >= 100 ? 0 : 1;
  return intl.formatNumber(value, {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  });
}

const DATE_ONLY = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/;

/**
 * A calendar date, read in the reader's own timezone. `new Date("2026-03-01")`
 * is UTC midnight, so formatting it shows the day before anywhere west of UTC
 * (the whole of the Americas sees "Feb 28", and a month tick says "Feb").
 * History dates are sliced to `YYYY-MM-DD` server-side, so they are built as
 * local dates; a value that carries a time is left to `Date`, where the offset
 * is real.
 */
export function parseDisplayDate(value: string): Date {
  const dateOnly = DATE_ONLY.exec(value);
  if (!dateOnly) return new Date(value);
  const [, year, month, day] = dateOnly;
  return new Date(Number(year), Number(month) - 1, Number(day ?? "1"));
}

export function formatCompactDate(
  intl: IntlShape,
  value: string | null | undefined,
) {
  if (!value) return "-";
  const parsed = parseDisplayDate(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return intl.formatDate(parsed, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function extractUrlPath(url: string) {
  try {
    const parsed = new URL(url);
    return parsed.pathname + parsed.search + parsed.hash;
  } catch {
    return url;
  }
}

const ELLIPSIS = "...";

export function truncateMiddle(value: string, maxLength: number) {
  if (value.length <= maxLength) return value;
  // `(maxLength - 1) / 2` per side plus a 3-char ellipsis overshoots maxLength
  // by up to 2 characters, so the "truncated" label was wider than the column
  // it was truncated for. Budget the ellipsis before splitting the sides.
  if (maxLength <= ELLIPSIS.length)
    return value.slice(0, Math.max(maxLength, 0));
  const sideLength = Math.floor((maxLength - ELLIPSIS.length) / 2);
  if (sideLength <= 0) {
    return `${value.slice(0, maxLength - ELLIPSIS.length)}${ELLIPSIS}`;
  }
  return `${value.slice(0, sideLength)}${ELLIPSIS}${value.slice(-sideLength)}`;
}
