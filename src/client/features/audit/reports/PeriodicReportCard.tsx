import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useIntl } from "react-intl";
import { Section } from "@/client/components/Page";
import { Badge } from "@/client/ui/badge";
import { Button } from "@/client/ui/button";
import { Field, Input } from "@/client/ui/input";
import { SegmentedControl } from "@/client/ui/segmented-control";
import {
  getReportSubscription,
  saveReportSubscription,
  setReportSubscriptionEnabled,
} from "@/serverFunctions/reports";

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

/**
 * Owner/admin control for the weekly report: who receives it, and whether the
 * scheduled crawl runs at all.
 *
 * The email address is a plain field rather than "send to me", because the
 * common case is an agency routing the report to a client or a shared inbox.
 * The panel says out loud that switching this on starts a weekly crawl — that
 * is real spend and a real request against the customer's site, so it should
 * not be a surprise discovered from server logs.
 *
 * Gated by `access.canManage` at the call site, matching the server's
 * owner/admin check.
 */
export function PeriodicReportCard({
  projectId,
  auditId,
}: {
  projectId: string;
  auditId: string;
}) {
  const intl = useIntl();
  const queryClient = useQueryClient();
  const [email, setEmail] = useState("");
  const [locale, setLocale] = useState<"en" | "vi">("en");

  const subscriptionQuery = useQuery({
    queryKey: ["report-subscription", projectId, auditId],
    queryFn: () => getReportSubscription({ data: { projectId, auditId } }),
  });

  const subscription = subscriptionQuery.data ?? null;

  // Seed the form from the server exactly once per loaded subscription. Binding
  // the input straight to query data would discard what the user is typing on
  // every refetch.
  useEffect(() => {
    if (!subscription) return;
    setEmail(subscription.recipientEmail);
    setLocale(subscription.locale);
  }, [subscription]);

  const invalidate = () =>
    queryClient.invalidateQueries({
      queryKey: ["report-subscription", projectId, auditId],
    });

  const save = useMutation({
    mutationFn: () =>
      saveReportSubscription({
        data: { projectId, auditId, recipientEmail: email.trim(), locale },
      }),
    onSuccess: () => {
      toast.success(intl.formatMessage({ id: "audit.reports.enabledToast" }));
      void invalidate();
    },
    onError: (error) =>
      toast.error(
        errorMessage(
          error,
          intl.formatMessage({ id: "audit.reports.saveError" }),
        ),
      ),
  });

  const toggle = useMutation({
    mutationFn: (enabled: boolean) =>
      setReportSubscriptionEnabled({ data: { projectId, auditId, enabled } }),
    onSuccess: (result) => {
      toast.success(
        intl.formatMessage({
          id: result?.enabled
            ? "audit.reports.resumedToast"
            : "audit.reports.pausedToast",
        }),
      );
      void invalidate();
    },
    onError: (error) =>
      toast.error(
        errorMessage(
          error,
          intl.formatMessage({ id: "audit.reports.scheduleError" }),
        ),
      ),
  });

  const busy = save.isPending || toggle.isPending;
  const emailIsValid = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim());
  // A footer one-click unsubscribe belongs to the recipient, so there is no
  // "resume" for it. The only way back is deliberately re-entering the address,
  // which is what `save` does.
  const optedOut = Boolean(subscription?.unsubscribedAt);

  return (
    <Section
      title={
        <span className="flex items-center gap-2">
          {intl.formatMessage({ id: "audit.reports.heading" })}
          {subscription ? (
            <Badge
              dot
              tone={subscription.enabled && !optedOut ? "success" : "neutral"}
            >
              {intl.formatMessage({
                id:
                  subscription.enabled && !optedOut
                    ? "audit.reports.stateOn"
                    : "audit.reports.stateOff",
              })}
            </Badge>
          ) : null}
        </span>
      }
      description={intl.formatMessage({ id: "audit.reports.description" })}
    >
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (!busy && emailIsValid) save.mutate();
        }}
      >
        <Field
          id="weekly-report-email"
          label={intl.formatMessage({ id: "audit.reports.recipientLabel" })}
        >
          <Input
            id="weekly-report-email"
            type="email"
            placeholder={intl.formatMessage({
              id: "audit.reports.emailPlaceholder",
            })}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            disabled={busy}
          />
        </Field>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-[13px] font-medium">
            {intl.formatMessage({ id: "language.label" })}
          </span>
          <SegmentedControl
            aria-label={intl.formatMessage({ id: "language.label" })}
            value={locale}
            onValueChange={(next) => setLocale(next === "vi" ? "vi" : "en")}
            disabled={busy}
            options={[
              {
                value: "en",
                label: intl.formatMessage({ id: "language.english" }),
              },
              {
                value: "vi",
                label: intl.formatMessage({ id: "language.vietnamese" }),
              },
            ]}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="submit"
            variant="secondary"
            loading={save.isPending}
            disabled={busy || !emailIsValid}
          >
            {intl.formatMessage({
              id: subscription
                ? optedOut
                  ? "audit.reports.askAgainButton"
                  : "audit.reports.saveButton"
                : "audit.reports.turnOnButton",
            })}
          </Button>

          {subscription && !optedOut ? (
            <Button
              variant="ghost"
              loading={toggle.isPending}
              disabled={busy}
              onClick={() => toggle.mutate(!subscription.enabled)}
            >
              {intl.formatMessage({
                id: subscription.enabled
                  ? "audit.reports.pauseButton"
                  : "audit.reports.resumeButton",
              })}
            </Button>
          ) : null}
        </div>

        {subscription ? (
          <p className="text-[13px] text-muted-foreground">
            {optedOut
              ? intl.formatMessage(
                  { id: "audit.reports.unsubscribedStatus" },
                  {
                    email: subscription.recipientEmail,
                    date: intl.formatDate(subscription.unsubscribedAt ?? "", {
                      dateStyle: "medium",
                    }),
                  },
                )
              : subscription.enabled
                ? intl.formatMessage(
                    { id: "audit.reports.activeStatus" },
                    { maxPages: subscription.maxPages },
                  )
                : intl.formatMessage({ id: "audit.reports.pausedStatus" })}
            {subscription.lastSentAt
              ? intl.formatMessage(
                  { id: "audit.reports.lastSentSuffix" },
                  {
                    date: intl.formatDate(subscription.lastSentAt, {
                      dateStyle: "medium",
                    }),
                  },
                )
              : null}
          </p>
        ) : null}
      </form>
    </Section>
  );
}
