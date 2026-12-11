import { FormattedDate, FormattedMessage, FormattedNumber } from "react-intl";
import type { LocalRunStatus } from "@/shared/local-seo";
import { RUN_STATUS_BADGE, RUN_STATUS_IDS } from "./localSeoLabels";

type RunRow = {
  id: string;
  status: LocalRunStatus;
  trigger: "manual" | "scheduled";
  createdAt: string;
  pointsTotal: number;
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
  return (
    <section className="card bg-base-100 border border-base-300">
      <div className="card-body gap-2 p-4">
        <h3 className="text-sm font-semibold">
          <FormattedMessage id="localSeo.history.heading" />
        </h3>
        {runs.length === 0 ? (
          <p className="text-sm text-base-content/60">
            <FormattedMessage id="localSeo.history.empty" />
          </p>
        ) : (
          <ul className="flex flex-col gap-1">
            {runs.map((run) => (
              <li key={run.id}>
                <button
                  type="button"
                  aria-pressed={run.id === selectedRunId}
                  onClick={() => onSelect(run.id)}
                  className={`w-full rounded-lg px-2 py-1.5 text-left text-xs hover:bg-base-200 ${run.id === selectedRunId ? "bg-base-200" : ""}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium">
                      <FormattedDate
                        value={run.createdAt}
                        dateStyle="medium"
                        timeStyle="short"
                      />
                    </span>
                    <span
                      className={`badge badge-xs ${RUN_STATUS_BADGE[run.status]}`}
                    >
                      <FormattedMessage id={RUN_STATUS_IDS[run.status]} />
                    </span>
                  </div>
                  <div className="text-base-content/60">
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
                    {run.averageRank != null && (
                      <>
                        {" · "}
                        <FormattedMessage
                          id="localSeo.history.average"
                          values={{
                            rank: <FormattedNumber value={run.averageRank} />,
                          }}
                        />
                      </>
                    )}
                    {run.top3Percent != null && (
                      <>
                        {" · "}
                        <FormattedMessage
                          id="localSeo.history.top3"
                          values={{ percent: run.top3Percent }}
                        />
                      </>
                    )}
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
