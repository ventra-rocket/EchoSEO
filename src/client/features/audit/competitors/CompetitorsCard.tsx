import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FormattedMessage, useIntl } from "react-intl";
import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Section } from "@/client/components/Page";
import { getLocalizedErrorMessage } from "@/client/lib/error-messages";
import { Button } from "@/client/ui/button";
import { Input } from "@/client/ui/input";
import { SkeletonText } from "@/client/ui/skeleton";
import {
  addAuditCompetitor,
  listAuditCompetitors,
  removeAuditCompetitor,
} from "@/serverFunctions/audit";

const MAX_COMPETITORS = 3;

function hostOf(origin: string): string {
  try {
    return new URL(origin).host;
  } catch {
    return origin;
  }
}

/**
 * Declaring the competitors this site is measured against.
 *
 * Entered by hand on purpose. Working out who actually competes for a query
 * needs SERP data, which Google does not sell — so the alternative to a text
 * field is a third-party estimate presented as fact. The three domains a person
 * names are also the three a person will defend in a meeting.
 *
 * Gated by `access.canManage` at the call site, matching the server's
 * owner/admin check: each competitor added means crawling somebody else's site.
 */
export function CompetitorsCard({
  projectId,
  auditId,
}: {
  projectId: string;
  auditId: string;
}) {
  const intl = useIntl();
  const queryClient = useQueryClient();
  const [domain, setDomain] = useState("");
  const [label, setLabel] = useState("");

  const queryKey = ["audit-competitors", projectId, auditId];
  const competitorsQuery = useQuery({
    queryKey,
    queryFn: () => listAuditCompetitors({ data: { projectId, auditId } }),
  });

  const competitors = competitorsQuery.data ?? [];
  const invalidate = () => queryClient.invalidateQueries({ queryKey });

  const add = useMutation({
    mutationFn: () =>
      addAuditCompetitor({
        data: {
          projectId,
          auditId,
          domain: domain.trim(),
          label: label.trim() || undefined,
        },
      }),
    onSuccess: (competitor) => {
      toast.success(
        intl.formatMessage(
          { id: "audit.competitors.card.addedToast" },
          { host: hostOf(competitor.origin) },
        ),
      );
      setDomain("");
      setLabel("");
      void invalidate();
    },
    onError: (error) =>
      toast.error(
        getLocalizedErrorMessage(
          intl,
          error,
          intl.formatMessage({
            id: "audit.competitors.card.addErrorDefault",
          }),
        ),
      ),
  });

  const remove = useMutation({
    mutationFn: (competitorId: string) =>
      removeAuditCompetitor({ data: { projectId, auditId, competitorId } }),
    onSuccess: () => {
      toast.success(
        intl.formatMessage({ id: "audit.competitors.card.removedToast" }),
      );
      void invalidate();
    },
    onError: (error) =>
      toast.error(
        getLocalizedErrorMessage(
          intl,
          error,
          intl.formatMessage({
            id: "audit.competitors.card.removeErrorDefault",
          }),
        ),
      ),
  });

  const busy = add.isPending || remove.isPending;
  const isFull = competitors.length >= MAX_COMPETITORS;

  return (
    <Section
      flush
      title={<FormattedMessage id="audit.competitors.card.title" />}
      description={
        <FormattedMessage
          id="audit.competitors.card.description"
          values={{ max: MAX_COMPETITORS }}
        />
      }
    >
      {competitorsQuery.isPending ? (
        <div className="p-5">
          <SkeletonText
            lines={2}
            label={intl.formatMessage({ id: "audit.competitors.card.loading" })}
          />
        </div>
      ) : competitors.length > 0 ? (
        <ul className="divide-y divide-border border-b border-border">
          {competitors.map((competitor) => (
            <li
              key={competitor.id}
              className="flex items-center justify-between gap-3 px-5 py-3"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">
                  {competitor.label ?? hostOf(competitor.origin)}
                </p>
                <p className="truncate text-[13px] text-muted-foreground">
                  {hostOf(competitor.origin)}
                </p>
              </div>
              <Button
                variant="ghost"
                size="sm"
                icon={<Trash2 />}
                disabled={busy}
                onClick={() => remove.mutate(competitor.id)}
                aria-label={intl.formatMessage(
                  { id: "audit.competitors.card.remove" },
                  { host: hostOf(competitor.origin) },
                )}
              />
            </li>
          ))}
        </ul>
      ) : null}

      {isFull ? (
        <p className="px-5 py-3.5 text-[13px] text-muted-foreground">
          <FormattedMessage id="audit.competitors.card.limitReached" />
        </p>
      ) : (
        <form
          className="flex flex-col gap-2 px-5 py-4 sm:flex-row"
          onSubmit={(event) => {
            event.preventDefault();
            if (!busy && domain.trim()) add.mutate();
          }}
        >
          <Input
            placeholder={intl.formatMessage({
              id: "audit.competitors.card.domainPlaceholder",
            })}
            aria-label={intl.formatMessage({
              id: "audit.competitors.card.domainPlaceholder",
            })}
            value={domain}
            disabled={busy}
            onChange={(event) => setDomain(event.target.value)}
          />
          <Input
            className="sm:max-w-56"
            placeholder={intl.formatMessage({
              id: "audit.competitors.card.namePlaceholder",
            })}
            aria-label={intl.formatMessage({
              id: "audit.competitors.card.namePlaceholder",
            })}
            value={label}
            disabled={busy}
            onChange={(event) => setLabel(event.target.value)}
          />
          <Button
            type="submit"
            variant="secondary"
            icon={<Plus />}
            loading={add.isPending}
            disabled={busy || domain.trim().length === 0}
          >
            <FormattedMessage id="audit.competitors.card.add" />
          </Button>
        </form>
      )}
    </Section>
  );
}
