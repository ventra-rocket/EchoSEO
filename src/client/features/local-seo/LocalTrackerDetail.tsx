import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Pencil, Play, Trash2 } from "lucide-react";
import { FormattedDate, FormattedMessage, useIntl } from "react-intl";
import { toast } from "sonner";
import { Modal } from "@/client/components/Modal";
import {
  getErrorCode,
  getLocalizedErrorMessage,
} from "@/client/lib/error-messages";
import {
  deleteLocalTracker,
  getLocalTracker,
  startLocalRun,
} from "@/serverFunctions/local-seo";
import { isLocalRunActive } from "@/shared/local-seo";
import { localTrackersQueryKey } from "./LocalTrackerList";
import { LocalTrackerFormModal } from "./LocalTrackerFormModal";
import { LocalRunHistory } from "./LocalRunHistory";
import { LocalRunView } from "./LocalRunView";
import { formatArea, formatUsd, SCHEDULE_IDS } from "./localSeoLabels";

export function LocalTrackerDetail({
  projectId,
  trackerId,
  onBack,
}: {
  projectId: string;
  trackerId: string;
  onBack: () => void;
}) {
  const intl = useIntl();
  const queryClient = useQueryClient();
  const [dialog, setDialog] = useState<"edit" | "run" | "delete" | null>(null);
  const [selectedRunId, setSelectedRunId] = useState<string | null>(null);
  const queryKey = ["localTracker", projectId, trackerId];
  const { data, isPending, error } = useQuery({
    queryKey,
    queryFn: () => getLocalTracker({ data: { projectId, trackerId } }),
    refetchInterval: (query) =>
      query.state.data?.runs.some((run) => isLocalRunActive(run.status))
        ? 5000
        : false,
  });

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey });
    void queryClient.invalidateQueries({
      queryKey: localTrackersQueryKey(projectId),
    });
  };
  const errorToast = (
    err: unknown,
    fallbackId: "localSeo.run.startError" | "localSeo.delete.error",
  ) =>
    toast.error(
      getErrorCode(err) === "CONFLICT"
        ? intl.formatMessage({ id: "localSeo.error.runActive" })
        : getLocalizedErrorMessage(
            intl,
            err,
            intl.formatMessage({ id: fallbackId }),
          ),
    );

  const run = useMutation({
    mutationFn: (expectedSearches: number) =>
      startLocalRun({ data: { projectId, trackerId, expectedSearches } }),
    onSuccess: (result) => {
      setDialog(null);
      if (result.ok) {
        setSelectedRunId(result.runId);
        toast.success(intl.formatMessage({ id: "localSeo.run.startedToast" }));
      } else {
        toast.info(intl.formatMessage({ id: "localSeo.error.runActive" }));
      }
      refresh();
    },
    onError: (err) => {
      setDialog(null);
      errorToast(err, "localSeo.run.startError");
      refresh();
    },
  });

  const remove = useMutation({
    mutationFn: () => deleteLocalTracker({ data: { projectId, trackerId } }),
    onSuccess: () => {
      toast.success(intl.formatMessage({ id: "localSeo.delete.doneToast" }));
      void queryClient.invalidateQueries({
        queryKey: localTrackersQueryKey(projectId),
      });
      onBack();
    },
    onError: (err) => {
      setDialog(null);
      errorToast(err, "localSeo.delete.error");
    },
  });

  if (isPending) {
    return (
      <div className="flex justify-center py-20">
        <span className="loading loading-spinner loading-lg" />
      </div>
    );
  }
  if (error || !data) {
    return (
      <div className="flex flex-col items-start gap-2">
        <p className="text-sm text-base-content/70">
          <FormattedMessage id="localSeo.detail.notFound" />
        </p>
        <button className="btn btn-ghost btn-sm" onClick={onBack}>
          <FormattedMessage id="localSeo.action.back" />
        </button>
      </div>
    );
  }

  const { tracker, keywords, runs, estimate, maxSearches } = data;
  const active = runs.find((entry) => isLocalRunActive(entry.status));
  const shownRunId =
    selectedRunId && runs.some((entry) => entry.id === selectedRunId)
      ? selectedRunId
      : (runs.find((entry) => entry.completed > 0) ?? runs[0])?.id;
  const overCap = estimate.searches > maxSearches;

  return (
    <div className="flex flex-col gap-4">
      <div className="card bg-base-100 border border-base-300">
        <div className="card-body gap-3 p-5">
          <button
            className="btn btn-ghost btn-xs w-fit gap-1 px-1"
            onClick={onBack}
          >
            <ArrowLeft className="size-3.5" />
            <FormattedMessage id="localSeo.action.back" />
          </button>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="truncate text-xl font-semibold">
                {tracker.businessName}
              </h2>
              <p className="text-sm text-base-content/60">
                {formatArea(intl, tracker, tracker.distanceUnit)}
                {" · "}
                <FormattedMessage id={SCHEDULE_IDS[tracker.scheduleInterval]} />
                {tracker.cid && (
                  <>
                    {" · "}
                    <FormattedMessage
                      id="localSeo.detail.cid"
                      values={{ cid: tracker.cid }}
                    />
                  </>
                )}
              </p>
              {tracker.nextCheckAt && tracker.scheduleInterval !== "manual" && (
                <p className="text-xs text-base-content/50">
                  <FormattedMessage
                    id="localSeo.detail.nextRun"
                    values={{
                      date: (
                        <FormattedDate
                          value={tracker.nextCheckAt}
                          dateStyle="medium"
                        />
                      ),
                    }}
                  />
                </p>
              )}
              <p className="mt-1 text-xs text-base-content/60">
                {keywords.map((keyword) => keyword.keyword).join(", ")}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                className="btn btn-primary btn-sm gap-1"
                disabled={!!active || keywords.length === 0 || overCap}
                onClick={() => setDialog("run")}
              >
                <Play className="size-3.5" />
                <FormattedMessage
                  id={
                    active
                      ? "localSeo.run.inProgress"
                      : "localSeo.action.runNow"
                  }
                />
              </button>
              <button
                className="btn btn-outline btn-sm gap-1"
                disabled={!!active}
                onClick={() => setDialog("edit")}
              >
                <Pencil className="size-3.5" />
                <FormattedMessage id="localSeo.action.edit" />
              </button>
              <button
                className="btn btn-ghost btn-sm gap-1 text-error"
                disabled={!!active}
                onClick={() => setDialog("delete")}
              >
                <Trash2 className="size-3.5" />
                <FormattedMessage id="localSeo.action.delete" />
              </button>
            </div>
          </div>
          <p className="text-xs text-base-content/60">
            <FormattedMessage
              id="localSeo.estimate.perRun"
              values={{
                points: estimate.points,
                keywords: keywords.length,
                searches: estimate.searches,
                cost: (
                  <span className="font-mono">
                    {formatUsd(intl, estimate.costUsd)}
                  </span>
                ),
              }}
            />
          </p>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="card bg-base-100 border border-base-300">
          <div className="card-body p-5">
            {shownRunId ? (
              <LocalRunView
                key={shownRunId}
                projectId={projectId}
                trackerId={trackerId}
                runId={shownRunId}
                unit={tracker.distanceUnit}
              />
            ) : (
              <p className="text-sm text-base-content/60">
                <FormattedMessage id="localSeo.detail.noRuns" />
              </p>
            )}
          </div>
        </div>
        <LocalRunHistory
          runs={runs}
          selectedRunId={shownRunId ?? null}
          onSelect={setSelectedRunId}
        />
      </div>

      {dialog === "edit" && (
        <LocalTrackerFormModal
          projectId={projectId}
          tracker={tracker}
          keywords={keywords.map((keyword) => keyword.keyword)}
          onClose={() => setDialog(null)}
          onSaved={() => {
            setDialog(null);
            refresh();
          }}
        />
      )}

      {dialog === "run" && (
        <Modal
          onClose={() => setDialog(null)}
          labelledBy="local-run-confirm-title"
        >
          <h2 id="local-run-confirm-title" className="text-lg font-semibold">
            <FormattedMessage id="localSeo.run.confirmTitle" />
          </h2>
          <p className="text-sm">
            <FormattedMessage
              id="localSeo.run.confirmBody"
              values={{
                searches: estimate.searches,
                points: estimate.points,
                keywords: keywords.length,
                cost: (
                  <strong className="font-mono">
                    {formatUsd(intl, estimate.costUsd)}
                  </strong>
                ),
              }}
            />
          </p>
          <p className="text-xs text-base-content/60">
            <FormattedMessage id="localSeo.run.confirmNote" />
          </p>
          <div className="flex justify-end gap-2">
            <button
              className="btn btn-ghost btn-sm"
              onClick={() => setDialog(null)}
            >
              <FormattedMessage id="localSeo.action.cancel" />
            </button>
            <button
              className="btn btn-primary btn-sm"
              disabled={run.isPending}
              onClick={() => run.mutate(estimate.searches)}
            >
              <FormattedMessage id="localSeo.run.confirmAction" />
            </button>
          </div>
        </Modal>
      )}

      {dialog === "delete" && (
        <Modal onClose={() => setDialog(null)} labelledBy="local-delete-title">
          <h2 id="local-delete-title" className="text-lg font-semibold">
            <FormattedMessage id="localSeo.delete.title" />
          </h2>
          <p className="text-sm">
            <FormattedMessage
              id="localSeo.delete.body"
              values={{ name: tracker.businessName }}
            />
          </p>
          <div className="flex justify-end gap-2">
            <button
              className="btn btn-ghost btn-sm"
              onClick={() => setDialog(null)}
            >
              <FormattedMessage id="localSeo.action.cancel" />
            </button>
            <button
              className="btn btn-error btn-sm"
              disabled={remove.isPending}
              onClick={() => remove.mutate()}
            >
              <FormattedMessage id="localSeo.action.delete" />
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
