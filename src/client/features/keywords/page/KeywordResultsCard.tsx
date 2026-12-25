import {
  ChevronDown,
  Download,
  FileDown,
  Save,
  Sheet,
  SlidersHorizontal,
} from "lucide-react";
import { FormattedMessage, useIntl } from "react-intl";
import {
  TableBulkActionBar,
  TableBulkActionButton,
  TableBulkExportMenu,
} from "@/client/components/table/TableBulkActionBar";
import { TablePagination } from "@/client/components/table/TablePagination";
import { ungroupRows } from "@/client/features/keywords/groupSharedVolumeRows";
import {
  KEYWORD_RESEARCH_PAGE_SIZES,
  useKeywordResearchPagination,
} from "@/client/features/keywords/hooks/useKeywordResearchPagination";
import {
  downloadKeywordResearchCsv,
  KEYWORD_RESEARCH_HEADERS,
  keywordResearchExportRow,
} from "@/client/features/keywords/state/keywordControllerActions";
import type { CsvValue } from "@/client/lib/csv";
import { exportTableToSheets } from "@/client/lib/exportToSheets";
import { captureClientEvent } from "@/client/lib/posthog";
import { Badge } from "@/client/ui/badge";
import { Button } from "@/client/ui/button";
import { Menu } from "@/client/ui/menu";
import { KeywordResearchFilters } from "./KeywordResearchFilters";
import { KeywordResearchTable } from "./KeywordResearchTable";
import type { KeywordResearchControllerState } from "./types";

function exportToSheets(rows: CsvValue[][]) {
  void exportTableToSheets({
    headers: KEYWORD_RESEARCH_HEADERS,
    rows,
    feature: "keyword_research",
  });
}

export function KeywordResultsCard({
  controller,
}: {
  controller: KeywordResearchControllerState;
}) {
  const {
    activeFilterCount,
    filteredRows,
    rows,
    selectedRows,
    sheetsExportRows,
    showFilters,
  } = controller;
  const intl = useIntl();
  const { page, pageSize, pageRows, totalPages, setPage, setPageSize } =
    useKeywordResearchPagination(filteredRows);
  const allFilteredRows = ungroupRows(filteredRows);
  const keywordCount = allFilteredRows.length;
  const selectedExportRows = allFilteredRows
    .filter((row) => selectedRows.has(row.keyword))
    .map(keywordResearchExportRow);

  const sheetsAction = {
    label: intl.formatMessage({ id: "common.sheets.export" }),
    icon: <Sheet className="size-4" />,
  };
  const csvAction = {
    label: intl.formatMessage({ id: "keywordResearch.results.exportCsv" }),
    icon: <FileDown className="size-4" />,
  };

  return (
    <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-xs">
      <div className="flex items-center gap-3 border-b border-border px-5 py-3">
        <Button
          variant="secondary"
          size="sm"
          icon={<SlidersHorizontal />}
          aria-expanded={showFilters}
          aria-controls="keyword-research-filters"
          className={showFilters ? "bg-muted" : undefined}
          onClick={() => controller.setShowFilters((current) => !current)}
          iconRight={
            activeFilterCount > 0 ? (
              <Badge size="sm" tone="accent">
                {intl.formatNumber(activeFilterCount)}
              </Badge>
            ) : null
          }
        >
          <FormattedMessage id="keywordResearch.results.filtersButton" />
        </Button>
        <span className="min-w-0 truncate text-[13px] text-muted-foreground tabular-nums">
          {activeFilterCount > 0
            ? intl.formatMessage(
                { id: "keywordResearch.results.filteredOfTotal" },
                { filtered: keywordCount, total: rows.length },
              )
            : intl.formatMessage(
                { id: "keywordResearch.results.count" },
                { count: keywordCount },
              )}
        </span>
        <div className="ml-auto">
          <Menu
            align="end"
            aria-label={intl.formatMessage({ id: "common.table.export" })}
            trigger={
              <Button
                variant="ghost"
                size="sm"
                icon={<Download />}
                iconRight={<ChevronDown />}
                disabled={filteredRows.length === 0}
              >
                <FormattedMessage id="common.table.export" />
              </Button>
            }
            items={[
              { id: "sheets", ...sheetsAction },
              { id: "csv", ...csvAction },
            ]}
            onSelect={(item) => {
              if (item.id === "csv") controller.exportCsv();
              else exportToSheets(sheetsExportRows);
            }}
          />
        </div>
      </div>

      {showFilters ? <KeywordResearchFilters controller={controller} /> : null}
      <KeywordResearchTable
        activeFilterCount={activeFilterCount}
        filteredRows={pageRows}
        overviewKeyword={controller.overviewKeyword}
        selectedRows={selectedRows}
        setSelectedRows={controller.setSelectedRows}
        sortDir={controller.sortDir}
        sortField={controller.sortField}
        toggleSort={controller.toggleSort}
        resetFilters={controller.resetFilters}
        handleRowClick={controller.handleRowClick}
      />
      {filteredRows.length > 0 ? (
        <TablePagination
          page={page}
          pageSize={pageSize}
          pageSizes={KEYWORD_RESEARCH_PAGE_SIZES}
          totalCount={filteredRows.length}
          hasNextPage={page < totalPages}
          isLoading={false}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
        />
      ) : null}

      <TableBulkActionBar
        selectedCount={selectedRows.size}
        onClear={() => controller.setSelectedRows(new Set())}
        actions={
          <div className="flex flex-wrap items-center px-1.5 max-sm:py-1.5">
            <TableBulkActionButton
              icon={<Save className="size-3.5" />}
              onClick={controller.handleSaveKeywords}
            >
              <FormattedMessage id="keywordResearch.page.saveDialog.confirm" />
            </TableBulkActionButton>
            <TableBulkExportMenu
              actions={[
                {
                  ...sheetsAction,
                  onClick: () => exportToSheets(selectedExportRows),
                },
                {
                  ...csvAction,
                  onClick: () => {
                    downloadKeywordResearchCsv(selectedExportRows);
                    captureClientEvent("data:export", {
                      source_feature: "keyword_research",
                      result_count: selectedExportRows.length,
                      scope: "selection",
                    });
                  },
                },
              ]}
            />
          </div>
        }
      />
    </section>
  );
}
