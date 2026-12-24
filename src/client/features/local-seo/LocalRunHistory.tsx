import {
  FormattedDate,
  FormattedMessage,
  FormattedNumber,
  useIntl,
} from "react-intl";
import { Section } from "@/client/components/Page";
import { Badge } from "@/client/ui/badge";
import { cn } from "@/client/ui/lib/utils";
import type { LocalRankSource, LocalRunStatus } from "@/shared/local-seo";
import { RUN_STATUS_IDS, RUN_STATUS_TONE, SOURCE_IDS } from "./localSeoLabels";

type RunRow = {
  id: string;
  status: LocalRunStatus;
  trigger: "manual" | "scheduled";
  createdAt: string;
  pointsTotal: number;
  source: LocalRankSource | null;
  completed: number;
  averageRank: number | null;
  top3Percent: number | null;
};

export function LocalRunHistory({
  runs,
  selectedRunId,
  onSelect,
}: {
  runs: RunRow[];
  selectedRunId: string | null;
  onSelect: (runId: string) => void;
}) {
  const intl = useIntl();
  return (
    <Section
      flush
      title={intl.formatMessage({ id: "localSeo.history.heading" })}
    >
      <ul className="max-h-96 divide-y divide-border overflow-y-auto">
        {runs.map((run) => (
          <li key={run.id}>
            <button
              type="button"
              aria-pressed={run.id === selectedRunId}
              onClick={() => onSelect(run.id)}
              className={cn(
                "w-full cursor-pointer px-5 py-3 text-left transition-colors outline-none hover:bg-muted/50 focus-visible:bg-muted focus-visible:shadow-[inset_0_0_0_2px_var(--color-ring)]",
                run.id === selectedRunId &&
                  "bg-muted/70 shadow-[inset_2px_0_0_var(--color-primary)]",
              )}
            >
              <span className="flex items-baseline justify-between gap-3">
                <span className="text-[13px] font-medium">
                  <FormattedDate
                    value={run.createdAt}
                    dateStyle="medium"
                    timeStyle="short"
                  />
                </span>
                {run.status === "completed" ? null : (
                  <Badge size="sm" tone={RUN_STATUS_TONE[run.status]}>
                    <FormattedMessage id={RUN_STATUS_IDS[run.status]} />
                  </Badge>
                )}
              </span>
              {run.averageRank != null || run.top3Percent != null ? (
                <span className="mt-0.5 flex flex-wrap gap-x-3 text-[13px] tabular-nums">
                  {run.averageRank != null && (
                    <span>
                      <FormattedMessage
                        id="localSeo.history.average"
                        values={{
                          rank: <FormattedNumber value={run.averageRank} />,
                        }}
                      />
                    </span>
                  )}
                  {run.top3Percent != null && (
                    <span>
                      <FormattedMessage
                        id="localSeo.history.top3"
                        values={{ percent: run.top3Percent }}
                      />
                    </span>
                  )}
                </span>
              ) : null}
              <span className="mt-0.5 block text-xs text-muted-foreground">
                <FormattedMessage
                  id={
                    run.trigger === "scheduled"
                      ? "localSeo.history.scheduled"
                      : "localSeo.history.manual"
                  }
                />
                {" · "}
                <FormattedMessage
                  id="localSeo.history.progress"
                  values={{ done: run.completed, total: run.pointsTotal }}
                />
                {" · "}
                <FormattedMessage id={SOURCE_IDS[run.source ?? "dataforseo"]} />
              </span>
            </button>
          </li>
        ))}
      </ul>
    </Section>
  );
}
