import type { ReactNode } from "react";
import { useIntl } from "react-intl";
import { QueryErrorAlert } from "@/client/components/QueryErrorAlert";
import { TableExportMenu } from "@/client/components/table/TableBulkActionBar";
import { FilterToggleButton } from "@/client/features/domain/components/FilterToggleButton";
import { TableLoadingRows } from "@/client/features/domain/components/TableLoadingRows";
import type { DomainTableExportAction } from "@/client/features/domain/components/useDomainExportActions";
import { getLocalizedErrorMessage } from "@/client/lib/error-messages";
import { buttonClass } from "@/client/ui/button";
import { cn } from "@/client/ui/lib/utils";

type Props = {
  showFilters: boolean;
  onToggleFilters: () => void;
  activeFilterCount: number;
  /** Pre-formatted "N keywords" / "N pages" summary; the caller owns the
   * pluralization since only it knows which noun applies. */
  resultSummary: ReactNode;
  exportActions: DomainTableExportAction[];
  filterPanel?: ReactNode;
  isLoading: boolean;
  showTableLoading: boolean;
  /** Set when the rows could not be loaded, so that is not shown as "no rows". */
  error: unknown;
  onRetry: () => void;
  children: ReactNode;
  pagination: ReactNode;
};

export function DomainTableTabSurface({
  showFilters,
  onToggleFilters,
  activeFilterCount,
  resultSummary,
  exportActions,
  filterPanel,
  isLoading,
  showTableLoading,
  error,
  onRetry,
  children,
  pagination,
}: Props) {
  const intl = useIntl();
  return (
    <>
      <div className="flex flex-wrap items-center gap-2 border-b border-border px-3 py-2">
        <FilterToggleButton
          label={intl.formatMessage({
            id: "domainTables.toolbar.filtersLabel",
          })}
          title={intl.formatMessage({
            id: "domainTables.toolbar.toggleFiltersTitle",
          })}
          open={showFilters}
          activeCount={activeFilterCount}
          onToggle={onToggleFilters}
        />
        {error ? null : (
          <span className="text-[13px] text-muted-foreground tabular-nums">
            {resultSummary}
          </span>
        )}
        <div className="flex-1" />
        <TableExportMenu
          actions={exportActions}
          buttonClassName={buttonClass("ghost")}
        />
      </div>

      {filterPanel}

      {showTableLoading ? (
        <TableLoadingRows />
      ) : error ? (
        <div className="p-5">
          <QueryErrorAlert
            message={getLocalizedErrorMessage(
              intl,
              error,
              intl.formatMessage({ id: "common.error.default" }),
            )}
            onRetry={onRetry}
            isRetrying={isLoading}
          />
        </div>
      ) : (
        <div className={cn("transition-opacity", isLoading && "opacity-60")}>
          {children}
        </div>
      )}

      {pagination}
    </>
  );
}
