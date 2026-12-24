import type { IntlShape } from "react-intl";
import { type ColumnDef, createColumnHelper } from "@tanstack/react-table";
import { ExternalLink } from "lucide-react";
import { SortableHeader } from "@/client/components/table/SortableHeader";
import {
  EmptyCell,
  extractPathname,
  HttpStatusBadge,
} from "@/client/features/audit/shared";
import { safeHttpUrl } from "@/lib/safe-url";
import { type PageRow } from "@/client/features/audit/results/AuditResultsTableFilterLogic";
import {
  numericNullsLast,
  stringNullsLast,
} from "@/client/components/table/nullSafeSort";

const pageColumnHelper = createColumnHelper<PageRow>();

const NUMERIC = { cellClassName: "text-right tabular-nums whitespace-nowrap" };

/**
 * A URL the crawler read off a customer's site, so third-party input. A
 * `javascript:` URL that reached `href` would be clickable from inside an
 * authenticated session, so anything that is not http(s) renders as plain text
 * instead of a link.
 */
function CrawledUrlCell({ url }: { url: string }) {
  const safeUrl = safeHttpUrl(url);

  if (!safeUrl) {
    return (
      <span className="text-muted-foreground" title={url}>
        {extractPathname(url)}
      </span>
    );
  }

  return (
    <a
      href={safeUrl}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex max-w-full items-center gap-1 font-medium hover:underline"
      title={url}
    >
      <span className="truncate">{extractPathname(url)}</span>
      <ExternalLink className="size-3 shrink-0 text-muted-foreground" />
    </a>
  );
}

export function buildPagesColumns(intl: IntlShape): ColumnDef<PageRow>[] {
  return [
    pageColumnHelper.accessor("url", {
      header: ({ column }) => (
        <SortableHeader
          column={column}
          label={intl.formatMessage({ id: "audit.results.columns.url" })}
        />
      ),
      cell: ({ getValue }) => <CrawledUrlCell url={getValue()} />,
      meta: { cellClassName: "min-w-40 max-w-[260px] truncate" },
    }),
    pageColumnHelper.accessor("statusCode", {
      header: ({ column }) => (
        <SortableHeader
          column={column}
          label={intl.formatMessage({ id: "audit.results.columns.status" })}
        />
      ),
      cell: ({ getValue }) => <HttpStatusBadge code={getValue()} />,
      sortingFn: numericNullsLast,
    }),
    pageColumnHelper.accessor("title", {
      header: ({ column }) => (
        <SortableHeader
          column={column}
          label={intl.formatMessage({ id: "audit.results.columns.title" })}
        />
      ),
      cell: ({ getValue }) => {
        const title = getValue();
        return title ? (
          <span title={title}>{title}</span>
        ) : (
          <span className="text-red-700 dark:text-red-300">
            {intl.formatMessage({
              id: "audit.results.pagesTable.missingTitle",
            })}
          </span>
        );
      },
      sortingFn: stringNullsLast,
      meta: { cellClassName: "min-w-48 max-w-[320px] truncate" },
    }),
    pageColumnHelper.accessor("h1Count", {
      header: ({ column }) => (
        <SortableHeader
          column={column}
          label={intl.formatMessage({ id: "audit.results.columns.h1" })}
          align="right"
        />
      ),
      meta: NUMERIC,
    }),
    pageColumnHelper.accessor("wordCount", {
      header: ({ column }) => (
        <SortableHeader
          column={column}
          label={intl.formatMessage({ id: "audit.results.columns.words" })}
          align="right"
        />
      ),
      meta: NUMERIC,
    }),
    pageColumnHelper.display({
      id: "images",
      header: ({ column }) => (
        <SortableHeader
          column={column}
          label={intl.formatMessage({ id: "audit.results.columns.images" })}
          align="right"
        />
      ),
      meta: NUMERIC,
      cell: ({ row }) =>
        row.original.imagesMissingAlt > 0 ? (
          <span className="text-amber-700 dark:text-amber-300">
            {row.original.imagesMissingAlt}/{row.original.imagesTotal}
          </span>
        ) : (
          row.original.imagesTotal
        ),
      enableSorting: true,
      sortingFn: (left, right) =>
        left.original.imagesMissingAlt - right.original.imagesMissingAlt ||
        left.original.imagesTotal - right.original.imagesTotal,
    }),
    pageColumnHelper.accessor("responseTimeMs", {
      header: ({ column }) => (
        <SortableHeader
          column={column}
          label={intl.formatMessage({ id: "audit.results.columns.speed" })}
          align="right"
        />
      ),
      meta: NUMERIC,
      cell: ({ getValue }) => {
        const value = getValue();
        return value ? <>{value}ms</> : <EmptyCell />;
      },
      sortingFn: numericNullsLast,
    }),
  ];
}
