import { useMemo, useState, type ReactNode } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { ExternalLink, Search, SearchX } from "lucide-react";
import { useIntl } from "react-intl";
import {
  AppDataTable,
  useAppTable,
} from "@/client/components/table/AppDataTable";
import { SortableHeader } from "@/client/components/table/SortableHeader";
import { TablePagination } from "@/client/components/table/TablePagination";
import {
  FLUSH_TABLE_CLASS,
  TABLE_LINK_CLASS,
} from "@/client/features/domain/components/tableStyles";
import { AuthorityMeter } from "@/client/features/link-index/AuthorityMeter";
import { buttonClass } from "@/client/ui/button";
import { Empty } from "@/client/ui/empty";
import { Input } from "@/client/ui/input";
import { cn } from "@/client/ui/lib/utils";
import type { LinkProfile } from "@/shared/link-profile";

const PAGE_SIZES = [50, 100, 200] as const;

type LinkingDomain = LinkProfile["referrers"][number];

export function LinkingDomainsTable({
  domains,
  note,
  onLookup,
}: {
  domains: LinkingDomain[];
  /** What to know before reading this list. */
  note: ReactNode;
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
              className={cn(
                TABLE_LINK_CLASS,
                "cursor-pointer text-left font-medium break-all",
              )}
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
              className={buttonClass("ghost", "xs", true)}
              aria-label={intl.formatMessage(
                { id: "linkIndex.open" },
                { domain: original.domain },
              )}
            >
              <ExternalLink />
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
        cell: ({ row: { original } }) => (
          <AuthorityMeter value={original.authority} />
        ),
        meta: {
          headerClassName: "text-right",
          cellClassName: "text-right",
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
    <>
      <div className="flex flex-col gap-3 border-b border-border px-5 py-3 md:flex-row-reverse md:items-center md:justify-between md:gap-8">
        <Input
          type="search"
          icon={<Search />}
          className="md:w-64 md:flex-none"
          value={filter}
          placeholder={filterLabel}
          aria-label={filterLabel}
          onChange={(event) => setFilter(event.target.value)}
        />
        <p className="max-w-3xl text-[13px] text-pretty text-muted-foreground">
          {note}
        </p>
      </div>
      <AppDataTable
        table={table}
        className={FLUSH_TABLE_CLASS}
        empty={
          <Empty
            role="status"
            icon={<SearchX />}
            title={intl.formatMessage({ id: "linkIndex.noRows" })}
          />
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
    </>
  );
}
