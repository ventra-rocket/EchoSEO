import { FormattedMessage, FormattedNumber } from "react-intl";
import type { LaunchRequest } from "@/client/features/audit/launch/types";
import { Button } from "@/client/ui/button";
import { Dialog } from "@/client/ui/dialog";

/** Confirms a large crawl before it starts. Open while a launch is waiting. */
export function LargeCrawlConfirmModal({
  launch,
  isStarting,
  onConfirm,
  onCancel,
}: {
  launch: LaunchRequest | null;
  isStarting: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  if (!launch) return null;
  return (
    <Dialog
      open
      onOpenChange={() => {
        if (!isStarting) onCancel();
      }}
      title={
        <FormattedMessage
          id="audit.chrome.launch.confirmTitle"
          values={{ maxPages: <FormattedNumber value={launch.maxPages} /> }}
        />
      }
      description={
        <FormattedMessage
          id="audit.chrome.launch.confirmBody"
          values={{ startUrl: launch.startUrl }}
        />
      }
      footer={
        <>
          <Button variant="ghost" onClick={onCancel} disabled={isStarting}>
            <FormattedMessage id="audit.chrome.launch.cancel" />
          </Button>
          <Button onClick={onConfirm} loading={isStarting}>
            <FormattedMessage id="audit.chrome.launch.confirmStart" />
          </Button>
        </>
      }
    />
  );
}
