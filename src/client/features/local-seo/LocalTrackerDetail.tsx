import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, MapPinOff, Pencil, Play, Trash2 } from "lucide-react";
import { FormattedMessage, useIntl } from "react-intl";
import { toast } from "sonner";
import { Page, Section } from "@/client/components/Page";
import {
  getErrorCode,
  getLocalizedErrorMessage,
} from "@/client/lib/error-messages";
import { Badge } from "@/client/ui/badge";
import { Button, buttonClass } from "@/client/ui/button";
import { Dialog } from "@/client/ui/dialog";
import { Empty } from "@/client/ui/empty";
import { Skeleton } from "@/client/ui/skeleton";
import {
  deleteLocalTracker,
  getLocalTracker,
  startLocalRun,
} from "@/serverFunctions/local-seo";
import {
  isLocalRunActive,
  localGridSpanKm,
  type LocalRankSource,
} from "@/shared/local-seo";
import { LocalGridGround } from "./LocalRankHeatmap";
import { LocalRunHistory } from "./LocalRunHistory";
import { LocalRunView } from "./LocalRunView";
import { LocalRunCost, LocalSourceMissing } from "./LocalSource";
import { LocalTrackerFormModal } from "./LocalTrackerFormModal";
import { localTrackersQueryKey } from "./LocalTrackerList";
import { LocalTrackerSetup } from "./LocalTrackerSetup";
import { formatArea, formatDistance, SCHEDULE_IDS } from "./localSeoLabels";

export function LocalTrackerDetail({
  projectId,
  trackerId,
}: {
  projectId: string;
  trackerId: string;
}) {
  const intl = useIntl();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [dialog, setDialog] = useState<"edit" | "run" | "delete" | null>(null);
  const [selectedRunId, setSelectedRunId] = useState<string | null>(null);
  const queryKey = ["localTracker", projectId, trackerId];
  const { data, isPending } = useQuery({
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
    mutationFn: (expected: {
      expectedSearches: number;
      expectedSource: LocalRankSource;
    }) => startLocalRun({ data: { projectId, trackerId, ...expected } }),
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
      void navigate({ to: "/p/$projectId/local-seo", params: { projectId } });
    },
    onError: (err) => {
      setDialog(null);
      errorToast(err, "localSeo.delete.error");
    },
  });

  const back = (
    <Link
      to="/p/$projectId/local-seo"
      params={{ projectId }}
      className={buttonClass("ghost", "sm", false, "-ml-3")}
    >
      <ArrowLeft />
      <FormattedMessage id="localSeo.action.back" />
    </Link>
  );

  if (!data) {
    return (
      <Page title={intl.formatMessage({ id: "nav.localSeo" })} back={back}>
        {isPending ? (
          <>
            <Skeleton className="h-24 rounded-2xl" />
            <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
              <Skeleton className="h-120 rounded-2xl" />
              <Skeleton className="h-64 rounded-2xl" />
            </div>
          </>
        ) : (
          <Empty
            bordered
            size="lg"
            icon={<MapPinOff />}
            title={intl.formatMessage({ id: "localSeo.detail.notFound" })}
          />
        )}
      </Page>
    );
  }

  const { tracker, keywords, runs, estimate, maxSearches, source } = data;
  const active = runs.some((entry) => isLocalRunActive(entry.status));
  const shownRunId =
    selectedRunId && runs.some((entry) => entry.id === selectedRunId)
      ? selectedRunId
      : (runs.find((entry) => entry.completed > 0) ?? runs[0])?.id;
  const canRun =
    !active &&
    !!source &&
    keywords.length > 0 &&
    estimate.searches <= maxSearches;
  const runButton = (
    <Button
      size="lg"
      icon={<Play />}
      disabled={!canRun}
      onClick={() => setDialog("run")}
    >
      <FormattedMessage id="localSeo.action.runNow" />
    </Button>
  );
  const setup = (
    <LocalTrackerSetup
      tracker={tracker}
      keywords={keywords}
      estimate={estimate}
      source={source}
    />
  );

  return (
    <Page
      back={back}
      title={tracker.businessName}
      badge={
        active ? (
          <Badge tone="info" dot>
            <FormattedMessage id="localSeo.run.inProgress" />
          </Badge>
        ) : null
      }
      description={
        <>
          {formatArea(intl, tracker, tracker.distanceUnit)}
          {" · "}
          <FormattedMessage id={SCHEDULE_IDS[tracker.scheduleInterval]} />
        </>
      }
      actions={
        <>
          <Button
            variant="secondary"
            size="lg"
            icon={<Trash2 />}
            disabled={active}
            aria-label={intl.formatMessage({ id: "localSeo.action.delete" })}
            onClick={() => setDialog("delete")}
          />
          <Button
            variant="secondary"
            size="lg"
            icon={<Pencil />}
            disabled={active}
            onClick={() => setDialog("edit")}
          >
            <FormattedMessage id="localSeo.action.edit" />
          </Button>
          {shownRunId ? runButton : null}
        </>
      }
    >
      {source ? null : <LocalSourceMissing />}

      {shownRunId ? (
        <LocalRunView
          key={shownRunId}
          projectId={projectId}
          trackerId={trackerId}
          runId={shownRunId}
          gridSize={tracker.gridSize}
          unit={tracker.distanceUnit}
          aside={
            <>
              <LocalRunHistory
                runs={runs}
                selectedRunId={shownRunId}
                onSelect={setSelectedRunId}
              />
              {setup}
            </>
          }
        />
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <Section
            title={intl.formatMessage({ id: "localSeo.heatmap.heading" })}
          >
            <LocalGridGround
              gridSize={tracker.gridSize}
              span={formatDistance(
                intl,
                localGridSpanKm(tracker.gridSize, tracker.spacingKm),
                tracker.distanceUnit,
              )}
            >
              <PlannedPoints gridSize={tracker.gridSize} />
            </LocalGridGround>
            <Empty
              size="sm"
              className="pb-2"
              title={intl.formatMessage({ id: "localSeo.history.empty" })}
              description={intl.formatMessage({ id: "localSeo.detail.noRuns" })}
              actions={runButton}
            />
          </Section>
          {setup}
        </div>
      )}

      {dialog === "edit" ? (
        <LocalTrackerFormModal
          projectId={projectId}
          tracker={tracker}
          keywords={keywords.map((keyword) => keyword.keyword)}
          source={source}
          onClose={() => setDialog(null)}
          onSaved={() => {
            setDialog(null);
            refresh();
          }}
        />
      ) : null}

      {source ? (
        <Dialog
          open={dialog === "run"}
          onOpenChange={() => setDialog(null)}
          title={intl.formatMessage({ id: "localSeo.run.confirmTitle" })}
          description={intl.formatMessage(
            { id: "localSeo.run.confirmBody" },
            {
              searches: estimate.searches,
              points: estimate.points,
              keywords: keywords.length,
            },
          )}
          footer={
            <>
              <Button variant="ghost" onClick={() => setDialog(null)}>
                <FormattedMessage id="localSeo.action.cancel" />
              </Button>
              <Button
                loading={run.isPending}
                onClick={() =>
                  run.mutate({
                    expectedSearches: estimate.searches,
                    expectedSource: source,
                  })
                }
              >
                <FormattedMessage id="localSeo.run.confirmAction" />
              </Button>
            </>
          }
        >
          <p className="rounded-xl bg-muted/70 px-4 py-3">
            <LocalRunCost source={source} dataforseoUsd={estimate.costUsd} />
          </p>
          <p className="mt-3 text-[13px] text-muted-foreground">
            <FormattedMessage id="localSeo.run.confirmNote" />
          </p>
        </Dialog>
      ) : null}

      <Dialog
        size="sm"
        open={dialog === "delete"}
        onOpenChange={() => setDialog(null)}
        title={intl.formatMessage({ id: "localSeo.delete.title" })}
        description={intl.formatMessage(
          { id: "localSeo.delete.body" },
          { name: tracker.businessName },
        )}
        footer={
          <>
            <Button variant="ghost" onClick={() => setDialog(null)}>
              <FormattedMessage id="localSeo.action.cancel" />
            </Button>
            <Button
              variant="destructive"
              loading={remove.isPending}
              onClick={() => remove.mutate()}
            >
              <FormattedMessage id="localSeo.action.delete" />
            </Button>
          </>
        }
      />
    </Page>
  );
}

/** Where the first run will search, before there is anything to show. */
function PlannedPoints({ gridSize }: { gridSize: number }) {
  return (
    <div
      aria-hidden
      className="grid"
      style={{ gridTemplateColumns: `repeat(${gridSize}, minmax(0, 1fr))` }}
    >
      {Array.from({ length: gridSize * gridSize }, (_, index) => (
        <span key={index} className="aspect-square p-[22%]">
          <span className="block size-full rounded-full border border-dashed border-foreground/30 bg-card" />
        </span>
      ))}
    </div>
  );
}
