import type { ReactNode } from "react";
import { Copy, Download, FileSpreadsheet, Sheet } from "lucide-react";
import { useIntl } from "react-intl";
import { toast } from "sonner";
import { buildCsv, type CsvValue, downloadCsv } from "@/client/lib/csv";
import { exportTableToSheets } from "@/client/lib/exportToSheets";
import { captureClientEvent } from "@/client/lib/posthog";

export type DomainTableExportAction = {
  label: string;
  icon: ReactNode;
  onClick: () => void;
};

/** What the Export menu of both Domain Overview tables offers for the loaded rows. */
export function useDomainExportActions({
  fileStem,
  rows,
  table,
}: {
  fileStem: string;
  rows: readonly unknown[];
  table: { headers: string[]; rows: CsvValue[][] };
}): DomainTableExportAction[] {
  const intl = useIntl();

  const copyJson = async () => {
    await navigator.clipboard.writeText(JSON.stringify(rows, null, 2));
    toast.success(
      intl.formatMessage({ id: "domainTables.export.copiedToast" }),
    );
  };
  const download = (extension: "csv" | "xls") => {
    downloadCsv(
      `${fileStem}.${extension}`,
      buildCsv(table.headers, table.rows),
    );
    if (extension === "csv") {
      captureClientEvent("data:export", {
        source_feature: "domain_overview",
        result_count: rows.length,
      });
    }
  };

  return [
    {
      label: intl.formatMessage({ id: "common.sheets.export" }),
      icon: <Sheet className="size-4" />,
      onClick: () =>
        void exportTableToSheets({
          headers: table.headers,
          rows: table.rows,
          feature: "domain_overview",
        }),
    },
    {
      label: intl.formatMessage({ id: "domainTables.export.copyJson" }),
      icon: <Copy className="size-4" />,
      onClick: () => void copyJson(),
    },
    {
      label: intl.formatMessage({ id: "domainTables.export.downloadCsv" }),
      icon: <Download className="size-4" />,
      onClick: () => download("csv"),
    },
    {
      label: intl.formatMessage({ id: "domainTables.export.downloadExcel" }),
      icon: <FileSpreadsheet className="size-4" />,
      onClick: () => download("xls"),
    },
  ];
}
