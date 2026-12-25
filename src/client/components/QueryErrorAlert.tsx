import { RotateCw } from "lucide-react";
import { FormattedMessage } from "react-intl";
import { Alert } from "@/client/ui/alert";
import { Button } from "@/client/ui/button";

/**
 * A failed read that the reader can retry in place, instead of a screen that
 * stays blank or spins forever after one network blip.
 */
export function QueryErrorAlert({
  message,
  onRetry,
  isRetrying = false,
}: {
  message: string;
  onRetry: () => void;
  isRetrying?: boolean;
}) {
  return (
    <Alert tone="danger">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5">
        <span className="min-w-0 break-words">{message}</span>
        <Button
          variant="secondary"
          size="sm"
          icon={<RotateCw />}
          loading={isRetrying}
          onClick={onRetry}
        >
          <FormattedMessage id="common.action.retry" />
        </Button>
      </div>
    </Alert>
  );
}
