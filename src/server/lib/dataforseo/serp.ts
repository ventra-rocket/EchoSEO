import { getDomain } from "tldts";
import { z } from "zod";
import { dataforseoGet, dataforseoPost } from "@/server/lib/dataforseo/core";
import {
  assertOk,
  buildTaskBilling,
  failedResponseError,
  isNoResultsTask,
  parseTaskItems,
  type DataforseoApiResponse,
  type DataforseoItemsTask,
  type DataforseoTaskLike,
} from "@/server/lib/dataforseo/envelope";
import { AppError } from "@/server/lib/errors";

/**
 * Default depth for a live SERP. DataForSEO crawls (and bills) one Google page
 * of 10 results at a time, sequentially, so depth is the single lever on both
 * latency and cost: every 10 results is another page fetch against the shared
 * 60s request budget. Callers that need deeper ranks pass an explicit depth.
 * There is no offset/cursor: a deeper request re-crawls pages 1..N/10 from the
 * top, so it replaces a shallow snapshot rather than extending it.
 */
export const SERP_ANALYSIS_DEPTH = 20;

/** DataForSEO bills SERPs in pages of 10; depth outside 10-100 is rejected. */
function clampSerpDepth(depth: number): number {
  return Math.min(100, Math.max(10, depth));
}

/**
 * Stop crawling SERP pages once the target domain is found — DataForSEO only
 * bills the pages crawled, so a page-1 ranking at depth 20 costs one page
 * instead of two. Matching is restricted to organic results and uses
 * with_subdomains, mirroring buildRankCheckResult exactly: without
 * find_targets_in, a sitelink or PAA mention could stop the crawl before the
 * domain's organic listing and record a false "not ranking".
 */
function stopCrawlOnTarget(targetDomain: string) {
  return {
    stop_crawl_on_match: [
      {
        match_value: targetDomain,
        match_type: "with_subdomains",
      },
    ],
    find_targets_in: ["organic"],
  };
}

// Hand-written schema for the SERP item fields we read (etv /
// estimated_paid_traffic_cost / backlinks_info / rank_changes included); it is
// both our type-safety guard and how we read those fields.
const serpSnapshotItemSchema = z
  .object({
    type: z.string(),
    rank_group: z.number().nullable().optional(),
    rank_absolute: z.number().nullable().optional(),
    domain: z.string().nullable().optional(),
    title: z.string().nullable().optional(),
    url: z.string().nullable().optional(),
    description: z.string().nullable().optional(),
    breadcrumb: z.string().nullable().optional(),
    etv: z.number().nullable().optional(),
    estimated_paid_traffic_cost: z.number().nullable().optional(),
    backlinks_info: z
      .object({
        referring_domains: z.number().nullable().optional(),
        backlinks: z.number().nullable().optional(),
      })
      .passthrough()
      .nullable()
      .optional(),
    rank_changes: z
      .object({
        previous_rank_absolute: z.number().nullable().optional(),
        is_new: z.boolean().nullable().optional(),
        is_up: z.boolean().nullable().optional(),
        is_down: z.boolean().nullable().optional(),
      })
      .passthrough()
      .nullable()
      .optional(),
  })
  .passthrough()
  .transform(unwrapGoogleRedirect);

/**
 * Google wraps many organic results in a google.com/goto redirect, and
 * DataForSEO reports them with domain "google.com" and an encoded URL. The real
 * site is only in the breadcrumb ("https://www.runnersworld.com › gear"). When
 * the breadcrumb isn't a URL (Reddit's "230+ comments") the domain is unknown,
 * which beats crediting google.com — or nobody — with someone else's ranking.
 */
function unwrapGoogleRedirect<
  T extends { url?: string | null; breadcrumb?: string | null },
>(item: T): T & { domain?: string | null } {
  if (!item.url || !isGoogleRedirect(item.url)) return item;
  return { ...item, domain: breadcrumbHost(item.breadcrumb) };
}

export function isGoogleRedirect(url: string): boolean {
  try {
    const parsed = new URL(url);
    return (
      parsed.pathname === "/goto" &&
      /^(www\.)?google\.[a-z.]+$/.test(parsed.hostname)
    );
  } catch {
    return false;
  }
}

function breadcrumbHost(breadcrumb: string | null | undefined): string | null {
  const first = breadcrumb?.split("›")[0]?.trim();
  if (!first || !/^https?:\/\//i.test(first)) return null;
  try {
    return new URL(first).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return null;
  }
}

export type SerpLiveItem = z.infer<typeof serpSnapshotItemSchema>;

export async function fetchLiveSerp(input: {
  keyword: string;
  locationCode: number;
  languageCode: string;
  /** Results to crawl, a multiple of 10 up to 100; defaults to SERP_ANALYSIS_DEPTH. */
  depth?: number;
  device?: "desktop" | "mobile";
}): Promise<DataforseoApiResponse<SerpLiveItem[]>> {
  const device = input.device ?? "desktop";
  const response = await dataforseoPost(
    "/v3/serp/google/organic/live/advanced",
    [
      {
        keyword: input.keyword,
        location_code: input.locationCode,
        language_code: input.languageCode,
        device,
        os: device === "desktop" ? "windows" : "android",
        depth: clampSerpDepth(input.depth ?? SERP_ANALYSIS_DEPTH),
      },
    ],
  );
  // DataForSEO reports a valid empty SERP as a failed "No Search Results."
  // task. Keep the charged response on the normal billing path and return no
  // items instead of an error.
  const task = assertOk(response, { treatNoResultsAsEmpty: true });

  return {
    data: parseTaskItems(
      "google-organic-live-advanced",
      task,
      serpSnapshotItemSchema,
    ),
    billing: buildTaskBilling(task),
  };
}

export interface RankCheckResult {
  keywordId: string;
  keyword: string;
  position: number | null;
  url: string | null;
  serpFeatures: string[];
  /** Registrable domains of the first organic results, best first. */
  topDomains: string[];
}

/** Organic results whose sites are kept to recognise the page next time. */
const TOP_DOMAIN_RESULTS = 10;

function topOrganicDomains(items: SerpLiveItem[]): string[] {
  const domains = new Set<string>();
  const organic = items.filter((item) => item.type === "organic");
  for (const item of organic.slice(0, TOP_DOMAIN_RESULTS)) {
    const domain = item.domain ? getDomain(item.domain.toLowerCase()) : null;
    if (domain) domains.add(domain);
  }
  return [...domains];
}

export function buildRankCheckResult(
  input: { keywordId: string; keyword: string; targetDomain: string },
  items: SerpLiveItem[],
): RankCheckResult {
  const target = input.targetDomain.toLowerCase();
  const organicMatch = items.find((item) => {
    if (item.type !== "organic" || item.domain == null) return false;
    const domain = item.domain.toLowerCase();
    return domain === target || domain.endsWith(`.${target}`);
  });

  return {
    keywordId: input.keywordId,
    keyword: input.keyword,
    // rank_group = position among organic results only, which is what a user
    // means by "my ranking". rank_absolute also counts SERP features (local
    // pack, PAA, AI overviews), so it reads several slots worse than what the
    // user sees on the page.
    position: organicMatch
      ? (organicMatch.rank_group ?? organicMatch.rank_absolute ?? null)
      : null,
    url: organicMatch?.url ?? null,
    serpFeatures: [...new Set(items.map((item) => item.type).filter(Boolean))],
    topDomains: topOrganicDomains(items),
  };
}

export async function fetchRankCheckSerp(input: {
  keyword: string;
  keywordId: string;
  locationCode: number;
  languageCode: string;
  device: "desktop" | "mobile";
  targetDomain: string;
  depth: number;
}): Promise<DataforseoApiResponse<RankCheckResult>> {
  const depth = clampSerpDepth(input.depth);
  const response = await dataforseoPost(
    "/v3/serp/google/organic/live/advanced",
    [
      {
        keyword: input.keyword,
        location_code: input.locationCode,
        language_code: input.languageCode,
        device: input.device,
        os: input.device === "desktop" ? "windows" : "android",
        depth,
        ...stopCrawlOnTarget(input.targetDomain),
      },
    ],
  );

  // "No Search Results" (40501) is valid for obscure/new keywords — treat as an
  // empty result set rather than failing the whole rank-tracking run.
  const task = assertOk(response, { treatNoResultsAsEmpty: true });
  const items = parseTaskItems(
    "google-organic-live-advanced",
    task,
    serpSnapshotItemSchema,
  );

  return {
    data: buildRankCheckResult(input, items),
    billing: buildTaskBilling(task),
  };
}

// ---------------------------------------------------------------------------
// Task-queue rank checks (scheduled runs). DataForSEO's standard queue costs
// ~30% of the live endpoint; tasks complete in ~5 minutes on average. The flow
// is task_post (charged) -> poll task_get (free) -> live fallback for
// stragglers, orchestrated by the rank check workflow.
// ---------------------------------------------------------------------------

/** Max tasks DataForSEO accepts in a single task_post request. */
export const MAX_TASKS_PER_POST = 100;

export interface RankCheckTaskInput {
  keyword: string;
  keywordId: string;
  device: "desktop" | "mobile";
}

export interface PostedRankCheckTask extends RankCheckTaskInput {
  taskId: string;
  /** Set when Cloro holds the task; DataForSEO holds the others. */
  provider?: "cloro";
}

export async function postRankCheckTasks(input: {
  tasks: RankCheckTaskInput[];
  locationCode: number;
  languageCode: string;
  depth: number;
  targetDomain: string;
}): Promise<DataforseoApiResponse<PostedRankCheckTask[]>> {
  if (input.tasks.length === 0 || input.tasks.length > MAX_TASKS_PER_POST) {
    throw new AppError(
      "INTERNAL_ERROR",
      `task_post accepts 1-${MAX_TASKS_PER_POST} tasks, got ${input.tasks.length}`,
    );
  }
  const depth = clampSerpDepth(input.depth);
  const response = await dataforseoPost<RankCheckTaskPostEntry>(
    "/v3/serp/google/organic/task_post",
    input.tasks.map((task) => ({
      keyword: task.keyword,
      location_code: input.locationCode,
      language_code: input.languageCode,
      device: task.device,
      os: task.device === "desktop" ? "windows" : "android",
      depth,
      // Queued tasks are billed provisionally at full depth at post time;
      // task_get later reports the reduced actual cost when the crawl
      // stopped early. We meter customers on the post-time amount —
      // collection-time metering is a possible future optimization.
      ...stopCrawlOnTarget(input.targetDomain),
      // Echoed back on the response entry and task_get; used to map a
      // DataForSEO task id back to our keyword without relying on order.
      tag: `${task.keywordId}:${task.device}`,
    })),
    // task_post creates billed tasks; a 5xx does not prove DataForSEO skipped
    // the charge, so it must never be replayed.
    { maxServerErrorRetries: 0 },
  );

  if (!response || response.status_code !== 20000) {
    throw failedResponseError(response, "DataForSEO task_post failed");
  }

  // One response entry per submitted task; accepted entries have status 20100
  // "Task Created" and their own cost (charged at post time). Cost is summed
  // over every entry — accepted or not — so anything DataForSEO charged is
  // metered. Rejected entries get no posted task; the workflow falls back to
  // the live endpoint for any keyword/device pair missing from the result.
  const byTag = new Map(
    input.tasks.map((task) => [`${task.keywordId}:${task.device}`, task]),
  );
  const posted: PostedRankCheckTask[] = [];
  let costUsd = 0;
  for (const entry of response.tasks ?? []) {
    costUsd += entry.cost ?? 0;
    const tag: unknown = entry.data?.tag;
    const task = typeof tag === "string" ? byTag.get(tag) : undefined;
    if (entry.status_code !== 20100 || !entry.id || !task) {
      console.warn(
        `dataforseo.task_post.rejected-entry (${entry.status_code}): ${entry.status_message}`,
      );
      continue;
    }
    posted.push({ ...task, taskId: entry.id });
  }

  return {
    data: posted,
    billing: {
      path: ["v3", "serp", "google", "organic", "task_post"],
      costUsd,
    },
  };
}

type RankCheckTaskPostEntry = DataforseoTaskLike & {
  id?: string;
  data?: Record<string, unknown>;
};

export type RankCheckTaskOutcome =
  | { status: "pending" }
  | { status: "failed"; message: string }
  | { status: "completed"; result: RankCheckResult };

// Task lifecycle codes meaning "not done yet": Task Created / Task Handed /
// Task In Queue.
const TASK_IN_PROGRESS_STATUS_CODES = new Set([20100, 40601, 40602]);

/**
 * Collect one queued task's result. Deliberately not metered and not wrapped
 * in the billing envelope: collection is free (the task was charged at
 * task_post), and the task_get response carries the task's settled cost
 * (reduced when stop_crawl_on_match ended the crawl early) — running it
 * through the metering seam would charge the customer twice.
 */
export async function fetchRankCheckTaskResult(input: {
  taskId: string;
  keywordId: string;
  keyword: string;
  targetDomain: string;
}): Promise<RankCheckTaskOutcome> {
  const response = await dataforseoGet(
    `/v3/serp/google/organic/task_get/advanced/${encodeURIComponent(input.taskId)}`,
  );
  const task = response?.tasks?.[0];
  if (!response || response.status_code !== 20000 || !task) {
    throw failedResponseError(response, "DataForSEO task_get failed");
  }

  if (
    task.status_code !== undefined &&
    TASK_IN_PROGRESS_STATUS_CODES.has(task.status_code)
  ) {
    return { status: "pending" };
  }

  if (task.status_code !== 20000) {
    // "No Search Results" is valid for obscure/new keywords — same treatment
    // as the live path's treatNoResultsAsEmpty.
    if (!isNoResultsTask(task)) {
      return {
        status: "failed",
        message:
          task.status_message || `DataForSEO task failed (${task.status_code})`,
      };
    }
    return {
      status: "completed",
      result: buildRankCheckResult(input, []),
    };
  }

  const items = parseTaskItems(
    "google-organic-task-get-advanced",
    task,
    serpSnapshotItemSchema,
  );
  return { status: "completed", result: buildRankCheckResult(input, items) };
}

export async function fetchLocalSerp(input: {
  keyword: string;
  locationCoordinate?: string;
  languageCode: string;
  searchType: "maps" | "local_finder";
  device: "desktop" | "mobile";
  depth: number;
  searchPlaces?: boolean;
}): Promise<DataforseoApiResponse<Record<string, unknown>[]>> {
  const os = input.device === "desktop" ? "windows" : "android";

  // Maps and Local Finder items differ per endpoint; both are passed through
  // as generic rows.
  if (input.searchType === "maps") {
    const response = await dataforseoPost<
      DataforseoItemsTask<Record<string, unknown>>
    >("/v3/serp/google/maps/live/advanced", [
      {
        keyword: input.keyword,
        location_coordinate: input.locationCoordinate,
        language_code: input.languageCode,
        device: input.device,
        os,
        depth: input.depth,
        search_places: input.searchPlaces,
      },
    ]);
    const task = assertOk(response);
    return {
      data: task.result?.[0]?.items ?? [],
      billing: buildTaskBilling(task),
    };
  }

  const response = await dataforseoPost<
    DataforseoItemsTask<Record<string, unknown>>
  >("/v3/serp/google/local_finder/live/advanced", [
    {
      keyword: input.keyword,
      location_coordinate: input.locationCoordinate,
      language_code: input.languageCode,
      device: input.device,
      os,
      depth: input.depth,
    },
  ]);
  const task = assertOk(response);
  return {
    data: task.result?.[0]?.items ?? [],
    billing: buildTaskBilling(task),
  };
}
