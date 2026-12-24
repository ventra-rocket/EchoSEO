import {
  GSC_API_MAX_ROW_LIMIT,
  resolveDateRange,
  type GscDateRange,
  type GscPerformanceInput,
} from "@/server/features/gsc/searchAnalytics";
import { previousPeriod } from "@/server/features/gsc/searchPerformanceReport";
import { GscService } from "@/server/features/gsc/services/GscService";
import { GSC_SETTLED_LAG_DAYS } from "@/server/features/reports/report-window";
import { findDrops } from "@/server/features/search-improvement/searchDrops";
import {
  detectTrafficDrop,
  TRAFFIC_ALERT_DAYS,
  type TrafficDrop,
} from "@/server/features/search-improvement/trafficAlert";
import { addDays } from "@/shared/utc-date";
import type { SearchDrop } from "@/shared/search-improvement";

type Period = { startDate: string; endDate: string };

type DropsInput = Pick<
  GscPerformanceInput,
  "projectId" | "type" | "scope" | "filters"
> & { dimension: "query" | "page" };

/** What lost clicks in a period compared with the same number of days before. */
async function listDrops(
  input: DropsInput & { dateRange: GscDateRange },
): Promise<{ range: Period; previous: Period; drops: SearchDrop[] }> {
  const { dateRange, ...query } = input;
  const range = resolveDateRange({ dateRange });
  const previous = previousPeriod(range.startDate, range.endDate);
  return {
    range,
    previous,
    drops: await compare(query, previous, range),
  };
}

async function compare(
  { dimension, ...query }: DropsInput,
  before: Period,
  after: Period,
): Promise<SearchDrop[]> {
  const read = (period: Period) =>
    GscService.getPerformance({
      ...query,
      ...period,
      // The page is read along with the query, to say where the loss happened.
      dimensions: dimension === "query" ? ["query", "page"] : ["page"],
      rowLimit: GSC_API_MAX_ROW_LIMIT,
    });
  const [beforeResult, afterResult] = await Promise.all([
    read(before),
    read(after),
  ]);
  return findDrops(
    beforeResult.rows,
    afterResult.rows,
    afterResult.rows.length < GSC_API_MAX_ROW_LIMIT,
  );
}

/** Whether the site's last settled week lost clicks. One Search Console read. */
async function checkTraffic(
  projectId: string,
  now: Date,
): Promise<TrafficDrop | null> {
  const endDate = addDays(
    now.toISOString().slice(0, 10),
    -GSC_SETTLED_LAG_DAYS,
  );
  const { rows } = await GscService.getPerformance({
    projectId,
    startDate: addDays(endDate, -(TRAFFIC_ALERT_DAYS - 1)),
    endDate,
    dimensions: ["date"],
  });
  return detectTrafficDrop(
    rows.flatMap((row) => {
      const date = row.keys?.[0];
      return date ? [{ date, clicks: row.clicks }] : [];
    }),
    endDate,
  );
}

/** The pages and queries behind a weekly drop, against the week before it. */
async function explainTrafficDrop(
  projectId: string,
  { startDate, endDate }: TrafficDrop,
): Promise<{ pages: SearchDrop[]; queries: SearchDrop[] }> {
  const week = { startDate, endDate };
  const before = previousPeriod(startDate, endDate);
  const [pages, queries] = await Promise.all([
    compare({ projectId, dimension: "page" }, before, week),
    compare({ projectId, dimension: "query" }, before, week),
  ]);
  return { pages, queries };
}

export const SearchDropsService = {
  listDrops,
  checkTraffic,
  explainTrafficDrop,
} as const;
