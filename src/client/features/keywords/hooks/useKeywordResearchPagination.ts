import { useEffect, useMemo, useState } from "react";

export const KEYWORD_RESEARCH_PAGE_SIZES = [50, 100, 300, 500] as const;
const DEFAULT_KEYWORD_RESEARCH_PAGE_SIZE = 50;
const KEYWORD_RESEARCH_PAGE_SIZE_STORAGE_KEY =
  "keyword-research-table-page-size";

type KeywordResearchPageSize = (typeof KEYWORD_RESEARCH_PAGE_SIZES)[number];

export function useKeywordResearchPagination<Row extends { keyword: string }>(
  rows: Row[],
) {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<KeywordResearchPageSize>(() =>
    getStoredKeywordResearchPageSize(),
  );
  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));

  useEffect(() => {
    setPage(1);
  }, [rows]);

  useEffect(() => {
    setPage((current) => Math.min(current, totalPages));
  }, [totalPages]);

  const pageRows = useMemo(() => {
    const start = (page - 1) * pageSize;
    return rows.slice(start, start + pageSize);
  }, [page, pageSize, rows]);

  return {
    page,
    pageSize,
    pageRows,
    setPage,
    setPageSize: (size: number) => {
      const nextPageSize = parseKeywordResearchPageSize(size);
      setPageSize(nextPageSize);
      persistKeywordResearchPageSize(nextPageSize);
      setPage(1);
    },
    totalPages,
  };
}

function parseKeywordResearchPageSize(value: number): KeywordResearchPageSize {
  return (
    KEYWORD_RESEARCH_PAGE_SIZES.find((size) => size === value) ??
    DEFAULT_KEYWORD_RESEARCH_PAGE_SIZE
  );
}

function getStoredKeywordResearchPageSize(): KeywordResearchPageSize {
  if (typeof window === "undefined") return DEFAULT_KEYWORD_RESEARCH_PAGE_SIZE;
  try {
    const stored = window.localStorage.getItem(
      KEYWORD_RESEARCH_PAGE_SIZE_STORAGE_KEY,
    );
    return parseKeywordResearchPageSize(Number(stored));
  } catch {
    return DEFAULT_KEYWORD_RESEARCH_PAGE_SIZE;
  }
}

function persistKeywordResearchPageSize(pageSize: KeywordResearchPageSize) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      KEYWORD_RESEARCH_PAGE_SIZE_STORAGE_KEY,
      String(pageSize),
    );
  } catch {
    // localStorage can be unavailable; keep the in-memory selection working.
  }
}
