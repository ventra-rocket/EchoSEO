import { useIntl } from "react-intl";
import { LighthouseGauge } from "@/client/features/lighthouse/LighthouseGauge";
import { isLighthouseFailure } from "@/client/features/audit/results/AuditResultsTableFilterLogic";
import type { AuditResultsData } from "@/client/features/audit/results/types";

type LighthouseRow = AuditResultsData["lighthouse"][number];

/** The average score of the tests that finished, one ring per category. */
export function LighthouseAverages({
  lighthouse,
}: {
  lighthouse: LighthouseRow[];
}) {
  const intl = useIntl();
  const successful = lighthouse.filter((row) => !isLighthouseFailure(row));
  return (
    <div className="grid grid-cols-3 gap-4 border-b border-border px-5 py-5 sm:flex sm:gap-12">
      <LighthouseGauge
        label={intl.formatMessage({
          id: "audit.results.stats.avgLighthousePerf",
        })}
        score={average(successful, "performanceScore")}
      />
      <LighthouseGauge
        label={intl.formatMessage({
          id: "audit.results.stats.avgLighthouseSeo",
        })}
        score={average(successful, "seoScore")}
      />
      <LighthouseGauge
        label={intl.formatMessage({
          id: "audit.results.stats.avgLighthouseA11y",
        })}
        score={average(successful, "accessibilityScore")}
      />
    </div>
  );
}

function average(
  rows: LighthouseRow[],
  key: "performanceScore" | "seoScore" | "accessibilityScore",
): number | null {
  const values = rows.flatMap((row) => row[key] ?? []);
  if (values.length === 0) return null;
  return Math.round(
    values.reduce((sum, value) => sum + value, 0) / values.length,
  );
}
