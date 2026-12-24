import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ChevronRight, MapPin, Plus } from "lucide-react";
import { FormattedDate, FormattedMessage, useIntl } from "react-intl";
import { Page, Section } from "@/client/components/Page";
import { QueryErrorAlert } from "@/client/components/QueryErrorAlert";
import { getLocalizedErrorMessage } from "@/client/lib/error-messages";
import { Badge } from "@/client/ui/badge";
import { Button } from "@/client/ui/button";
import { Empty } from "@/client/ui/empty";
import { SkeletonList } from "@/client/ui/skeleton";
import { listLocalTrackers } from "@/serverFunctions/local-seo";
import { LocalSourceMissing } from "./LocalSource";
import {
  formatArea,
  RUN_STATUS_IDS,
  RUN_STATUS_TONE,
  SCHEDULE_IDS,
  skipReasonId,
} from "./localSeoLabels";

type Tracker = Awaited<
  ReturnType<typeof listLocalTrackers>
>["trackers"][number];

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
  const { data, isPending, isFetching, error, refetch } = useQuery({
    queryKey: localTrackersQueryKey(projectId),
    queryFn: () => listLocalTrackers({ data: { projectId } }),
  });
  const addButton = (
    <Button size="lg" icon={<Plus />} onClick={onAdd}>
      <FormattedMessage id="localSeo.action.addBusiness" />
    </Button>
  );

  return (
    <Page
      title={intl.formatMessage({ id: "nav.localSeo" })}
      description={intl.formatMessage({ id: "localSeo.page.subtitle" })}
      actions={data?.trackers.length ? addButton : null}
    >
      {data && !data.source ? <LocalSourceMissing /> : null}
      {isPending ? (
        <Section>
          <SkeletonList rows={3} />
        </Section>
      ) : !data ? (
        <QueryErrorAlert
          message={getLocalizedErrorMessage(
            intl,
            error,
            intl.formatMessage({ id: "common.error.default" }),
          )}
          onRetry={() => void refetch()}
          isRetrying={isFetching}
        />
      ) : data.trackers.length === 0 ? (
        <Empty
          bordered
          size="lg"
          icon={<MapPin />}
          title={intl.formatMessage({ id: "localSeo.list.empty.title" })}
          description={intl.formatMessage({ id: "localSeo.list.empty.body" })}
          actions={addButton}
        />
      ) : (
        <Section
          flush
          title={
            <span className="flex items-center gap-2">
              <FormattedMessage id="localSeo.list.heading" />
              <Badge size="sm">{intl.formatNumber(data.trackers.length)}</Badge>
            </span>
          }
        >
          <ul className="divide-y divide-border">
            {data.trackers.map((tracker) => (
              <TrackerRow
                key={tracker.id}
                projectId={projectId}
                tracker={tracker}
              />
            ))}
          </ul>
        </Section>
      )}
    </Page>
  );
}

function TrackerRow({
  projectId,
  tracker,
}: {
  projectId: string;
  tracker: Tracker;
}) {
  const intl = useIntl();
  const skipId = skipReasonId(tracker.lastSkipReason);
  const { latestRun } = tracker;
  return (
    <li>
      <Link
        to="/p/$projectId/local-seo/$trackerId"
        params={{ projectId, trackerId: tracker.id }}
        className="group flex items-center gap-4 px-5 py-4 transition-colors outline-none hover:bg-muted/50 focus-visible:bg-muted/50"
      >
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-muted text-foreground max-sm:hidden">
          <MapPin className="size-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium">
            {tracker.businessName}
          </span>
          <span className="mt-0.5 block text-[13px] text-muted-foreground">
            {formatArea(intl, tracker, tracker.distanceUnit)}
            {" · "}
            <FormattedMessage
              id="localSeo.list.keywordCount"
              values={{ count: tracker.keywordCount }}
            />
            {" · "}
            <FormattedMessage id={SCHEDULE_IDS[tracker.scheduleInterval]} />
          </span>
          {skipId ? (
            <span className="mt-1 block text-[13px] text-amber-700 dark:text-amber-300">
              <FormattedMessage id={skipId} />
            </span>
          ) : null}
        </span>
        {latestRun ? (
          <span className="flex shrink-0 flex-col items-end gap-1">
            <Badge tone={RUN_STATUS_TONE[latestRun.status]} dot>
              <FormattedMessage id={RUN_STATUS_IDS[latestRun.status]} />
            </Badge>
            <span className="text-xs text-muted-foreground max-sm:hidden">
              <FormattedDate value={latestRun.createdAt} dateStyle="medium" />
            </span>
          </span>
        ) : (
          <Badge className="shrink-0">
            <FormattedMessage id="localSeo.list.neverRun" />
          </Badge>
        )}
        <ChevronRight className="size-4 shrink-0 text-muted-foreground/60 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
      </Link>
    </li>
  );
}
