import { SearchX, SlidersHorizontal } from "lucide-react";
import { useIntl } from "react-intl";
import { Badge } from "@/client/ui/badge";
import { Button } from "@/client/ui/button";
import { Empty } from "@/client/ui/empty";

export { PagesFilterBar } from "@/client/features/audit/results/PagesFilterBar";
export { PerformanceFilterBar } from "@/client/features/audit/results/PerformanceFilterBar";

export function EmptyTableMessage({ label }: { label: string }) {
  return <Empty size="sm" role="status" icon={<SearchX />} title={label} />;
}

export function TableFilterToggle({
  showFilters,
  onToggle,
  activeFilterCount,
  resultCount,
  totalCount,
}: {
  showFilters: boolean;
  onToggle: () => void;
  activeFilterCount: number;
  resultCount: number;
  totalCount: number;
}) {
  const intl = useIntl();
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-2.5">
      <Button
        variant="ghost"
        size="sm"
        className={showFilters ? "-ml-3 bg-muted text-foreground" : "-ml-3"}
        icon={<SlidersHorizontal />}
        iconRight={
          activeFilterCount > 0 ? (
            <Badge size="sm" tone="info">
              {activeFilterCount}
            </Badge>
          ) : null
        }
        aria-expanded={showFilters}
        title={intl.formatMessage({
          id: "audit.results.filters.toggleTitle",
        })}
        onClick={onToggle}
      >
        {intl.formatMessage({ id: "audit.results.filters.toggleLabel" })}
      </Button>
      <span className="text-[13px] text-muted-foreground tabular-nums">
        {intl.formatMessage(
          { id: "audit.results.filters.resultCount" },
          { result: resultCount, total: totalCount },
        )}
      </span>
    </div>
  );
}

export function countActiveFilters<TFilters extends Record<string, string>>(
  filters: TFilters,
  emptyFilters: TFilters,
) {
  return Object.keys(filters).reduce((count, key) => {
    const filterKey = key as keyof TFilters;
    return filters[filterKey] !== emptyFilters[filterKey] ? count + 1 : count;
  }, 0);
}
