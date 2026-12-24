import { FormattedMessage, useIntl } from "react-intl";
import { useSerpSource } from "@/client/features/access-gate/useSeoApiKeyStatus";
import { Button } from "@/client/ui/button";
import { Dialog } from "@/client/ui/dialog";
import type { RankTrackingConfig } from "@/types/schemas/rank-tracking";
import {
  estimateRankCheckCredits,
  devicesCount,
  KEYWORDS_PER_BATCH,
  SECONDS_PER_BATCH,
} from "@/shared/rank-tracking";

export function CheckConfirmModal({
  keywordCount,
  devices,
  serpDepth,
  isPending,
  onRunNow,
  onCancel,
}: {
  keywordCount: number;
  devices: RankTrackingConfig["devices"];
  serpDepth: number;
  isPending: boolean;
  onRunNow: () => void;
  onCancel: () => void;
}) {
  const intl = useIntl();
  const serpSource = useSerpSource();
  const { costUsd } = estimateRankCheckCredits(
    keywordCount,
    devices,
    serpDepth,
    "live",
    serpSource,
  );
  const dc = devicesCount(devices);
  const totalChecks = keywordCount * dc;
  const liveTime =
    Math.ceil(totalChecks / KEYWORDS_PER_BATCH) * SECONDS_PER_BATCH;

  return (
    <Dialog
      open
      sheet
      onOpenChange={onCancel}
      title={intl.formatMessage(
        { id: "rank.config.checkModal.title" },
        { count: keywordCount },
      )}
      description={intl.formatMessage(
        { id: "rank.config.checkModal.subtitle" },
        { count: keywordCount, deviceCount: dc, totalChecks },
      )}
      footer={
        <>
          <Button variant="ghost" onClick={onCancel}>
            <FormattedMessage id="rank.config.action.cancel" />
          </Button>
          <Button loading={isPending} onClick={onRunNow}>
            <FormattedMessage id="rank.config.checkModal.runNow" />
          </Button>
        </>
      }
    >
      <dl className="grid grid-cols-2 divide-x divide-border rounded-xl border border-border">
        <div className="px-4 py-3">
          <dt className="text-[13px] text-muted-foreground">
            <FormattedMessage id="rank.config.checkModal.costLabel" />
          </dt>
          <dd className="mt-1 text-xl font-semibold tracking-tight tabular-nums">
            <FormattedMessage
              id="rank.config.checkModal.cost"
              values={{
                amount: intl.formatNumber(costUsd, {
                  style: "currency",
                  currency: "USD",
                }),
              }}
            />
          </dd>
        </div>
        <div className="px-4 py-3">
          <dt className="text-[13px] text-muted-foreground">
            <FormattedMessage id="rank.config.checkModal.etaLabel" />
          </dt>
          <dd className="mt-1 text-xl font-semibold tracking-tight tabular-nums">
            <FormattedMessage
              id={
                liveTime < 60
                  ? "rank.config.checkModal.etaSeconds"
                  : "rank.config.checkModal.etaMinutes"
              }
              values={
                liveTime < 60
                  ? { seconds: liveTime }
                  : { minutes: Math.ceil(liveTime / 60) }
              }
            />
          </dd>
        </div>
      </dl>
      <p className="mt-3 pb-1 text-xs text-pretty text-muted-foreground">
        <FormattedMessage id="rank.config.costNote.extraRead" />
      </p>
    </Dialog>
  );
}
