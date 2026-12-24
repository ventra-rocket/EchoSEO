import type { IntlShape } from "react-intl";
import type { MessageId } from "@/client/i18n/messages";
import { type ColumnDef, createColumnHelper } from "@tanstack/react-table";
import { Link } from "@tanstack/react-router";
import { SortableHeader } from "@/client/components/table/SortableHeader";
import {
  EmptyCell,
  LighthouseScoreBadge,
} from "@/client/features/audit/shared";
import { Badge } from "@/client/ui/badge";
import { buttonClass } from "@/client/ui/button";
import {
  isLighthouseFailure,
  type PerformanceRowData,
} from "@/client/features/audit/results/AuditResultsTableFilterLogic";
import {
  numericNullsLast,
  stringNullsLast,
} from "@/client/components/table/nullSafeSort";

const performanceColumnHelper = createColumnHelper<PerformanceRowData>();

const NUMERIC = { cellClassName: "text-right tabular-nums whitespace-nowrap" };

/** The raw "desktop"/"mobile" strategy value is Lighthouse's own device id,
 * not UI copy — map it through the same labels the device filter already
 * uses rather than rendering the English enum value verbatim. */
const DEVICE_LABEL_ID: Record<"desktop" | "mobile", MessageId> = {
  desktop: "audit.results.filters.option.desktop",
  mobile: "audit.results.filters.option.mobile",
};

export function buildPerformanceColumns({
  auditId,
  projectId,
  intl,
}: {
  auditId: string;
  projectId: string;
  intl: IntlShape;
}): ColumnDef<PerformanceRowData>[] {
  return [
    performanceColumnHelper.accessor("pagePath", {
      header: ({ column }) => (
        <SortableHeader
          column={column}
          label={intl.formatMessage({ id: "audit.results.columns.url" })}
        />
      ),
      cell: ({ getValue }) => <>{getValue() ?? "-"}</>,
      sortingFn: stringNullsLast,
      meta: { cellClassName: "min-w-40 max-w-[260px] truncate font-medium" },
    }),
    performanceColumnHelper.accessor("strategy", {
      header: ({ column }) => (
        <SortableHeader
          column={column}
          label={intl.formatMessage({ id: "audit.results.columns.device" })}
        />
      ),
      cell: ({ getValue }) => (
        <>{intl.formatMessage({ id: DEVICE_LABEL_ID[getValue()] })}</>
      ),
    }),
    performanceColumnHelper.display({
      id: "status",
      header: ({ column }) => (
        <SortableHeader
          column={column}
          label={intl.formatMessage({ id: "audit.results.columns.status" })}
        />
      ),
      cell: ({ row }) => {
        const isFailed = isLighthouseFailure(row.original);
        const failureMessage =
          row.original.errorMessage ??
          intl.formatMessage({
            id: "audit.results.performanceTable.defaultFailureMessage",
          });
        return isFailed ? (
          <Badge tone="danger" title={failureMessage}>
            {intl.formatMessage({
              id: "audit.results.performanceTable.failed",
            })}
          </Badge>
        ) : (
          <Badge tone="success">
            {intl.formatMessage({ id: "audit.results.performanceTable.ok" })}
          </Badge>
        );
      },
      enableSorting: true,
      sortingFn: (left, right) =>
        Number(isLighthouseFailure(left.original)) -
        Number(isLighthouseFailure(right.original)),
    }),
    performanceColumnHelper.accessor("performanceScore", {
      header: ({ column }) => (
        <SortableHeader
          column={column}
          label={intl.formatMessage({ id: "audit.results.columns.perf" })}
        />
      ),
      cell: ({ getValue }) => <LighthouseScoreBadge score={getValue()} />,
      sortingFn: numericNullsLast,
    }),
    performanceColumnHelper.accessor("accessibilityScore", {
      header: ({ column }) => (
        <SortableHeader
          column={column}
          label={intl.formatMessage({ id: "audit.results.columns.a11y" })}
        />
      ),
      cell: ({ getValue }) => <LighthouseScoreBadge score={getValue()} />,
      sortingFn: numericNullsLast,
    }),
    performanceColumnHelper.accessor("seoScore", {
      header: ({ column }) => (
        <SortableHeader
          column={column}
          label={intl.formatMessage({ id: "audit.results.columns.seo" })}
        />
      ),
      cell: ({ getValue }) => <LighthouseScoreBadge score={getValue()} />,
      sortingFn: numericNullsLast,
    }),
    performanceColumnHelper.accessor("lcpMs", {
      header: ({ column }) => (
        <SortableHeader
          column={column}
          label={intl.formatMessage({ id: "audit.results.columns.lcp" })}
          align="right"
        />
      ),
      meta: NUMERIC,
      cell: ({ getValue }) => {
        const value = getValue();
        return value ? <>{(value / 1000).toFixed(1)}s</> : <EmptyCell />;
      },
      sortingFn: numericNullsLast,
    }),
    performanceColumnHelper.accessor("cls", {
      header: ({ column }) => (
        <SortableHeader
          column={column}
          label={intl.formatMessage({ id: "audit.results.columns.cls" })}
          align="right"
        />
      ),
      meta: NUMERIC,
      cell: ({ getValue }) => {
        const value = getValue();
        return value != null ? <>{value.toFixed(3)}</> : <EmptyCell />;
      },
      sortingFn: numericNullsLast,
    }),
    performanceColumnHelper.accessor("inpMs", {
      header: ({ column }) => (
        <SortableHeader
          column={column}
          label={intl.formatMessage({ id: "audit.results.columns.inp" })}
          align="right"
        />
      ),
      meta: NUMERIC,
      cell: ({ getValue }) => {
        const value = getValue();
        return value ? <>{Math.round(value)}ms</> : <EmptyCell />;
      },
      sortingFn: numericNullsLast,
    }),
    performanceColumnHelper.accessor("ttfbMs", {
      header: ({ column }) => (
        <SortableHeader
          column={column}
          label={intl.formatMessage({ id: "audit.results.columns.ttfb" })}
          align="right"
        />
      ),
      meta: NUMERIC,
      cell: ({ getValue }) => {
        const value = getValue();
        return value ? <>{Math.round(value)}ms</> : <EmptyCell />;
      },
      sortingFn: numericNullsLast,
    }),
    performanceColumnHelper.display({
      id: "issues",
      header: () => intl.formatMessage({ id: "audit.results.columns.issues" }),
      cell: ({ row }) =>
        row.original.r2Key && !isLighthouseFailure(row.original) ? (
          <Link
            className={buttonClass("secondary", "sm")}
            to="/p/$projectId/audit/issues/$resultId"
            params={{ projectId, resultId: row.original.id }}
            search={{ auditId, category: "performance" }}
          >
            {intl.formatMessage({
              id: "audit.results.performanceTable.viewIssues",
            })}
          </Link>
        ) : (
          <EmptyCell />
        ),
    }),
  ];
}
