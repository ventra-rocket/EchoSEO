import type { ReactNode } from "react";
import { FormattedDate, FormattedMessage, useIntl } from "react-intl";
import { Section } from "@/client/components/Page";
import { Badge } from "@/client/ui/badge";
import type { getLocalTracker } from "@/serverFunctions/local-seo";
import { LocalRunCost } from "./LocalSource";
import { formatArea, SCHEDULE_IDS } from "./localSeoLabels";

/** What every run of this tracker searches, and what that takes. */
export function LocalTrackerSetup({
  tracker,
  keywords,
  estimate,
  source,
}: Pick<
  Awaited<ReturnType<typeof getLocalTracker>>,
  "tracker" | "keywords" | "estimate" | "source"
>) {
  const intl = useIntl();
  return (
    <Section title={intl.formatMessage({ id: "localSeo.setup.heading" })}>
      <dl className="space-y-3 text-[13px]">
        <Item label={intl.formatMessage({ id: "localSeo.setup.keywords" })}>
          <span className="flex flex-wrap gap-1.5">
            {keywords.map(({ keyword }) => (
              <Badge
                key={keyword}
                className="max-w-full whitespace-normal text-foreground"
              >
                {keyword}
              </Badge>
            ))}
          </span>
        </Item>
        <Item label={intl.formatMessage({ id: "localSeo.form.area.heading" })}>
          {formatArea(intl, tracker, tracker.distanceUnit)}
          <span className="block text-muted-foreground tabular-nums">
            <FormattedMessage
              id="localSeo.run.center"
              values={{ lat: tracker.latitude, lng: tracker.longitude }}
            />
          </span>
        </Item>
        <Item label={intl.formatMessage({ id: "localSeo.form.schedule" })}>
          <FormattedMessage id={SCHEDULE_IDS[tracker.scheduleInterval]} />
          {tracker.nextCheckAt && tracker.scheduleInterval !== "manual" ? (
            <span className="block text-muted-foreground">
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
            </span>
          ) : null}
        </Item>
        {tracker.cid ? (
          <Item label={intl.formatMessage({ id: "localSeo.setup.cid" })}>
            <span className="tabular-nums">{tracker.cid}</span>
          </Item>
        ) : null}
      </dl>
      <p className="mt-4 border-t border-border pt-3 text-[13px] text-pretty text-muted-foreground">
        <FormattedMessage
          id="localSeo.estimate.perRun"
          values={{
            points: estimate.points,
            keywords: keywords.length,
            searches: estimate.searches,
          }}
        />
        {source ? (
          <>
            {" "}
            <LocalRunCost source={source} dataforseoUsd={estimate.costUsd} />
          </>
        ) : null}
      </p>
    </Section>
  );
}

function Item({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="mb-1 text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </div>
  );
}
