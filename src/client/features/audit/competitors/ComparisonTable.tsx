import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FormattedMessage, useIntl } from "react-intl";
import { useState } from "react";
import { Play } from "lucide-react";
import { toast } from "sonner";
import { Section } from "@/client/components/Page";
import { getLocalizedErrorMessage } from "@/client/lib/error-messages";
import { Button } from "@/client/ui/button";
import { SkeletonList } from "@/client/ui/skeleton";
import {
  getCompetitorComparison,
  runCompetitorComparison,
  setCompetitorPageUrl,
} from "@/serverFunctions/audit";
import {
  CompetitorPairRow,
  Disclosure,
  UnpairedUrlRow,
} from "@/client/features/audit/competitors/ComparisonTableRows";

/**
 * Page-against-page comparison against the competitors declared for this site.
 *
 * Both columns come from the same rule engine over the same eleven on-page and
 * technical rules, which is the whole point: a table where each side was judged
 * by a different function would look identical and mean nothing.
 *
 * Core Web Vitals, cross-page and GEO rules are absent by design, and the card
 * says so rather than leaving a reader to assume they passed.
 */
export function ComparisonTable({
  projectId,
  auditId,
  canManage,
}: {
  projectId: string;
  auditId: string;
  canManage: boolean;
}) {
  const intl = useIntl();
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<string | null>(null);
  const [draftUrl, setDraftUrl] = useState("");

  const queryKey = ["competitor-comparison", projectId, auditId];
  const comparisonQuery = useQuery({
    queryKey,
    queryFn: () => getCompetitorComparison({ data: { projectId, auditId } }),
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey });

  const run = useMutation({
    mutationFn: () => runCompetitorComparison({ data: { projectId, auditId } }),
    onSuccess: (result) => {
      toast.success(
        intl.formatMessage(
          { id: "audit.competitors.table.compareToastSuccess" },
          { count: result.competitors },
        ),
      );
      void invalidate();
    },
    onError: (error) =>
      toast.error(
        getLocalizedErrorMessage(
          intl,
          error,
          intl.formatMessage({
            id: "audit.competitors.table.compareErrorDefault",
          }),
        ),
      ),
  });

  const savePair = useMutation({
    mutationFn: (input: {
      competitorId: string;
      pageId?: string;
      ourUrl?: string;
    }) =>
      setCompetitorPageUrl({
        data: {
          projectId,
          auditId,
          competitorId: input.competitorId,
          pageId: input.pageId ?? null,
          ourUrl: input.ourUrl ?? null,
          theirUrl: draftUrl.trim(),
        },
      }),
    onSuccess: () => {
      toast.success(
        intl.formatMessage({ id: "audit.competitors.table.pairingSaved" }),
      );
      setEditing(null);
      setDraftUrl("");
      void invalidate();
    },
    onError: (error) =>
      toast.error(
        getLocalizedErrorMessage(
          intl,
          error,
          intl.formatMessage({
            id: "audit.competitors.table.saveUrlErrorDefault",
          }),
        ),
      ),
  });

  const competitors = comparisonQuery.data ?? [];
  const busy = run.isPending || savePair.isPending;

  if (comparisonQuery.isPending) {
    return (
      <Section title={<FormattedMessage id="audit.competitors.table.title" />}>
        <SkeletonList
          rows={2}
          label={intl.formatMessage({ id: "audit.competitors.table.loading" })}
        />
      </Section>
    );
  }

  if (competitors.length === 0) return null;

  return (
    <Section
      flush
      title={<FormattedMessage id="audit.competitors.table.title" />}
      description={
        <FormattedMessage id="audit.competitors.table.description" />
      }
      actions={
        canManage ? (
          <Button
            variant="secondary"
            icon={<Play />}
            loading={run.isPending}
            disabled={busy}
            onClick={() => run.mutate()}
          >
            <FormattedMessage id="audit.competitors.table.runComparison" />
          </Button>
        ) : null
      }
    >
      {competitors.map((competitor) => {
        const host = new URL(competitor.origin).host;
        return (
          <section
            key={competitor.competitorId}
            className="border-b border-border last:border-b-0"
          >
            <h3 className="flex flex-wrap items-baseline gap-x-2 bg-muted/40 px-5 py-2.5 text-[13px] font-medium">
              {competitor.label}
              {competitor.label === host ? null : (
                <span className="font-normal text-muted-foreground">
                  {host}
                </span>
              )}
            </h3>

            {competitor.pairs.length === 0 ? (
              <p className="px-5 py-4 text-sm text-muted-foreground">
                <FormattedMessage id="audit.competitors.table.noPagePairs" />
              </p>
            ) : (
              <div className="divide-y divide-border">
                {competitor.pairs.map((pair) => (
                  <CompetitorPairRow
                    key={pair.pageId}
                    competitor={competitor}
                    pair={pair}
                    canManage={canManage}
                    editing={editing}
                    draftUrl={draftUrl}
                    busy={busy}
                    onDraftUrlChange={setDraftUrl}
                    onStartEditing={() => {
                      setEditing(pair.pageId);
                      setDraftUrl(pair.theirUrl);
                    }}
                    onCancelEditing={() => setEditing(null)}
                    onSave={() =>
                      savePair.mutate({
                        competitorId: competitor.competitorId,
                        pageId: pair.pageId,
                      })
                    }
                  />
                ))}
              </div>
            )}

            {canManage && competitor.unpairedOurUrls.length > 0 && (
              <Disclosure
                className="border-t border-border"
                summary={
                  <span className="text-[13px] text-muted-foreground">
                    <FormattedMessage
                      id="audit.competitors.table.unpairedSummary"
                      values={{
                        count: competitor.unpairedOurUrls.length,
                        host,
                      }}
                    />
                  </span>
                }
              >
                <div className="space-y-2 px-5 pb-4">
                  {competitor.unpairedOurUrls.map((ourUrl) => (
                    <UnpairedUrlRow
                      key={ourUrl}
                      competitor={competitor}
                      ourUrl={ourUrl}
                      editing={editing}
                      draftUrl={draftUrl}
                      busy={busy}
                      onDraftUrlChange={setDraftUrl}
                      onStartEditing={() => {
                        setEditing(ourUrl);
                        setDraftUrl(competitor.origin);
                      }}
                      onCancelEditing={() => setEditing(null)}
                      onSave={() =>
                        savePair.mutate({
                          competitorId: competitor.competitorId,
                          ourUrl,
                        })
                      }
                    />
                  ))}
                </div>
              </Disclosure>
            )}
          </section>
        );
      })}
    </Section>
  );
}
