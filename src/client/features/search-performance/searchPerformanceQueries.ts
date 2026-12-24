import { queryOptions } from "@tanstack/react-query";
import type { z } from "zod";
import {
  getSearchPerformanceDrops,
  getSearchPerformanceReport,
  getSearchPerformanceStriking,
  getSearchPerformanceTable,
} from "@/serverFunctions/searchPerformance";
import type {
  PositionRange,
  searchPerformanceInputSchema,
  SearchPerformanceTableDimension,
} from "@/types/schemas/search-performance";

/** Every filter the page sends: the selects plus the page/query text filters.
 *  Held as one object so each change resets pagination in one place and the
 *  report and table query keys always carry the same filters. */
export type FilterInput = Required<
  Pick<z.input<typeof searchPerformanceInputSchema>, "searchType" | "dateRange">
> &
  Omit<z.input<typeof searchPerformanceInputSchema>, "projectId">;

export type TextFilter = NonNullable<FilterInput["pageFilter"]>;

export const DEFAULT_FILTER_INPUT: FilterInput = {
  searchType: "web",
  dateRange: "last_28_days",
  scope: "overall",
};

export function reportQueryOptions(
  projectId: string,
  filterInput: FilterInput,
) {
  return queryOptions({
    queryKey: ["searchPerformance", projectId, filterInput],
    queryFn: () =>
      getSearchPerformanceReport({ data: { projectId, ...filterInput } }),
  });
}

// Under the report's key, so connecting or disconnecting Search Console
// refreshes both.
export function strikingQueryOptions(
  projectId: string,
  positionRange: PositionRange,
  filterInput: FilterInput,
) {
  return queryOptions({
    queryKey: [
      "searchPerformance",
      projectId,
      "striking",
      positionRange,
      filterInput,
    ],
    queryFn: () =>
      getSearchPerformanceStriking({
        data: { projectId, ...filterInput, ...positionRange },
      }),
  });
}

// Single source for the paginated table query, shared by the live query and the
// warm-on-connect prefetch so their key + fn can never drift apart.
export function tableQueryOptions(
  projectId: string,
  dimension: SearchPerformanceTableDimension,
  page: number,
  pageSize: number,
  filterInput: FilterInput,
) {
  return queryOptions({
    queryKey: [
      "searchPerformanceTable",
      projectId,
      dimension,
      page,
      pageSize,
      filterInput,
    ],
    queryFn: () =>
      getSearchPerformanceTable({
        data: { projectId, dimension, page, pageSize, ...filterInput },
      }),
  });
}

export function dropsQueryOptions(
  projectId: string,
  dimension: SearchPerformanceTableDimension,
  filterInput: FilterInput,
) {
  return queryOptions({
    queryKey: ["searchPerformance", projectId, "drops", dimension, filterInput],
    queryFn: () =>
      getSearchPerformanceDrops({
        data: { projectId, dimension, ...filterInput },
      }),
  });
}
