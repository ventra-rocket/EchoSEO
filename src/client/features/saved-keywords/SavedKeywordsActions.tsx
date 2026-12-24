import { ChevronDown, FileDown, RefreshCw, Sheet } from "lucide-react";
import { FormattedMessage, useIntl } from "react-intl";
import { Button } from "@/client/ui/button";
import { Menu } from "@/client/ui/menu";

/** What can be done with every saved keyword that matches the filters. */
export function SavedKeywordsActions({
  disabled,
  exporting,
  metricsRefreshing,
  onExportCsv,
  onExportSheets,
  onRefreshMetrics,
}: {
  disabled: boolean;
  exporting: boolean;
  metricsRefreshing: boolean;
  onExportCsv: () => void;
  onExportSheets: () => void;
  onRefreshMetrics: () => void;
}) {
  const intl = useIntl();
  const actions: Record<string, () => void> = {
    stats: onRefreshMetrics,
    sheets: onExportSheets,
    csv: onExportCsv,
  };
  return (
    <Menu
      align="end"
      aria-label={intl.formatMessage({
        id: "saved.header.actionsMenu.trigger",
      })}
      trigger={
        <Button
          variant="secondary"
          size="lg"
          iconRight={<ChevronDown />}
          loading={exporting || metricsRefreshing}
          disabled={disabled}
        >
          <FormattedMessage
            id={
              metricsRefreshing
                ? "saved.header.actionsMenu.updating"
                : "saved.header.actionsMenu.trigger"
            }
          />
        </Button>
      }
      items={[
        {
          id: "refresh",
          items: [
            {
              id: "stats",
              icon: <RefreshCw />,
              label: intl.formatMessage({
                id: "saved.header.actionsMenu.updateStats",
              }),
              description: intl.formatMessage({
                id: "saved.header.actionsMenu.updateStatsHint",
              }),
            },
          ],
        },
        {
          id: "export",
          items: [
            {
              id: "sheets",
              icon: <Sheet />,
              label: intl.formatMessage({ id: "common.sheets.export" }),
            },
            {
              id: "csv",
              icon: <FileDown />,
              label: intl.formatMessage({ id: "saved.table.bulk.exportCsv" }),
            },
          ],
        },
      ]}
      onSelect={(item) => actions[item.id]?.()}
    />
  );
}
