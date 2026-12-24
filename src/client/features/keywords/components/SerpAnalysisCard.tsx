import { ChevronLeft, ChevronRight, ListOrdered } from "lucide-react";
import { useIntl } from "react-intl";
import { ExportToSheetsButton } from "@/client/components/table/ExportToSheetsButton";
import { DataforseoKeyMissingState } from "@/client/features/access-gate/DataforseoKeyMissingState";
import { Alert } from "@/client/ui/alert";
import { Button } from "@/client/ui/button";
import { Empty } from "@/client/ui/empty";
import { Skeleton } from "@/client/ui/skeleton";
import type { SerpResultItem } from "@/types/keywords";

/** Google's results for a keyword. Fills a flush section edge to edge. */
export function SerpAnalysisCard({
  items,
  keyword,
  loading,
  loadingMore = false,
  canLoadMore = false,
  deepDepth,
  error,
  onRetry,
  deepFetchFailed = false,
  page,
  pageSize,
  onPageChange,
  seoKeyMissing,
}: {
  items: SerpResultItem[];
  keyword?: string | null;
  loading: boolean;
  /** A deeper snapshot is being fetched; `items` is still the shallow one. */
  loadingMore?: boolean;
  /** Paging past the loaded results can buy a deeper snapshot. */
  canLoadMore?: boolean;
  /** How many results that deeper snapshot holds. */
  deepDepth: number;
  error?: string | null;
  onRetry?: () => void;
  /** The failure was the deeper crawl, so retrying restores the shallow one. */
  deepFetchFailed?: boolean;
  page: number;
  pageSize: number;
  onPageChange: (p: number) => void;
  /** No DataForSEO key: the SERP query never fired, so neither the error nor the
   * "no details for this keyword" state can be claimed. */
  seoKeyMissing: boolean;
}) {
  const intl = useIntl();
  const totalPages = Math.ceil(items.length / pageSize);
  const pageItems = items.slice(page * pageSize, (page + 1) * pageSize);

  if (seoKeyMissing) {
    return (
      <div className="p-5">
        <DataforseoKeyMissingState />
      </div>
    );
  }
  if (loading) return <SerpAnalysisLoadingState />;
  if (error) {
    return (
      <div className="p-5">
        <Alert
          tone="danger"
          action={
            onRetry
              ? {
                  label: intl.formatMessage({
                    id: deepFetchFailed
                      ? "keywordUi.serp.showShallow"
                      : "common.action.retry",
                  }),
                  onClick: onRetry,
                }
              : undefined
          }
        >
          {error}
        </Alert>
      </div>
    );
  }
  if (items.length === 0) {
    return (
      <Empty
        size="sm"
        icon={<ListOrdered />}
        title={intl.formatMessage({ id: "keywordUi.serp.empty.title" })}
        description={
          keyword
            ? intl.formatMessage({ id: "keywordUi.serp.empty.hint" })
            : undefined
        }
      />
    );
  }

  return (
    <>
      <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-2 text-[13px] text-muted-foreground">
        {intl.formatMessage(
          { id: "keywordUi.serp.resultCount" },
          { count: items.length },
        )}
        <ExportToSheetsButton
          className="-mr-2"
          headers={["Rank", "Title", "URL", "Domain"]}
          rows={items.map((item) => [
            item.rank,
            item.title ?? "",
            item.url,
            item.domain,
          ])}
          feature="serp_analysis"
        />
      </div>
      {pageItems.length === 0 && loadingMore ? (
        <SerpAnalysisLoadingState />
      ) : (
        <SerpResultList items={pageItems} />
      )}
      <SerpAnalysisPagination
        page={page}
        totalPages={totalPages}
        loadingMore={loadingMore}
        canLoadMore={canLoadMore}
        deepDepth={deepDepth}
        onPageChange={onPageChange}
      />
    </>
  );
}

function SerpResultList({ items }: { items: SerpResultItem[] }) {
  return (
    <ul className="divide-y divide-border">
      {items.map((item) => (
        <li key={`${item.rank}-${item.url}`}>
          <a
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            title={item.title}
            className="group flex gap-3 px-5 py-3 outline-none transition-colors hover:bg-muted/50 focus-visible:bg-muted/50"
          >
            <span className="w-6 shrink-0 text-[13px] leading-5 text-muted-foreground tabular-nums">
              {item.rank}
            </span>
            <span className="min-w-0">
              <span className="block truncate text-sm leading-5 font-medium group-hover:text-primary">
                {item.title || item.url}
              </span>
              <span className="block truncate text-[13px] text-muted-foreground">
                {item.domain}
              </span>
            </span>
          </a>
        </li>
      ))}
    </ul>
  );
}

function SerpAnalysisPagination({
  page,
  totalPages,
  loadingMore,
  canLoadMore,
  deepDepth,
  onPageChange,
}: {
  page: number;
  totalPages: number;
  loadingMore: boolean;
  canLoadMore: boolean;
  deepDepth: number;
  onPageChange: (p: number) => void;
}) {
  const intl = useIntl();

  if (totalPages <= 1 && !canLoadMore) return null;

  // Past the loaded results, "Next" stops being free paging and buys a deeper
  // crawl — say so on the button rather than spending silently.
  const nextBuysDeeperSnapshot =
    canLoadMore && !loadingMore && page >= totalPages - 1;

  return (
    <div className="flex items-center justify-between gap-3 border-t border-border px-5 py-3">
      <span className="text-[13px] text-muted-foreground tabular-nums">
        {loadingMore
          ? intl.formatMessage({ id: "keywordUi.serp.loadingMore" })
          : intl.formatMessage(
              { id: "common.table.pageOf" },
              { page: page + 1, totalPages },
            )}
      </span>
      <div className="-mr-2 flex gap-1">
        <Button
          variant="ghost"
          size="sm"
          icon={<ChevronLeft />}
          disabled={page === 0 || loadingMore}
          onClick={() => onPageChange(page - 1)}
        >
          {intl.formatMessage({ id: "keywordUi.serp.pagination.prev" })}
        </Button>
        <Button
          variant="ghost"
          size="sm"
          iconRight={<ChevronRight />}
          disabled={loadingMore || (page >= totalPages - 1 && !canLoadMore)}
          onClick={() => onPageChange(page + 1)}
        >
          {nextBuysDeeperSnapshot
            ? intl.formatMessage(
                { id: "keywordUi.serp.loadDeeper" },
                { depth: deepDepth },
              )
            : intl.formatMessage({ id: "keywordUi.serp.pagination.next" })}
        </Button>
      </div>
    </div>
  );
}

export function SerpAnalysisLoadingState() {
  return (
    <div className="divide-y divide-border" aria-busy>
      {Array.from({ length: 8 }, (_, index) => (
        <div key={index} className="flex gap-3 px-5 py-3.5">
          <Skeleton className="size-4 shrink-0" />
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton
              className="h-4"
              style={{ width: `${90 - ((index * 13) % 40)}%` }}
            />
            <Skeleton className="h-3 w-1/3" />
          </div>
        </div>
      ))}
    </div>
  );
}
