/**
 * Reads behind the audit results page. A crawl can hold 5,000 pages, so nothing
 * here hands the browser every row: the header numbers are SQL aggregates and
 * the pages table comes one filtered, sorted page at a time.
 *
 * Lives beside `AuditRepository` (like `audit-page-queries.ts`) because that
 * file is the shared audit data layer and sits near its 400-line ceiling.
 */
import {
  and,
  asc,
  count,
  desc,
  eq,
  getTableColumns,
  gte,
  isNull,
  lt,
  lte,
  ne,
  or,
  sql,
  type AnyColumn,
  type SQL,
} from "drizzle-orm";
import { db } from "@/db";
import { auditLighthouseResults, auditPages } from "@/db/schema";
import type { AuditPagesQuery } from "@/types/schemas/audit";

/** Page count, mean response time and throttled (429) count, all in SQL. */
export async function getAuditPageAggregates(auditId: string) {
  const [row] = await db
    .select({
      pageCount: count(),
      totalResponseMs:
        sql<number>`coalesce(sum(${auditPages.responseTimeMs}), 0)`.mapWith(
          Number,
        ),
      throttledCount:
        sql<number>`coalesce(sum(case when ${auditPages.statusCode} = 429 then 1 else 0 end), 0)`.mapWith(
          Number,
        ),
    })
    .from(auditPages)
    .where(eq(auditPages.auditId, auditId));
  const pageCount = row?.pageCount ?? 0;
  return {
    pageCount,
    averageResponseMs:
      pageCount > 0 ? Math.round((row?.totalResponseMs ?? 0) / pageCount) : 0,
    throttledCount: row?.throttledCount ?? 0,
  };
}

/**
 * Lighthouse rows with their page URL joined in SQL. Bounded by the sampled
 * page count, so reading them whole is fine — the join replaces the browser's
 * old lookup into the full page list.
 */
export function listLighthouseWithPageUrl(auditId: string) {
  return db
    .select({
      ...getTableColumns(auditLighthouseResults),
      pageUrl: auditPages.url,
    })
    .from(auditLighthouseResults)
    .leftJoin(auditPages, eq(auditPages.id, auditLighthouseResults.pageId))
    .where(eq(auditLighthouseResults.auditId, auditId));
}

/** Lean page facts the fix-verification outcome needs: no text columns. */
export function listPageStatusesForAudit(auditId: string) {
  return db
    .select({
      id: auditPages.id,
      url: auditPages.url,
      statusCode: auditPages.statusCode,
    })
    .from(auditPages)
    .where(eq(auditPages.auditId, auditId));
}

/**
 * Case-insensitive substring match. SQLite's LIKE folds ASCII letters only, so
 * the needle is sent as typed: "Đà Lạt" matches "Đà Lạt" exactly and ASCII
 * text in any case, but "đà lạt" does not match "Đà Lạt". Lowercasing the
 * needle in JS (full Unicode) would break the exact-case match too.
 */
function containsText(column: AnyColumn, needle: string) {
  return sql`${column} like ${`%${needle.replace(/[\\%_]/g, (char) => `\\${char}`)}%`} escape '\\'`;
}

/**
 * The status classes mirror `classifyPageStatus` in `shared/http-status.ts`, so
 * a filter here can never disagree with the crawl summary's counters.
 */
function statusClause(status: AuditPagesQuery["status"]): SQL | undefined {
  const code = auditPages.statusCode;
  switch (status) {
    case "ok":
      return and(gte(code, 200), lt(code, 300));
    case "redirect":
      return and(gte(code, 300), lt(code, 400));
    case "throttled":
      return eq(code, 429);
    case "error":
      return and(gte(code, 400), ne(code, 429));
    case "missing":
      return or(isNull(code), lt(code, 200));
    default:
      return undefined;
  }
}

function buildPagesWhere(auditId: string, params: AuditPagesQuery) {
  const query = params.query?.trim();
  // A bound excludes pages with no value, as the client-side filter did.
  return and(
    eq(auditPages.auditId, auditId),
    query
      ? or(
          containsText(auditPages.url, query),
          containsText(auditPages.title, query),
          containsText(auditPages.metaDescription, query),
        )
      : undefined,
    statusClause(params.status),
    params.minWords != null
      ? gte(auditPages.wordCount, params.minWords)
      : undefined,
    params.maxWords != null
      ? lte(auditPages.wordCount, params.maxWords)
      : undefined,
    params.minResponseMs != null
      ? gte(auditPages.responseTimeMs, params.minResponseMs)
      : undefined,
    params.maxResponseMs != null
      ? lte(auditPages.responseTimeMs, params.maxResponseMs)
      : undefined,
    params.missingAlt === "yes"
      ? sql`${auditPages.imagesMissingAlt} > 0`
      : undefined,
    params.missingAlt === "no"
      ? sql`${auditPages.imagesMissingAlt} <= 0`
      : undefined,
  );
}

/** Blank values sort last in both directions, as the table did client-side. */
function buildPagesOrderBy(params: AuditPagesQuery): SQL[] {
  const direction = params.order === "desc" ? desc : asc;
  const nullsLast = (column: AnyColumn) => [
    sql`${column} is null`,
    direction(column),
  ];
  const sortKeys: Record<AuditPagesQuery["sort"], SQL[]> = {
    url: [direction(auditPages.url)],
    statusCode: nullsLast(auditPages.statusCode),
    title: [
      sql`coalesce(${auditPages.title}, '') = ''`,
      direction(auditPages.title),
    ],
    h1Count: [direction(auditPages.h1Count)],
    wordCount: [direction(auditPages.wordCount)],
    images: [
      direction(auditPages.imagesMissingAlt),
      direction(auditPages.imagesTotal),
    ],
    responseTimeMs: nullsLast(auditPages.responseTimeMs),
  };
  // The id tiebreak keeps rows from repeating or vanishing across pages.
  return [...sortKeys[params.sort], asc(auditPages.id)];
}

/** One filtered, sorted page of the results table plus the match count. */
export async function listAuditResultPages(
  auditId: string,
  params: AuditPagesQuery,
) {
  const where = buildPagesWhere(auditId, params);
  const [rows, [totalRow]] = await Promise.all([
    db
      .select({
        id: auditPages.id,
        url: auditPages.url,
        statusCode: auditPages.statusCode,
        title: auditPages.title,
        metaDescription: auditPages.metaDescription,
        h1Count: auditPages.h1Count,
        wordCount: auditPages.wordCount,
        imagesTotal: auditPages.imagesTotal,
        imagesMissingAlt: auditPages.imagesMissingAlt,
        responseTimeMs: auditPages.responseTimeMs,
      })
      .from(auditPages)
      .where(where)
      .orderBy(...buildPagesOrderBy(params))
      .limit(params.pageSize)
      .offset((params.page - 1) * params.pageSize),
    db.select({ total: count() }).from(auditPages).where(where),
  ]);
  return { rows, totalCount: totalRow?.total ?? 0 };
}
