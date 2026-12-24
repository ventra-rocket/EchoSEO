import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Send, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { useIntl, type IntlShape } from "react-intl";
import { Section } from "@/client/components/Page";
import { Badge } from "@/client/ui/badge";
import { Button } from "@/client/ui/button";
import { cn } from "@/client/ui/lib/utils";
import {
  getIndexNowStatus,
  setupIndexNow,
  submitIndexNow,
  verifyIndexNowKey,
} from "@/serverFunctions/audit";
import type { KeyFileStatus } from "@/server/features/audit/indexnow/indexnow";

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

const ACTION_STATUS_LABEL_ID = {
  succeeded: "audit.indexnow.action.succeeded",
  failed: "audit.indexnow.action.failed",
} as const;

const KEY_FILE_STATUS_MESSAGE_ID: Record<KeyFileStatus, string> = {
  found: "audit.indexnow.keyFile.found",
  missing: "audit.indexnow.keyFile.missing",
  wrong_content: "audit.indexnow.keyFile.wrongContent",
  redirects: "audit.indexnow.keyFile.redirects",
  unreachable: "audit.indexnow.keyFile.unreachable",
  unknown: "audit.indexnow.keyFile.unknown",
};

/**
 * Owner/admin IndexNow surface for an audit's target: generate a key, host the
 * key file, verify it, and submit the audit's indexable URLs. IndexNow reaches
 * participating engines (Bing, Yandex, …) — not Google — and a receipt is
 * acceptance, not indexing. Gated by `access.canManage` at the call site.
 */
export function IndexNowCard({
  projectId,
  auditId,
}: {
  projectId: string;
  auditId: string;
}) {
  const intl = useIntl();
  const queryClient = useQueryClient();
  const statusQuery = useQuery({
    queryKey: ["indexnow-status", projectId, auditId],
    queryFn: () => getIndexNowStatus({ data: { projectId, auditId } }),
  });

  // Checked as soon as a key exists, so the card says whether the file is set
  // up instead of waiting for a click.
  const keyFileQueryKey = ["indexnow-keyfile", projectId, auditId];
  const keyFileQuery = useQuery({
    queryKey: keyFileQueryKey,
    queryFn: () => verifyIndexNowKey({ data: { projectId, auditId } }),
    enabled: Boolean(statusQuery.data?.key),
    retry: false,
    staleTime: 60_000,
  });
  const keyFileStatus = keyFileQuery.data?.keyFileStatus ?? null;

  const invalidate = () =>
    queryClient.invalidateQueries({
      queryKey: ["indexnow-status", projectId, auditId],
    });

  const setup = useMutation({
    mutationFn: () => setupIndexNow({ data: { projectId, auditId } }),
    onSuccess: () => {
      void invalidate();
    },
    onError: (error) =>
      toast.error(
        errorMessage(
          error,
          intl.formatMessage({ id: "audit.indexnow.setupError" }),
        ),
      ),
  });

  const recheck = async () => {
    const result = await keyFileQuery.refetch();
    if (result.error) {
      toast.error(
        errorMessage(
          result.error,
          intl.formatMessage({ id: "audit.indexnow.verificationFailedError" }),
        ),
      );
    } else if (result.data?.verified) {
      toast.success(intl.formatMessage({ id: "audit.indexnow.verifiedToast" }));
    } else {
      toast.error(
        intl.formatMessage({ id: "audit.indexnow.notReachableToast" }),
      );
    }
  };

  const submit = useMutation({
    mutationFn: () => submitIndexNow({ data: { projectId, auditId } }),
    onSuccess: (result) => {
      if (result.outcome === "not_verified") {
        queryClient.setQueryData(keyFileQueryKey, {
          verified: false,
          keyFileStatus: result.keyFileStatus,
        });
        toast.error(
          intl.formatMessage({ id: "audit.indexnow.notVerifiedToast" }),
        );
        return;
      }
      if (result.submittedCount === 0) {
        toast.info(intl.formatMessage({ id: "audit.indexnow.noUrlsToast" }));
      } else if (result.status === "succeeded") {
        toast.success(
          intl.formatMessage(
            { id: "audit.indexnow.submittedToast" },
            { count: result.submittedCount },
          ),
        );
      } else {
        toast.error(
          intl.formatMessage(
            { id: "audit.indexnow.returnedError" },
            {
              status:
                result.httpStatus != null
                  ? intl.formatNumber(result.httpStatus)
                  : intl.formatMessage({ id: "audit.indexnow.genericError" }),
            },
          ),
        );
      }
      void invalidate();
    },
    onError: (error) =>
      toast.error(
        errorMessage(
          error,
          intl.formatMessage({ id: "audit.indexnow.submissionFailedError" }),
        ),
      ),
  });

  const data = statusQuery.data;
  if (!data) return null;

  return (
    <Section
      title={intl.formatMessage({ id: "audit.indexnow.heading" })}
      description={intl.formatMessage({ id: "audit.indexnow.description" })}
    >
      {!data.key ? (
        <Button
          variant="secondary"
          loading={setup.isPending}
          onClick={() => setup.mutate()}
        >
          {intl.formatMessage({ id: "audit.indexnow.setupButton" })}
        </Button>
      ) : (
        <div className="space-y-4">
          <dl className="space-y-3 text-[13px]">
            <CodeRow
              label={intl.formatMessage({
                id: "audit.indexnow.hostFileInstructions",
              })}
              value={data.keyLocation ?? ""}
            />
            <CodeRow
              label={intl.formatMessage({
                id: "audit.indexnow.fileContentsLabel",
              })}
              value={data.key}
            />
          </dl>

          {keyFileQuery.isFetching ? (
            <p className="text-[13px] text-muted-foreground">
              {intl.formatMessage({ id: "audit.indexnow.keyFile.checking" })}
            </p>
          ) : keyFileStatus ? (
            <p
              className={cn(
                "text-[13px]",
                keyFileStatus === "found"
                  ? "text-emerald-700 dark:text-emerald-300"
                  : "text-amber-800 dark:text-amber-300",
              )}
            >
              {intl.formatMessage({
                id: KEY_FILE_STATUS_MESSAGE_ID[keyFileStatus],
              })}
            </p>
          ) : null}

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              icon={<ShieldCheck />}
              loading={keyFileQuery.isFetching}
              onClick={() => void recheck()}
            >
              {intl.formatMessage({
                id: "audit.indexnow.checkVerificationButton",
              })}
            </Button>
            <Button
              variant="secondary"
              icon={<Send />}
              loading={submit.isPending}
              disabled={data.submittableCount === 0}
              onClick={() => submit.mutate()}
            >
              {intl.formatMessage(
                { id: "audit.indexnow.submitButton" },
                { count: data.submittableCount },
              )}
            </Button>
          </div>

          {data.recentActions.length > 0 && (
            <div className="border-t border-border pt-3">
              <h3 className="text-[13px] font-medium">
                {intl.formatMessage({
                  id: "audit.indexnow.recentSubmissionsHeading",
                })}
              </h3>
              <ul className="mt-1 divide-y divide-border text-[13px]">
                {data.recentActions.map((action) => (
                  <ActionRow key={action.id} action={action} intl={intl} />
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </Section>
  );
}

function CodeRow({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="mt-1 rounded-lg bg-muted px-3 py-2 font-mono text-xs break-all">
        {value}
      </dd>
    </div>
  );
}

function ActionRow({
  action,
  intl,
}: {
  action: {
    id: string;
    createdAt: string;
    submittedCount: number;
    status: "succeeded" | "failed";
  };
  intl: IntlShape;
}) {
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
      <span className="flex-1 text-muted-foreground">
        {intl.formatDate(action.createdAt, {
          dateStyle: "medium",
          timeStyle: "short",
        })}
      </span>
      <span className="tabular-nums">
        {intl.formatMessage(
          { id: "audit.indexnow.actionSubmittedCount" },
          { count: action.submittedCount },
        )}
      </span>
      <Badge tone={action.status === "succeeded" ? "success" : "danger"}>
        {intl.formatMessage({ id: ACTION_STATUS_LABEL_ID[action.status] })}
      </Badge>
    </li>
  );
}
