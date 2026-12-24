import type { ComponentProps } from "react";
import { CalendarDays, SlidersHorizontal, Table } from "lucide-react";
import { FormattedMessage, useIntl } from "react-intl";
import { Badge } from "@/client/ui/badge";
import { Button } from "@/client/ui/button";
import { cn } from "@/client/ui/lib/utils";
import { Progress } from "@/client/ui/progress";
import { SegmentedControl } from "@/client/ui/segmented-control";
import { ExportMenu, MoreMenu } from "./ToolbarMenus";

export function RankTrackingTableToolbar({
  showFilters,
  onToggleFilters,
  activeFilterCount,
  viewMode,
  onViewModeChange,
  historyAvailable,
  exportMenu,
  moreMenu,
}: {
  showFilters: boolean;
  onToggleFilters: () => void;
  activeFilterCount: number;
  viewMode: "table" | "history";
  onViewModeChange: (v: "table" | "history") => void;
  historyAvailable: boolean;
  exportMenu: ComponentProps<typeof ExportMenu>;
  moreMenu: ComponentProps<typeof MoreMenu>;
}) {
  const intl = useIntl();
  return (
    <div className="-my-1 flex flex-wrap items-center gap-1 sm:gap-1.5">
      {/* History needs at least two checks to compare; until then the toggle
          would only offer a worse copy of the Latest table. */}
      {historyAvailable && (
        <SegmentedControl
          className="sm:mr-1"
          aria-label={intl.formatMessage({ id: "rank.table.toolbar.view" })}
          options={[
            {
              value: "table",
              icon: <Table />,
              label: intl.formatMessage({ id: "rank.table.toolbar.latest" }),
            },
            {
              value: "history",
              icon: <CalendarDays />,
              label: intl.formatMessage({ id: "rank.table.toolbar.history" }),
            },
          ]}
          value={viewMode}
          onValueChange={(value) =>
            onViewModeChange(value === "history" ? "history" : "table")
          }
        />
      )}
      <Button
        variant="ghost"
        icon={<SlidersHorizontal />}
        iconRight={
          activeFilterCount > 0 ? (
            <Badge size="sm" className="bg-primary/12 text-primary">
              {intl.formatNumber(activeFilterCount)}
            </Badge>
          ) : undefined
        }
        className={cn("max-sm:px-2", showFilters && "bg-muted text-foreground")}
        aria-expanded={showFilters}
        onClick={onToggleFilters}
        title={intl.formatMessage({
          id: "rank.table.toolbar.filtersToggleTooltip",
        })}
      >
        <span className="max-sm:sr-only">
          <FormattedMessage id="rank.table.toolbar.filters" />
        </span>
      </Button>
      <ExportMenu {...exportMenu} />
      <MoreMenu {...moreMenu} />
    </div>
  );
}

/** How far the check that is running has got. */
export function RankRunProgress({
  run,
}: {
  run: { status: string; keywordsChecked: number; keywordsTotal: number };
}) {
  const intl = useIntl();
  return (
    <div className="border-b border-border px-5 py-3">
      <Progress
        value={run.keywordsChecked}
        max={run.keywordsTotal}
        // The total is not known until the run has read its keywords.
        indeterminate={run.keywordsTotal === 0}
        valueLabel="top"
        format={(checked) =>
          `${intl.formatNumber(checked)}/${intl.formatNumber(run.keywordsTotal)}`
        }
        label={
          run.status === "pending"
            ? intl.formatMessage({ id: "rank.table.toolbar.preparing" })
            : intl.formatMessage(
                { id: "rank.table.toolbar.gettingRankings" },
                { total: run.keywordsTotal },
              )
        }
      />
    </div>
  );
}
