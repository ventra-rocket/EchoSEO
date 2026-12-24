import { FormattedMessage, useIntl } from "react-intl";
import { Section } from "@/client/components/Page";
import { ShareBarRow } from "@/client/features/ai-search/components/ShareBarRow";
import { formatPlatformLabel } from "@/client/features/ai-search/platformLabels";
import type { BrandLookupResult } from "@/types/schemas/ai-search";

type ShareOfVoice = NonNullable<BrandLookupResult["shareOfVoice"]>;

const SHARE_PERCENT_OPTIONS = {
  style: "percent",
  maximumFractionDigits: 0,
} as const;

/**
 * Competitor Share of Voice leaderboard. The server sorts entries descending by
 * mentions and flags `isTarget`; this component only renders. Bars are scaled to
 * the leader (the exact % is shown on every row, so nothing is hidden) so a
 * dominant competitor reads as a full bar and small shares stay visible.
 */
export function BrandLookupShareOfVoice({
  shareOfVoice,
}: {
  shareOfVoice: ShareOfVoice;
}) {
  const intl = useIntl();
  const target = shareOfVoice.entries.find((entry) => entry.isTarget) ?? null;
  const maxPct = Math.max(
    0,
    ...shareOfVoice.entries.map((entry) => entry.sharePct ?? 0),
  );

  return (
    <Section
      flush
      className="flex flex-col [&>div:last-child]:flex [&>div:last-child]:flex-1 [&>div:last-child]:flex-col"
      title={<FormattedMessage id="aiBrandLookup.shareOfVoice.title" />}
      actions={
        target ? (
          <span className="text-[13px] text-muted-foreground">
            <span className="font-medium text-foreground">{target.label}</span>{" "}
            {target.sharePct == null ? (
              <FormattedMessage id="aiBrandLookup.shareOfVoice.noComparableData" />
            ) : (
              <FormattedMessage
                id="aiBrandLookup.shareOfVoice.targetShare"
                values={{
                  percent: intl.formatNumber(
                    target.sharePct / 100,
                    SHARE_PERCENT_OPTIONS,
                  ),
                }}
              />
            )}
          </span>
        ) : null
      }
    >
      <ul className="flex-1 divide-y divide-border">
        {shareOfVoice.entries.map((entry) => (
          <ShareBarRow
            key={entry.label}
            name={entry.label}
            isOwn={entry.isTarget}
            ownLabel={
              <FormattedMessage id="aiBrandLookup.shareOfVoice.youBadge" />
            }
            barPct={maxPct > 0 ? ((entry.sharePct ?? 0) / maxPct) * 100 : 0}
            // Null mentions = "no data"; render a dash, not zero.
            count={
              entry.mentions == null ? "—" : intl.formatNumber(entry.mentions)
            }
            share={
              entry.mentions == null || entry.sharePct == null
                ? "—"
                : intl.formatNumber(entry.sharePct / 100, SHARE_PERCENT_OPTIONS)
            }
          />
        ))}
      </ul>

      {/* Captions only the platforms actually summed — when one platform's
          cross_aggregated call failed, the leaderboard must not claim both. */}
      <p className="border-t border-border bg-muted/30 px-5 py-2.5 text-xs text-muted-foreground">
        <FormattedMessage
          id="aiBrandLookup.shareOfVoice.footer"
          values={{
            platforms: intl.formatList(
              shareOfVoice.platforms.map(formatPlatformLabel),
            ),
          }}
        />
      </p>
    </Section>
  );
}
