import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ChevronRight, MapPin, Plus } from "lucide-react";
import { FormattedDate, FormattedMessage, useIntl } from "react-intl";
import { listLocalTrackers } from "@/serverFunctions/local-seo";
import {
  formatArea,
  RUN_STATUS_BADGE,
  RUN_STATUS_IDS,
  SCHEDULE_IDS,
  skipReasonId,
} from "./localSeoLabels";

export function localTrackersQueryKey(projectId: string) {
  return ["localTrackers", projectId] as const;
}

export function LocalTrackerList({
  projectId,
  onAdd,
}: {
  projectId: string;
  onAdd: () => void;
}) {
  const intl = useIntl();
  const { data, isPending } = useQuery({
    queryKey: localTrackersQueryKey(projectId),
    queryFn: () => listLocalTrackers({ data: { projectId } }),
  });
  const trackers = data?.trackers;

  return (
    <div className="card bg-base-100 border border-base-300">
      <div className="card-body gap-0 p-0">
        <div className="flex items-center justify-between px-5 pt-4 pb-3">
          <h2 className="text-sm font-semibold">
            <FormattedMessage id="localSeo.list.heading" />
          </h2>
          <button className="btn btn-primary btn-sm gap-1" onClick={onAdd}>
            <Plus className="size-3.5" />
            <FormattedMessage id="localSeo.action.addBusiness" />
          </button>
        </div>

        {isPending ? (
          <div className="flex justify-center py-12">
            <span className="loading loading-spinner" />
          </div>
        ) : !trackers || trackers.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
            <MapPin className="size-8 text-base-content/30" />
            <p className="font-medium">
              <FormattedMessage id="localSeo.list.empty.title" />
            </p>
            <p className="max-w-md text-sm text-base-content/60">
              <FormattedMessage id="localSeo.list.empty.body" />
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-base-300 border-t border-base-300">
            {trackers.map((tracker) => {
              const skipId = skipReasonId(tracker.lastSkipReason);
              return (
                <li key={tracker.id}>
                  <Link
                    to="/p/$projectId/local-seo/$trackerId"
                    params={{ projectId, trackerId: tracker.id }}
                    className="flex items-center gap-3 px-5 py-3 hover:bg-base-200/60"
                  >
                    <MapPin className="size-4 shrink-0 text-primary" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-medium">
                        {tracker.businessName}
                      </div>
                      <div className="text-xs text-base-content/60">
                        {formatArea(intl, tracker, tracker.distanceUnit)}
                        {" · "}
                        <FormattedMessage
                          id="localSeo.list.keywordCount"
                          values={{ count: tracker.keywordCount }}
                        />
                        {" · "}
                        <FormattedMessage
                          id={SCHEDULE_IDS[tracker.scheduleInterval]}
                        />
                      </div>
                      {skipId && (
                        <div className="text-xs text-warning">
                          <FormattedMessage id={skipId} />
                        </div>
                      )}
                    </div>
                    {tracker.latestRun ? (
                      <div className="hidden text-right text-xs sm:block">
                        <span
                          className={`badge badge-sm ${RUN_STATUS_BADGE[tracker.latestRun.status]}`}
                        >
                          <FormattedMessage
                            id={RUN_STATUS_IDS[tracker.latestRun.status]}
                          />
                        </span>
                        <div className="mt-0.5 text-base-content/50">
                          <FormattedDate
                            value={tracker.latestRun.createdAt}
                            dateStyle="medium"
                          />
                        </div>
                      </div>
                    ) : (
                      <span className="hidden text-xs text-base-content/50 sm:block">
                        <FormattedMessage id="localSeo.list.neverRun" />
                      </span>
                    )}
                    <ChevronRight className="size-4 text-base-content/40" />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
