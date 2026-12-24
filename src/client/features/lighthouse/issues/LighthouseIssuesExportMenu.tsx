import { ChevronDown, Copy, Download, FileDown, Sheet } from "lucide-react";
import { useIntl } from "react-intl";
import { Button } from "@/client/ui/button";
import { Menu } from "@/client/ui/menu";
import type { ExportPayload, LighthouseIssue } from "./types";

// Split out of LighthouseIssuesParts.tsx to stay under the 400-line
// max-lines ceiling: this menu alone is the largest chunk of that file's
// markup, and it is exactly one component with one job (the export dropdown
// wired to LighthouseIssuesToolbar).
export function ExportMenu({
  allIssues,
  selectedCategoryLabel,
  exportCurrentCategory,
  isBusy,
  onCopy,
  onExport,
  onExportCsv,
  onExportSheets,
  visibleIssues,
}: {
  allIssues: LighthouseIssue[];
  /** Already-localized label for the selected category tab (e.g.
   * "Performance" / "Hiệu suất"), shared with the tab itself — see
   * `categoryLabel` in utils.tsx. */
  selectedCategoryLabel: string;
  exportCurrentCategory: ExportPayload;
  isBusy: boolean;
  onCopy: (data: ExportPayload, toastMessage: string) => void;
  onExport: (data: ExportPayload) => void;
  onExportCsv: (issues: LighthouseIssue[], variant: "all" | "current") => void;
  onExportSheets: (
    issues: LighthouseIssue[],
    variant: "all" | "current",
  ) => void;
  visibleIssues: LighthouseIssue[];
}) {
  const intl = useIntl();
  const categoryValues = { category: selectedCategoryLabel };
  const downloadCurrent = intl.formatMessage(
    { id: "lighthouseIssues.export.downloadCurrentCategory" },
    categoryValues,
  );
  const downloadAll = intl.formatMessage({
    id: "lighthouseIssues.export.downloadAllActionable",
  });

  const sections = [
    {
      id: "sheets",
      label: intl.formatMessage({
        id: "lighthouseIssues.export.sheetsSectionTitle",
      }),
      items: [
        {
          id: "sheets-current",
          icon: <Sheet />,
          label: intl.formatMessage(
            { id: "lighthouseIssues.export.sheetsCurrentCategory" },
            categoryValues,
          ),
          disabled: !visibleIssues.length,
          run: () => onExportSheets(visibleIssues, "current"),
        },
        {
          id: "sheets-all",
          icon: <Sheet />,
          label: intl.formatMessage({
            id: "lighthouseIssues.export.sheetsAllActionable",
          }),
          disabled: !allIssues.length,
          run: () => onExportSheets(allIssues, "all"),
        },
      ],
    },
    {
      id: "copy",
      label: intl.formatMessage({
        id: "lighthouseIssues.export.copySectionTitle",
      }),
      items: [
        {
          id: "copy-current",
          icon: <Copy />,
          label: intl.formatMessage(
            { id: "lighthouseIssues.export.copyCurrentCategory" },
            categoryValues,
          ),
          disabled: isBusy,
          run: () =>
            onCopy(
              exportCurrentCategory,
              intl.formatMessage(
                { id: "lighthouseIssues.export.copiedCurrentCategoryToast" },
                categoryValues,
              ),
            ),
        },
        {
          id: "copy-all",
          icon: <Copy />,
          label: intl.formatMessage({
            id: "lighthouseIssues.export.copyAllActionable",
          }),
          disabled: isBusy,
          run: () =>
            onCopy(
              { mode: "issues" },
              intl.formatMessage({
                id: "lighthouseIssues.export.copiedAllActionableToast",
              }),
            ),
        },
        {
          id: "copy-payload",
          icon: <Copy />,
          label: intl.formatMessage({
            id: "lighthouseIssues.export.copySavedPayload",
          }),
          disabled: isBusy,
          run: () =>
            onCopy(
              { mode: "full" },
              intl.formatMessage({
                id: "lighthouseIssues.export.copiedSavedPayloadToast",
              }),
            ),
        },
      ],
    },
    {
      id: "json",
      label: intl.formatMessage({
        id: "lighthouseIssues.export.jsonSectionTitle",
      }),
      items: [
        {
          id: "json-current",
          icon: <FileDown />,
          label: downloadCurrent,
          disabled: isBusy,
          run: () => onExport(exportCurrentCategory),
        },
        {
          id: "json-all",
          icon: <FileDown />,
          label: downloadAll,
          disabled: isBusy,
          run: () => onExport({ mode: "issues" }),
        },
        {
          id: "json-payload",
          icon: <FileDown />,
          label: intl.formatMessage({
            id: "lighthouseIssues.export.downloadSavedPayload",
          }),
          disabled: isBusy,
          run: () => onExport({ mode: "full" }),
        },
      ],
    },
    {
      id: "csv",
      label: intl.formatMessage({
        id: "lighthouseIssues.export.csvSectionTitle",
      }),
      items: [
        {
          id: "csv-current",
          icon: <FileDown />,
          label: downloadCurrent,
          disabled: !visibleIssues.length,
          run: () => onExportCsv(visibleIssues, "current"),
        },
        {
          id: "csv-all",
          icon: <FileDown />,
          label: downloadAll,
          disabled: !allIssues.length,
          run: () => onExportCsv(allIssues, "all"),
        },
      ],
    },
  ];

  const menuLabel = intl.formatMessage({
    id: "lighthouseIssues.export.menuButton",
  });
  return (
    <Menu
      align="end"
      aria-label={menuLabel}
      trigger={
        <Button
          variant="secondary"
          icon={<Download />}
          iconRight={<ChevronDown className="opacity-60" />}
        >
          {menuLabel}
        </Button>
      }
      items={sections}
      onSelect={(picked) =>
        sections
          .flatMap((section) => section.items)
          .find((item) => item.id === picked.id)
          ?.run()
      }
    />
  );
}
