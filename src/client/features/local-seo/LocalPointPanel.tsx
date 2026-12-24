import { FormattedMessage, useIntl } from "react-intl";
import { Section } from "@/client/components/Page";
import { Badge } from "@/client/ui/badge";
import { cn } from "@/client/ui/lib/utils";
import type { LocalGridCell } from "@/server/features/local-seo/localRunGrid";
import {
  localPointOffsetKm,
  type LocalDistanceUnit,
  type LocalRankSource,
} from "@/shared/local-seo";
import { localCellClass, localCellText } from "./LocalRankHeatmap";
import { formatDistance, pointErrorId } from "./localSeoLabels";

/** What one point of the grid found: its rank and who is listed there. */
export function LocalPointPanel({
  cell,
  run,
  source,
  unit,
  className,
}: {
  className?: string;
  cell: LocalGridCell;
  run: { latitude: number; longitude: number };
  source: LocalRankSource;
  unit: LocalDistanceUnit;
}) {
  const intl = useIntl();
  return (
    <Section
      className={className}
      title={intl.formatMessage({ id: "localSeo.point.heading" })}
      description={intl.formatMessage({ id: "localSeo.cell.pickHint" })}
    >
      <div aria-live="polite">
        <div className="flex items-center gap-3">
          <span
            aria-hidden
            className={cn(
              "grid size-11 shrink-0 place-items-center rounded-full text-base font-semibold tabular-nums",
              localCellClass(cell),
            )}
          >
            {localCellText(cell)}
          </span>
          <div className="min-w-0">
            <p className="text-sm font-medium">
              {cell.status === "failed" ? (
                <FormattedMessage id={pointErrorId(cell.error, source)} />
              ) : cell.status === "pending" ? (
                <FormattedMessage id="localSeo.cell.pending" />
              ) : cell.rank == null ? (
                <FormattedMessage
                  id="localSeo.cell.notFound"
                  values={{ count: cell.resultsCount ?? 0 }}
                />
              ) : (
                <FormattedMessage
                  id="localSeo.cell.rank"
                  values={{ rank: cell.rank }}
                />
              )}
            </p>
            <p className="text-[13px] text-muted-foreground">
              <PointOffset cell={cell} run={run} unit={unit} />
            </p>
          </div>
        </div>
        {cell.topListings.length > 0 ? (
          <ol className="mt-4 border-t border-border pt-2">
            {cell.topListings.map((listing, index) => {
              const isBusiness =
                !listing.sponsored &&
                listing.rank != null &&
                listing.rank === cell.rank;
              return (
                <li
                  key={`${listing.title}-${index}`}
                  className={cn(
                    "-mx-2 flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-[13px]",
                    isBusiness && "bg-primary/10 font-medium",
                  )}
                >
                  <span className="w-7 shrink-0 text-right text-muted-foreground tabular-nums">
                    {listing.sponsored ? (
                      <Badge size="sm">
                        <FormattedMessage id="localSeo.listing.sponsored" />
                      </Badge>
                    ) : (
                      listing.rank
                    )}
                  </span>
                  <span className="min-w-0 truncate" title={listing.title}>
                    {listing.title}
                  </span>
                </li>
              );
            })}
          </ol>
        ) : null}
        <p className="mt-3 border-t border-border pt-3 text-xs text-muted-foreground tabular-nums">
          {cell.latitude}, {cell.longitude}
        </p>
      </div>
    </Section>
  );
}

function PointOffset({
  cell,
  run,
  unit,
}: {
  cell: LocalGridCell;
  run: { latitude: number; longitude: number };
  unit: LocalDistanceUnit;
}) {
  const intl = useIntl();
  const { north, east } = localPointOffsetKm(run, cell);
  if (north === 0 && east === 0) {
    return <FormattedMessage id="localSeo.legend.center" />;
  }
  return (
    <FormattedMessage
      id="localSeo.cell.offset"
      values={{
        vertical: formatDistance(intl, Math.abs(north), unit),
        horizontal: formatDistance(intl, Math.abs(east), unit),
        ns: intl.formatMessage({
          id: north >= 0 ? "localSeo.dir.north" : "localSeo.dir.south",
        }),
        ew: intl.formatMessage({
          id: east >= 0 ? "localSeo.dir.east" : "localSeo.dir.west",
        }),
      }}
    />
  );
}
