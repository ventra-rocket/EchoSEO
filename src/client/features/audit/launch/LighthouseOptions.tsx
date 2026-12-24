import { useQuery } from "@tanstack/react-query";
import { FormattedMessage, useIntl } from "react-intl";
import type { useLaunchController } from "@/client/features/audit/launch/useLaunchController";
import { Switch } from "@/client/ui/switch";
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
  const needsKey = lighthouseStatus.data?.available === false;

  return (
    <launchForm.Field name="runLighthouse">
      {(field) => (
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <label
              htmlFor="audit-run-lighthouse"
              className="text-[13px] font-medium"
            >
              <FormattedMessage id="audit.chrome.launch.includeLighthouse" />
            </label>
            <p className="mt-0.5 text-xs text-pretty text-muted-foreground">
              {intl.formatMessage({
                id: needsKey
                  ? "audit.chrome.launch.lighthouseNeedsKey"
                  : field.state.value
                    ? "audit.chrome.launch.lighthouseSampleNote"
                    : "audit.chrome.launch.lighthouseTooltip",
              })}
            </p>
          </div>
          <Switch
            id="audit-run-lighthouse"
            checked={Boolean(field.state.value)}
            disabled={!lighthouseAvailable}
            onCheckedChange={(checked) => field.handleChange(checked)}
          />
        </div>
      )}
    </launchForm.Field>
  );
}
