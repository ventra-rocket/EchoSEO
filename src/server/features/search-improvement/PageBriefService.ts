import { KeywordIdeasService } from "@/server/features/keyword-ideas/KeywordIdeasService";
import { GSC_MAX_ROW_LIMIT } from "@/server/features/gsc/searchAnalytics";
import {
  GscNotConnectedError,
  GscService,
  isExpectedGrantFailure,
} from "@/server/features/gsc/services/GscService";
import {
  findCompetingPages,
  findMissingQueries,
  readPage,
  type FetchedPage,
} from "@/server/features/search-improvement/pageBrief";
import {
  readBoundedText,
  safeFetch,
} from "@/server/services/seo-check/safe-fetch";
import type { PageBrief } from "@/shared/search-improvement";

const MAX_QUESTIONS = 10;

type Market = { locationCode: number; languageCode: string };

async function fetchPage(pageUrl: string): Promise<FetchedPage | null> {
  try {
    const { response, finalUrl } = await safeFetch(pageUrl);
    return {
      html: await readBoundedText(response),
      statusCode: response.status,
      finalUrl,
      robotsHeader: response.headers.get("x-robots-tag"),
    };
  } catch (error) {
    console.warn("page-brief.fetch failed:", error);
    return null;
  }
}

async function readSearchData(
  projectId: string,
  pageUrl: string,
  query: string,
) {
  const read = (dimension: "page" | "query", expression: string) =>
    GscService.getPerformance({
      projectId,
      dateRange: "last_3_months",
      dimensions: [dimension === "page" ? "query" : "page"],
      filters: [{ dimension, operator: "equals", expression }],
      rowLimit: GSC_MAX_ROW_LIMIT,
    });
  try {
    const [pageQueries, queryPages] = await Promise.all([
      read("page", pageUrl),
      read("query", query),
    ]);
    return {
      state: "ready" as const,
      pageQueries: pageQueries.rows,
      queryPages: queryPages.rows,
    };
  } catch (error) {
    const state =
      error instanceof GscNotConnectedError || isExpectedGrantFailure(error)
        ? ("not_connected" as const)
        : ("unavailable" as const);
    if (state === "unavailable") console.warn("page-brief.gsc failed:", error);
    return { state, pageQueries: [], queryPages: [] };
  }
}

async function readQuestions(
  input: { projectId: string; organizationId: string; query: string } & Market,
): Promise<string[]> {
  try {
    const { ideas } = await KeywordIdeasService.explore({
      ...input,
      seed: input.query,
      letters: false,
    });
    return ideas
      .filter((idea) => idea.group === "question")
      .slice(0, MAX_QUESTIONS)
      .map((idea) => idea.keyword);
  } catch (error) {
    console.warn("page-brief.questions failed:", error);
    return [];
  }
}

/**
 * What a page is missing for a query. Uses only free sources: the page itself,
 * the project's Search Console and Google's suggestions. Each one can fail
 * without costing the others.
 */
async function build(
  input: {
    projectId: string;
    organizationId: string;
    pageUrl: string;
    query: string;
  } & Market,
): Promise<PageBrief> {
  const { projectId, pageUrl, query } = input;
  const [fetched, search, questions] = await Promise.all([
    fetchPage(pageUrl),
    readSearchData(projectId, pageUrl, query),
    readQuestions(input),
  ]);
  const read = fetched ? readPage(pageUrl, query, fetched) : null;
  return {
    pageUrl,
    query,
    searchData: search.state,
    page: read?.page ?? null,
    missingQueries: read
      ? findMissingQueries(search.pageQueries, read.covers).filter(
          (row) => row.query !== query,
        )
      : [],
    competingPages: findCompetingPages(search.queryPages, pageUrl),
    questions,
  };
}

export const PageBriefService = { build } as const;
