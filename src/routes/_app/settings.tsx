import { createFileRoute } from "@tanstack/react-router";
import { Monitor, Moon, Sun } from "lucide-react";
import { useState } from "react";
import { FormattedMessage, useIntl } from "react-intl";
import { toast } from "sonner";
import { Page, Section } from "@/client/components/Page";
import type { MessageId } from "@/client/i18n/messages";
import { DataForSeoKeyCard } from "@/client/features/seo-credentials/DataForSeoKeyCard";
import { type ThemePreference, useThemePreference } from "@/client/lib/theme";
import { SegmentedControl } from "@/client/ui/segmented-control";
import { SettingsRow } from "@/client/ui/settings-row";
import { Switch } from "@/client/ui/switch";
import { authClient, useSession } from "@/lib/auth-client";
import { isHostedClientAuthMode } from "@/lib/auth-mode";
import { version } from "../../../package.json";

export const Route = createFileRoute("/_app/settings")({
  component: SettingsPage,
});

const THEME_OPTIONS: {
  value: ThemePreference;
  labelId: MessageId;
  icon: typeof Sun;
}[] = [
  { value: "system", labelId: "common.theme.system", icon: Monitor },
  { value: "light", labelId: "common.theme.light", icon: Sun },
  { value: "dark", labelId: "common.theme.dark", icon: Moon },
];

function SettingsPage() {
  const intl = useIntl();
  const isHosted = isHostedClientAuthMode();
  const { themePreference, setThemePreference } = useThemePreference();
  const { data: session, isPending: isSessionPending } = useSession();
  const [isSaving, setIsSaving] = useState(false);

  const analyticsEnabled = session?.user?.analyticsOptedOut !== true;

  async function updateAnalyticsPreference(enabled: boolean) {
    setIsSaving(true);
    try {
      const result = await authClient.updateUser({
        analyticsOptedOut: !enabled,
      });
      if (result.error) {
        toast.error(
          intl.formatMessage({
            id: "projectsSettings.settings.analyticsUpdateError",
          }),
        );
      } else {
        toast.success(
          intl.formatMessage({
            id: enabled
              ? "projectsSettings.settings.analyticsEnabledToast"
              : "projectsSettings.settings.analyticsDisabledToast",
          }),
        );
      }
    } catch {
      toast.error(
        intl.formatMessage({
          id: "projectsSettings.settings.analyticsUpdateError",
        }),
      );
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <Page width="narrow" title={intl.formatMessage({ id: "account.settings" })}>
      <Section
        title={intl.formatMessage({
          id: "projectsSettings.settings.appearance",
        })}
      >
        <SettingsRow label={intl.formatMessage({ id: "common.theme.title" })}>
          <SegmentedControl
            aria-label={intl.formatMessage({
              id: "common.theme.preferenceAria",
            })}
            className="max-sm:w-full max-sm:[&_svg]:hidden"
            value={themePreference}
            onValueChange={(value) => {
              const option = THEME_OPTIONS.find(
                (entry) => entry.value === value,
              );
              if (option) setThemePreference(option.value);
            }}
            options={THEME_OPTIONS.map(({ value, labelId, icon: Icon }) => ({
              value,
              label: intl.formatMessage({ id: labelId }),
              icon: <Icon />,
            }))}
          />
        </SettingsRow>
      </Section>

      <DataForSeoKeyCard />

      {isHosted ? (
        <Section
          title={intl.formatMessage({
            id: "projectsSettings.settings.analytics",
          })}
        >
          <div className="flex items-start justify-between gap-6 pt-1">
            <div>
              <p className="text-[13.5px] font-medium">
                <FormattedMessage id="projectsSettings.settings.analyticsPitch" />
              </p>
              <p className="mt-0.5 text-[13px] text-muted-foreground">
                <FormattedMessage id="projectsSettings.settings.analyticsDescription" />
              </p>
            </div>
            <Switch
              checked={analyticsEnabled}
              disabled={isSessionPending || isSaving || !session?.user}
              onCheckedChange={(enabled) => {
                void updateAnalyticsPreference(enabled);
              }}
              aria-label={intl.formatMessage({
                id: "projectsSettings.settings.analyticsToggleAria",
              })}
            />
          </div>
        </Section>
      ) : (
        // Self-hosters have no release channel to check and often no shell
        // into the container. Surfacing the version here is what makes a bug
        // report actionable.
        <Section
          title={intl.formatMessage({ id: "projectsSettings.settings.about" })}
        >
          <div className="flex items-center justify-between gap-6 pt-1 text-[13.5px]">
            <span className="font-medium">
              <FormattedMessage id="projectsSettings.settings.version" />
            </span>
            <span className="text-muted-foreground tabular-nums">
              v{version}
            </span>
          </div>
        </Section>
      )}
    </Page>
  );
}
