import { useState } from "react";
import {
  ChevronDown,
  Download,
  Gauge,
  MoreHorizontal,
  Sheet,
} from "lucide-react";
import { FormattedMessage, useIntl } from "react-intl";
import { Button } from "@/client/ui/button";
import { Menu } from "@/client/ui/menu";
import type { CsvValue } from "@/client/lib/csv";
import { exportTableToSheets } from "@/client/lib/exportToSheets";
import type { BacklinksSearchState } from "./backlinksPageTypes";
import { exportBacklinksTabCsv } from "./export";

export function BacklinksExportMenu({
  activeTab,
  exportTarget,
  headers,
  rows,
}: {
  activeTab: BacklinksSearchState["tab"];
  exportTarget: string;
  headers: string[];
  rows: CsvValue[][];
}) {
  const intl = useIntl();
  const [isExportingSheets, setIsExportingSheets] = useState(false);
  const canExport = rows.length > 0 && !isExportingSheets;

  const handleExportToSheets = async () => {
    if (!canExport) return;
    setIsExportingSheets(true);
    try {
      await exportTableToSheets({
        headers,
        rows,
        feature: `backlinks_${activeTab}`,
      });
    } finally {
      setIsExportingSheets(false);
    }
  };

  const label = intl.formatMessage({ id: "backlinksTables.export.ariaLabel" });
  return (
    <Menu
      align="end"
      aria-label={label}
      trigger={
        <Button
          variant="ghost"
          icon={<Download />}
          iconRight={<ChevronDown className="opacity-60" />}
          disabled={rows.length === 0}
          loading={isExportingSheets}
          aria-label={label}
        >
          <FormattedMessage id="common.table.export" />
        </Button>
      }
      items={[
        {
          id: "sheets",
          icon: <Sheet />,
          label: intl.formatMessage({ id: "common.sheets.export" }),
          disabled: !canExport,
        },
        {
          id: "csv",
          icon: <Download />,
          label: intl.formatMessage({ id: "linkIndex.export" }),
        },
      ]}
      onSelect={(item) => {
        if (item.id === "sheets") void handleExportToSheets();
        else {
          exportBacklinksTabCsv({
            tab: activeTab,
            target: exportTarget,
            headers,
            rows,
          });
        }
      }}
    />
  );
}

export function BacklinksActionsMenu({
  isLoadingRatings,
  loadRatings,
  ratableDomains,
}: {
  isLoadingRatings: boolean;
  loadRatings: (domains: string[]) => void | Promise<void>;
  ratableDomains: string[];
}) {
  const intl = useIntl();
  const actionsLabel = intl.formatMessage({
    id: "backlinksTables.actions.ariaLabel",
  });
  return (
    <Menu
      align="end"
      aria-label={actionsLabel}
      trigger={
        <Button
          variant="ghost"
          icon={<MoreHorizontal />}
          loading={isLoadingRatings}
          aria-label={actionsLabel}
          title={actionsLabel}
        />
      }
      items={[
        {
          id: "ratings",
          icon: <Gauge />,
          label: intl.formatMessage({ id: "backlinksTables.metric.ahrefsDr" }),
          description: intl.formatMessage({
            id: "backlinksTables.actions.ahrefsDrTitle",
          }),
          disabled: isLoadingRatings,
        },
      ]}
      onSelect={() => void loadRatings(ratableDomains)}
    />
  );
}
