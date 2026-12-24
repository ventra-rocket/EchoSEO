import { ChevronRight } from "lucide-react";
import { useState } from "react";
import { FormattedMessage, useIntl } from "react-intl";
import { clearSubmitError } from "@/client/features/audit/launch/clearSubmitError";
import type { useLaunchController } from "@/client/features/audit/launch/useLaunchController";
import { getFieldError } from "@/client/lib/forms";
import { cn } from "@/client/ui/lib/utils";
import { Textarea } from "@/client/ui/textarea";
import {
  MAX_EXCLUDE_PATHS,
  splitExcludePathsInput,
} from "@/shared/audit-scope";

/** Folded away: most audits crawl everything. */
export function ExcludePathsField({
  launchForm,
}: {
  launchForm: ReturnType<typeof useLaunchController>["launchForm"];
}) {
  const intl = useIntl();
  const [open, setOpen] = useState(false);
  return (
    <launchForm.Field name="excludePathsInput">
      {(field) => {
        const error = getFieldError(field.state.meta.errors);
        const count = splitExcludePathsInput(field.state.value).length;
        return (
          <div className="border-t border-border">
            <button
              type="button"
              aria-expanded={open || Boolean(error)}
              aria-controls="audit-exclude-paths-panel"
              onClick={() => setOpen((current) => !current)}
              className="flex w-full cursor-pointer items-center gap-2 px-5 py-3 text-left text-[13px] font-medium text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:bg-muted/50 focus-visible:text-foreground"
            >
              <ChevronRight
                aria-hidden
                className={cn(
                  "size-4 transition-transform motion-reduce:transition-none",
                  (open || error) && "rotate-90",
                )}
              />
              <FormattedMessage id="audit.chrome.launch.excludePathsLabel" />
              {count > 0 ? (
                <span className="text-foreground tabular-nums">{count}</span>
              ) : null}
            </button>
            {open || error ? (
              <div
                id="audit-exclude-paths-panel"
                className="space-y-1.5 px-5 pb-5"
              >
                <Textarea
                  id="audit-exclude-paths"
                  minRows={3}
                  className="font-mono"
                  aria-label={intl.formatMessage({
                    id: "audit.chrome.launch.excludePathsLabel",
                  })}
                  aria-describedby="audit-exclude-paths-hint"
                  aria-invalid={Boolean(error)}
                  placeholder={intl.formatMessage({
                    id: "audit.chrome.launch.excludePathsPlaceholder",
                  })}
                  value={field.state.value}
                  onChange={(event) => {
                    field.handleChange(event.target.value);
                    clearSubmitError(launchForm);
                  }}
                />
                <p
                  id="audit-exclude-paths-hint"
                  className={cn(
                    "text-xs",
                    error
                      ? "text-red-600 dark:text-red-400"
                      : "text-muted-foreground",
                  )}
                >
                  {error ?? (
                    <FormattedMessage
                      id="audit.chrome.launch.excludePathsHint"
                      values={{ max: MAX_EXCLUDE_PATHS }}
                    />
                  )}
                </p>
              </div>
            ) : null}
          </div>
        );
      }}
    </launchForm.Field>
  );
}
