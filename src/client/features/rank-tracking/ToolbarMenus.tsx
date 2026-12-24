import { useIntl } from "react-intl";
import {
  Copy,
  Download,
  FileDown,
  MoreHorizontal,
  Play,
  RefreshCw,
  Sheet,
} from "lucide-react";
import { Button } from "@/client/ui/button";
import { Menu, type MenuItem } from "@/client/ui/menu";

export function MoreMenu({
  onCheckNow,
  checkBusy,
  checkDisabled,
  onRefreshMetrics,
  metricsRefreshing,
  hasData,
}: {
  onCheckNow: () => void;
  checkBusy: boolean;
  checkDisabled: boolean;
  onRefreshMetrics: () => void;
  metricsRefreshing: boolean;
  hasData: boolean;
}) {
  const intl = useIntl();
  const label = intl.formatMessage({ id: "rank.table.menu.moreActions" });
  const items: MenuItem[] = [
    {
      id: "updateStats",
      icon: <RefreshCw />,
      label: intl.formatMessage({
        id: metricsRefreshing
          ? "rank.table.menu.updateStatsRunning"
          : "rank.table.menu.updateStats",
      }),
      description: intl.formatMessage({
        id: "rank.table.menu.updateStatsDescription",
      }),
      disabled: metricsRefreshing || !hasData,
    },
  ];
  if (!checkDisabled) {
    items.unshift({
      id: "checkRankings",
      icon: <Play />,
      label: intl.formatMessage({
        id: checkBusy
          ? "rank.table.menu.checkRankingsRunning"
          : "rank.table.menu.checkRankings",
      }),
      description: intl.formatMessage({
        id: "rank.table.menu.checkRankingsDescription",
      }),
      disabled: checkBusy,
    });
  }
  return (
    <Menu
      align="end"
      aria-label={label}
      trigger={
        <Button
          variant="ghost"
          icon={<MoreHorizontal />}
          aria-label={label}
          title={label}
        />
      }
      items={items}
      onSelect={(item) =>
        item.id === "checkRankings" ? onCheckNow() : onRefreshMetrics()
      }
    />
  );
}

export function ExportMenu({
  onExport,
  onExportToSheets,
  onCopyKeywords,
  hasData,
}: {
  onExport: () => void;
  onExportToSheets: () => void;
  onCopyKeywords: () => void;
  hasData: boolean;
}) {
  const intl = useIntl();
  const label = intl.formatMessage({ id: "rank.table.menu.export" });
  return (
    <Menu
      align="end"
      aria-label={label}
      trigger={
        <Button variant="ghost" className="max-sm:px-2" icon={<Download />}>
          <span className="max-sm:sr-only">{label}</span>
        </Button>
      }
      items={[
        {
          id: "sheets",
          icon: <Sheet />,
          label: intl.formatMessage({ id: "rank.table.export.toSheets" }),
          disabled: !hasData,
        },
        {
          id: "csv",
          icon: <FileDown />,
          label: intl.formatMessage({ id: "rank.table.export.csv" }),
          disabled: !hasData,
        },
        {
          id: "copy",
          icon: <Copy />,
          label: intl.formatMessage({ id: "rank.table.menu.copyKeywords" }),
          disabled: !hasData,
        },
      ]}
      onSelect={(item) => {
        if (item.id === "sheets") onExportToSheets();
        else if (item.id === "csv") onExport();
        else onCopyKeywords();
      }}
    />
  );
}
