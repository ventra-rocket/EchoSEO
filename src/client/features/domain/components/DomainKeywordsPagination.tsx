import { ChevronLeft, ChevronRight } from "lucide-react";
import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { useIntl } from "react-intl";
import { DOMAIN_KEYWORDS_PAGE_SIZES } from "@/types/schemas/domain";
import { buttonClass } from "@/client/ui/button";
import { Select } from "@/client/ui/select";
import { Spinner } from "@/client/ui/spinner";

type Props = {
  page: number;
  pageSize: number;
  totalCount: number | null;
  hasNextPage: boolean;
  isLoading: boolean;
  onPageChange: (nextPage: number) => void;
  onPageSizeChange: (nextPageSize: number) => void;
};

export function DomainKeywordsPagination({
  page,
  pageSize,
  totalCount,
  hasNextPage,
  isLoading,
  onPageChange,
  onPageSizeChange,
}: Props) {
  const intl = useIntl();
  const totalPages =
    totalCount != null ? Math.max(1, Math.ceil(totalCount / pageSize)) : null;
  const canGoPrev = page > 1;
  // Not derived from totalCount: a provider's total can overshoot the rows it
  // returns, and hasNextPage already accounts for that.
  const canGoNext = hasNextPage;
  const start = (page - 1) * pageSize + 1;
  const rangeLabel =
    totalCount == null
      ? intl.formatMessage(
          { id: "domainTables.pagination.rangeNoTotal" },
          { start, end: start + pageSize - 1 },
        )
      : totalCount === 0
        ? intl.formatNumber(0)
        : intl.formatMessage(
            { id: "common.table.rangeWithTotal" },
            {
              start,
              end: Math.min(totalCount, start + pageSize - 1),
              total: totalCount,
            },
          );

  return (
    <div className="flex flex-col gap-3 border-t border-border px-5 py-3 text-[13px] text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-2 tabular-nums">
        <span>{rangeLabel}</span>
        {isLoading ? <Spinner className="size-3.5" label="" /> : null}
      </div>

      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 max-sm:justify-between">
        <label className="flex items-center gap-2">
          <span className="whitespace-nowrap">
            {intl.formatMessage({ id: "common.table.rowsPerPage" })}
          </span>
          <Select
            size="sm"
            className="w-18"
            value={pageSize}
            options={DOMAIN_KEYWORDS_PAGE_SIZES.map(String)}
            onChange={(event) => onPageSizeChange(Number(event.target.value))}
          />
        </label>

        <div className="flex items-center gap-2">
          <span className="whitespace-nowrap tabular-nums">
            {totalPages != null
              ? intl.formatMessage(
                  { id: "common.table.pageOf" },
                  { page, totalPages },
                )
              : intl.formatMessage({ id: "common.table.page" }, { page })}
          </span>
          <div className="flex items-center gap-1">
            <PageLink
              page={page - 1}
              disabled={!canGoPrev || isLoading}
              onPageChange={onPageChange}
              label={intl.formatMessage({ id: "common.table.previousPage" })}
            >
              <ChevronLeft />
            </PageLink>
            <PageLink
              page={page + 1}
              disabled={!canGoNext || isLoading}
              onPageChange={onPageChange}
              label={intl.formatMessage({ id: "common.table.nextPage" })}
            >
              <ChevronRight />
            </PageLink>
          </div>
        </div>
      </div>
    </div>
  );
}

function PageLink({
  page,
  disabled,
  label,
  children,
  onPageChange,
}: {
  page: number;
  disabled: boolean;
  label: string;
  children: ReactNode;
  onPageChange: (nextPage: number) => void;
}) {
  return (
    <Link
      from="/p/$projectId/domain"
      to="/p/$projectId/domain"
      search={(prev) => ({
        ...prev,
        page: page === 1 ? undefined : page,
      })}
      aria-label={label}
      aria-disabled={disabled}
      className={buttonClass(
        "ghost",
        "md",
        true,
        disabled ? "pointer-events-none opacity-40" : undefined,
      )}
      onClick={(event) => {
        if (disabled) {
          event.preventDefault();
          return;
        }
        if (
          event.metaKey ||
          event.ctrlKey ||
          event.shiftKey ||
          event.altKey ||
          event.button !== 0
        ) {
          return;
        }
        event.preventDefault();
        onPageChange(page);
      }}
    >
      {children}
    </Link>
  );
}
