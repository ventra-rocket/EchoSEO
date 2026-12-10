import type {
  AuditPagesPage,
  AuditResultsData,
} from "@/client/features/audit/results/types";
import { getAuditPages } from "@/serverFunctions/audit";
import { AUDIT_PAGES_MAX_PAGE_SIZE } from "@/types/schemas/audit";

type ExportPage = AuditPagesPage["rows"][number];

/**
 * Every crawled page, read through the same paged endpoint as the table in
 * `AUDIT_PAGES_MAX_PAGE_SIZE` chunks, so neither the Worker nor the results
 * view ever holds a 5,000-page crawl in one response.
 */
export async function fetchAllAuditPages(
  projectId: string,
  auditId: string,
): Promise<ExportPage[]> {
  const pages: ExportPage[] = [];
  for (let page = 1; ; page += 1) {
    const result = await getAuditPages({
      data: {
        projectId,
        auditId,
        page,
        pageSize: AUDIT_PAGES_MAX_PAGE_SIZE,
        sort: "url",
        order: "asc",
      },
    });
    pages.push(...result.rows);
    if (
      result.rows.length < AUDIT_PAGES_MAX_PAGE_SIZE ||
      pages.length >= result.totalCount
    ) {
      return pages;
    }
  }
}
import { buildCsv, type CsvValue, downloadCsv } from "@/client/lib/csv";
import { downloadFile } from "@/client/lib/download";
import { exportTableToSheets } from "@/client/lib/exportToSheets";

const PAGES_HEADERS = [
  "URL",
  "Status",
  "Title",
  "H1",
  "Words",
  "Images",
  "Missing Alt",
  "Response Time (ms)",
];

function pagesRows(pages: ExportPage[]): CsvValue[][] {
  return pages.map((page) => [
    page.url,
    page.statusCode,
    page.title ?? "",
    page.h1Count,
    page.wordCount,
    page.imagesTotal,
    page.imagesMissingAlt,
    page.responseTimeMs,
  ]);
}

const PERFORMANCE_HEADERS = [
  "URL",
  "Device",
  "Performance",
  "Accessibility",
  "SEO",
  "LCP (ms)",
  "CLS",
  "INP (ms)",
  "TTFB (ms)",
];

function performanceRows(
  lighthouse: AuditResultsData["lighthouse"],
): CsvValue[][] {
  return lighthouse.map((result) => {
    return [
      result.pageUrl ?? "",
      result.strategy,
      result.performanceScore,
      result.accessibilityScore,
      result.seoScore,
      result.lcpMs,
      result.cls,
      result.inpMs,
      result.ttfbMs,
    ];
  });
}

export function exportPages(
  pages: ExportPage[],
  format: "csv" | "json" | "sheets",
) {
  if (format === "json") {
    const rows = pages.map((page) => ({
      url: page.url,
      statusCode: page.statusCode,
      title: page.title ?? "",
      h1Count: page.h1Count,
      wordCount: page.wordCount,
      imagesTotal: page.imagesTotal,
      imagesMissingAlt: page.imagesMissingAlt,
      responseTimeMs: page.responseTimeMs,
    }));
    downloadFile(
      JSON.stringify(rows, null, 2),
      "audit-pages.json",
      "application/json",
    );
    return;
  }

  if (format === "sheets") {
    void exportTableToSheets({
      headers: PAGES_HEADERS,
      rows: pagesRows(pages),
      feature: "audit_pages",
    });
    return;
  }

  downloadCsv("audit-pages.csv", buildCsv(PAGES_HEADERS, pagesRows(pages)));
}

export function exportPerformance(
  lighthouse: AuditResultsData["lighthouse"],
  format: "csv" | "json" | "sheets",
) {
  if (format === "json") {
    const rows = lighthouse.map((result) => {
      return {
        url: result.pageUrl ?? "",
        strategy: result.strategy,
        performance: result.performanceScore,
        accessibility: result.accessibilityScore,
        seo: result.seoScore,
        lcpMs: result.lcpMs,
        cls: result.cls,
        inpMs: result.inpMs,
        ttfbMs: result.ttfbMs,
      };
    });
    downloadFile(
      JSON.stringify(rows, null, 2),
      "audit-performance.json",
      "application/json",
    );
    return;
  }

  const rows = performanceRows(lighthouse);

  if (format === "sheets") {
    void exportTableToSheets({
      headers: PERFORMANCE_HEADERS,
      rows,
      feature: "audit_performance",
    });
    return;
  }

  downloadCsv("audit-performance.csv", buildCsv(PERFORMANCE_HEADERS, rows));
}
