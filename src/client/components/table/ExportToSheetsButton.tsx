import { Sheet } from "lucide-react";
import { useState } from "react";
import { useIntl } from "react-intl";
import type { CsvValue } from "@/client/lib/csv";
import { exportTableToSheets } from "@/client/lib/exportToSheets";
import { Button } from "@/client/ui/button";

type Props = {
  headers: string[];
  /**
   * Full filtered/sorted dataset (not a UI-paginated slice). Emit raw numeric
   * values (not formatted strings) so Sheets parses them as numbers.
   */
  rows: CsvValue[][];
  /** PostHog `source_feature` for the `data:export_sheets` event. */
  feature: string;
  disabled?: boolean;
  label?: string;
  /** Render the icon without a text label (icon-only mode for tight rows). */
  iconOnly?: boolean;
  /** Extra classes appended to the default button classes. */
  className?: string;
};

export function ExportToSheetsButton({
  headers,
  rows,
  feature,
  disabled,
  label,
  iconOnly,
  className,
}: Props) {
  const intl = useIntl();
  const resolvedLabel =
    label ?? intl.formatMessage({ id: "common.sheets.export" });
  const [busy, setBusy] = useState(false);

  const handleClick = async () => {
    setBusy(true);
    try {
      await exportTableToSheets({ headers, rows, feature });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Button
      variant="ghost"
      size="sm"
      className={className}
      icon={<Sheet />}
      onClick={() => void handleClick()}
      disabled={disabled || rows.length === 0}
      loading={busy}
      title={intl.formatMessage({ id: "common.sheets.copyAndOpenTitle" })}
      aria-label={iconOnly ? resolvedLabel : undefined}
    >
      {iconOnly ? null : resolvedLabel}
    </Button>
  );
}
