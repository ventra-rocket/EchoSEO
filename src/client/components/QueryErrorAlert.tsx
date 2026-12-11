import { AlertCircle, RotateCw } from "lucide-react";
import { FormattedMessage } from "react-intl";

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
    <div className="alert alert-error" role="alert">
      <AlertCircle className="size-5 shrink-0" />
      <span>{message}</span>
      <button
        type="button"
        className="btn btn-sm"
        onClick={onRetry}
        disabled={isRetrying}
      >
        {isRetrying ? (
          <span className="loading loading-spinner loading-xs" />
        ) : (
          <RotateCw className="size-4" />
        )}
        <FormattedMessage id="common.action.retry" />
      </button>
    </div>
  );
}
