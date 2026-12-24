import { resolveDateRange } from "@/server/features/gsc/searchAnalytics";
import { sumSearchTotals } from "@/server/features/gsc/searchPerformanceReport";
import { GscService } from "@/server/features/gsc/services/GscService";
import { SearchTaskRepository } from "@/server/features/search-improvement/SearchTaskRepository";
import {
  judgeResult,
  resultReadyOn,
  resultWindows,
} from "@/server/features/search-improvement/taskResult";
import { AppError } from "@/server/lib/errors";
import type {
  SearchNumbers,
  SearchTaskResult,
} from "@/shared/search-improvement";
import { addDays, daysBetween } from "@/shared/utc-date";

const today = () => new Date().toISOString().slice(0, 10);

async function add(input: {
  projectId: string;
  pageUrl: string;
  query: string;
}): Promise<string> {
  const now = new Date().toISOString();
  return SearchTaskRepository.add({
    id: crypto.randomUUID(),
    ...input,
    createdAt: now,
    updatedAt: now,
  });
}

async function get(projectId: string, taskId: string) {
  const task = await SearchTaskRepository.get(projectId, taskId);
  if (!task) throw new AppError("NOT_FOUND");
  return task;
}

async function update(
  projectId: string,
  taskId: string,
  change: { note?: string | null; changedOn?: string | null },
): Promise<void> {
  // A day ahead is allowed: the user's "today" can be tomorrow in UTC.
  if (change.changedOn && change.changedOn > addDays(today(), 1)) {
    throw new AppError("VALIDATION_ERROR", "The date is in the future.");
  }
  if (!(await SearchTaskRepository.update(projectId, taskId, change))) {
    throw new AppError("NOT_FOUND");
  }
}

/** Before and after the change, from Search Console. Null while it is open. */
async function readResult(
  projectId: string,
  taskId: string,
): Promise<SearchTaskResult | null> {
  const { changedOn, pageUrl, query } = await get(projectId, taskId);
  if (!changedOn) return null;
  // The last day Search Console normally has.
  const lastDay = resolveDateRange({ dateRange: "last_7_days" }).endDate;
  const windows = resultWindows(changedOn, lastDay);
  if (!windows) {
    return {
      state: "waiting",
      readyOn: resultReadyOn(changedOn, daysBetween(lastDay, today())),
    };
  }
  const { before, after, days } = windows;
  // Search Console would silently start the older window later.
  if (resolveDateRange(before).startDate !== before.startDate) {
    return { state: "expired" };
  }

  const onPage = {
    dimension: "page",
    operator: "equals",
    expression: pageUrl,
  } as const;
  const forQuery = {
    dimension: "query",
    operator: "equals",
    expression: query,
  } as const;
  // One row per day adds up to a complete total, however large the site.
  const read = async (
    period: { startDate: string; endDate: string },
    filters: (typeof onPage | typeof forQuery)[],
  ): Promise<SearchNumbers> => {
    const { rows } = await GscService.getPerformance({
      projectId,
      ...period,
      dimensions: ["date"],
      filters,
    });
    const totals = sumSearchTotals(rows);
    return {
      clicks: totals.clicks,
      impressions: totals.impressions,
      position: totals.impressions > 0 ? totals.position : null,
    };
  };
  const [
    queryBefore,
    queryAfter,
    pageBefore,
    pageAfter,
    siteBefore,
    siteAfter,
  ] = await Promise.all([
    read(before, [onPage, forQuery]),
    read(after, [onPage, forQuery]),
    read(before, [onPage]),
    read(after, [onPage]),
    read(before, []),
    read(after, []),
  ]);
  const measured = {
    days,
    query: { before: queryBefore, after: queryAfter },
    page: { before: pageBefore, after: pageAfter },
    restOfSite: {
      before: Math.max(0, siteBefore.clicks - pageBefore.clicks),
      after: Math.max(0, siteAfter.clicks - pageAfter.clicks),
    },
  };
  return {
    state: "ready",
    before,
    after,
    ...measured,
    verdict: judgeResult(measured),
  };
}

export const SearchTaskService = {
  list: SearchTaskRepository.list,
  remove: SearchTaskRepository.remove,
  add,
  get,
  update,
  readResult,
} as const;
