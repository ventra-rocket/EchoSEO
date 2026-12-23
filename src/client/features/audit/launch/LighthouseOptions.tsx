import { useQuery } from "@tanstack/react-query";
import { FormattedMessage, useIntl } from "react-intl";
import type { useLaunchController } from "@/client/features/audit/launch/useLaunchController";
import { getLighthouseStatus } from "@/serverFunctions/config";

export function LighthouseOptions({
  launchForm,
}: {
  launchForm: ReturnType<typeof useLaunchController>["launchForm"];
}) {
  const intl = useIntl();
  // Lighthouse runs on PageSpeed Insights with the deployment's key. Only a
  // known "no key" shows the setup hint, so it doesn't flash while loading.
  const lighthouseStatus = useQuery({
    queryKey: ["lighthouseStatus"],
    queryFn: () => getLighthouseStatus(),
    staleTime: 5 * 60_000,
  });
  const lighthouseAvailable = lighthouseStatus.data?.available === true;

  return (
    <div className="rounded-lg border border-base-300 bg-base-200/20 p-3 space-y-2">
      <label className="label cursor-pointer justify-start gap-2 p-0">
        <launchForm.Field name="runLighthouse">
          {(field) => (
            <input
              type="checkbox"
              className="toggle toggle-sm toggle-primary"
              checked={Boolean(field.state.value)}
              disabled={!lighthouseAvailable}
              onChange={(event) => field.handleChange(event.target.checked)}
            />
          )}
        </launchForm.Field>
        <span
          className="text-sm font-medium text-base-content/80"
          title={intl.formatMessage({
            id: "audit.chrome.launch.lighthouseTooltip",
          })}
        >
          <FormattedMessage id="audit.chrome.launch.includeLighthouse" />
        </span>
      </label>

      {lighthouseStatus.data?.available !== false ? (
        <launchForm.Subscribe
          selector={(snapshot) => snapshot.values.runLighthouse}
        >
          {(runLighthouse) =>
            runLighthouse ? (
              <div className="space-y-1">
                <p className="text-xs text-base-content/60">
                  <FormattedMessage id="audit.chrome.launch.lighthouseSampleNote" />
                </p>
              </div>
            ) : null
          }
        </launchForm.Subscribe>
      ) : (
        <p className="text-xs text-base-content/60">
          <FormattedMessage id="audit.chrome.launch.lighthouseNeedsKey" />
        </p>
      )}
    </div>
  );
}
