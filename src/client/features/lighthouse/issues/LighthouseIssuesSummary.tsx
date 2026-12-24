import { useIntl } from "react-intl";
import { Section } from "@/client/components/Page";
import { LighthouseGauge } from "@/client/features/lighthouse/LighthouseGauge";
import { categoryLabel } from "./utils";
import type { LighthouseMetrics, LighthouseScores } from "./types";

export function LighthouseIssuesSummary({
  scores,
  metrics,
}: {
  scores?: LighthouseScores | null;
  metrics?: LighthouseMetrics | null;
}) {
  const intl = useIntl();
  const metricItems = getMetricItems(metrics);

  if (!scores && metricItems.length === 0) {
    return null;
  }

  return (
    <Section flush>
      {scores ? (
        <div className="grid grid-cols-4 gap-2 px-5 py-5 sm:gap-6">
          <LighthouseGauge
            label={categoryLabel(intl, "performance")}
            score={scores.performance}
          />
          <LighthouseGauge
            label={categoryLabel(intl, "accessibility")}
            score={scores.accessibility}
          />
          <LighthouseGauge
            label={categoryLabel(intl, "best-practices")}
            score={scores["best-practices"]}
          />
          <LighthouseGauge
            label={categoryLabel(intl, "seo")}
            score={scores.seo}
          />
        </div>
      ) : null}
      {metricItems.length > 0 ? (
        <dl className="flex flex-wrap gap-x-8 gap-y-3 border-t border-border px-5 py-4">
          {metricItems.map((metric) => (
            <div key={metric.label}>
              <dt className="text-xs text-muted-foreground">{metric.label}</dt>
              <dd className="mt-0.5 text-sm font-semibold tabular-nums">
                {metric.value}
              </dd>
            </div>
          ))}
        </dl>
      ) : null}
    </Section>
  );
}

// FCP / LCP / TBT / SI / TTI / CLS / INP / TTFB are Lighthouse's own lab
// metric abbreviations — the same category as the Core Web Vitals acronyms
// this conversion leaves untranslated everywhere else, so they stay literal
// here too. Each `value` is Lighthouse's own pre-formatted `displayValue`
// (e.g. "3.1 s"), not a number EchoSEO formats, so it renders as received —
// same rule as `issue.title`/`issue.description` in LighthouseIssueRow.tsx.
function getMetricItems(metrics?: LighthouseMetrics | null) {
  if (!metrics) return [];

  return [
    { label: "FCP", value: metrics.firstContentfulPaint.displayValue },
    { label: "LCP", value: metrics.largestContentfulPaint.displayValue },
    { label: "TBT", value: metrics.totalBlockingTime.displayValue },
    { label: "SI", value: metrics.speedIndex.displayValue },
    { label: "TTI", value: metrics.timeToInteractive.displayValue },
    { label: "CLS", value: metrics.cumulativeLayoutShift.displayValue },
    { label: "INP", value: metrics.interactionToNextPaint.displayValue },
    { label: "TTFB", value: metrics.serverResponseTime.displayValue },
  ].filter(
    (metric): metric is { label: string; value: string } =>
      metric.value != null,
  );
}
