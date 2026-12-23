import { useMemo, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { ExternalLink } from "lucide-react";
import { FormattedMessage, useIntl } from "react-intl";
import {
  AppDataTable,
  useAppTable,
} from "@/client/components/table/AppDataTable";
import { SortableHeader } from "@/client/components/table/SortableHeader";
import { TablePagination } from "@/client/components/table/TablePagination";
import type { LinkProfile } from "@/shared/link-profile";

const PAGE_SIZES = [50, 100, 200] as const;

type LinkingDomain = LinkProfile["referrers"][number];

export function LinkingDomainsTable({
  domains,
  onLookup,
}: {
  domains: LinkingDomain[];
  onLookup: (domain: string) => void;
}) {
  const intl = useIntl();
  const [filter, setFilter] = useState("");
  const visible = useMemo(() => {
    const text = filter.trim().toLowerCase();
    return text
      ? domains.filter((entry) => entry.domain.includes(text))
      : domains;
  }, [domains, filter]);

  const columns = useMemo<ColumnDef<LinkingDomain>[]>(
    () => [
      {
        accessorKey: "domain",
        header: ({ column }) => (
          <SortableHeader
            column={column}
            label={intl.formatMessage({ id: "linkIndex.column.domain" })}
          />
        ),
        cell: ({ row: { original } }) => (
          <span className="flex items-center gap-1">
            <button
              type="button"
              className="link link-hover break-all text-left"
              title={intl.formatMessage(
                { id: "linkIndex.lookup" },
                { domain: original.domain },
              )}
              onClick={() => onLookup(original.domain)}
            >
              {original.domain}
            </button>
            <a
              href={`https://${original.domain}`}
              target="_blank"
              rel="noreferrer nofollow"
              className="btn btn-ghost btn-xs btn-square"
              aria-label={intl.formatMessage(
                { id: "linkIndex.open" },
                { domain: original.domain },
              )}
            >
              <ExternalLink className="size-3.5" />
            </a>
          </span>
        ),
      },
      {
        accessorKey: "authority",
        sortDescFirst: true,
        header: ({ column }) => (
          <SortableHeader
            column={column}
            label={intl.formatMessage({ id: "linkIndex.authority" })}
            align="right"
          />
        ),
        cell: ({ row: { original } }) => intl.formatNumber(original.authority),
        meta: {
          headerClassName: "text-right",
          cellClassName: "text-right tabular-nums",
        },
      },
    ],
    [intl, onLookup],
  );
  const table = useAppTable({
    data: visible,
    columns,
    withSorting: true,
    withPagination: true,
    getRowId: (entry) => entry.domain,
    initialState: { pagination: { pageIndex: 0, pageSize: PAGE_SIZES[0] } },
  });
  const pagination = table.getState().pagination;
  const filterLabel = intl.formatMessage({ id: "linkIndex.filter" });

  return (
    <div className="flex flex-col gap-2">
      <input
        type="search"
        className="input input-bordered input-sm w-full sm:w-72"
        value={filter}
        placeholder={filterLabel}
        aria-label={filterLabel}
        onChange={(event) => setFilter(event.target.value)}
      />
      <AppDataTable
        table={table}
        className="table table-sm"
        empty={
          <p className="p-6 text-sm text-base-content/70">
            <FormattedMessage id="linkIndex.noRows" />
          </p>
        }
      />
      <TablePagination
        page={pagination.pageIndex + 1}
        pageSize={pagination.pageSize}
        pageSizes={PAGE_SIZES}
        totalCount={visible.length}
        hasNextPage={table.getCanNextPage()}
        isLoading={false}
        onPageChange={(page) => table.setPageIndex(page - 1)}
        onPageSizeChange={(size) => table.setPageSize(size)}
      />
    </div>
  );
}
