import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Globe } from "lucide-react";
import { useIntl } from "react-intl";
import { GoogleGlyph } from "@/client/features/gsc/GoogleGlyph";
import { CandidateRow, OutcomeRow } from "@/client/features/gsc/GscImportRows";
import { startGscLink } from "@/client/features/gsc/startGscLink";
import { getLocalizedErrorMessage } from "@/client/lib/error-messages";
import { Alert } from "@/client/ui/alert";
import { Button } from "@/client/ui/button";
import { Dialog } from "@/client/ui/dialog";
import { Empty } from "@/client/ui/empty";
import { SkeletonList } from "@/client/ui/skeleton";
import type { GscImportRow } from "@/server/features/gsc/services/GscSiteImportService";
import { importGscSites, listGscImportCandidates } from "@/serverFunctions/gsc";

/**
 * Bulk import of Search Console properties, one project per property.
 *
 * Unselectable properties are listed with a reason rather than filtered out: a
 * user looking for a site they know they own needs to see it and learn why it is
 * greyed out, not conclude that we failed to read their Google account.
 *
 * There is no summary toast. The result is a per-row table, because "3 of 5
 * imported" is the answer to a question nobody asked — which two, and why, is.
 */
export function GscImportModal({ onClose }: { onClose: () => void }) {
  const intl = useIntl();
  const queryClient = useQueryClient();
  const [selected, setSelected] = React.useState<Record<string, true>>({});
  const [startAudits, setStartAudits] = React.useState(false);
  const [rows, setRows] = React.useState<GscImportRow[] | null>(null);

  const candidatesQuery = useQuery({
    queryKey: ["gscImportCandidates"],
    queryFn: () => listGscImportCandidates(),
  });
  const candidates = candidatesQuery.data?.candidates ?? [];
  const requiresReconnect = Boolean(candidatesQuery.data?.requiresReconnect);
  const importable = candidates.filter((candidate) => candidate.block === null);
  const selectedUrls = Object.keys(selected);

  const importMutation = useMutation({
    mutationFn: () =>
      importGscSites({ data: { siteUrls: selectedUrls, startAudits } }),
    onSuccess: async (result) => {
      if (result.requiresReconnect) {
        await queryClient.invalidateQueries({
          queryKey: ["gscImportCandidates"],
        });
        return;
      }
      setRows(result.rows);
      setSelected({});
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["projects"] }),
        queryClient.invalidateQueries({ queryKey: ["gscImportCandidates"] }),
      ]);
    },
  });

  const busy = importMutation.isPending;

  if (rows) {
    return (
      <Dialog
        open
        sheet
        size="lg"
        className="max-h-[calc(100dvh-2rem)]"
        bodyClassName="border-t border-border"
        onOpenChange={onClose}
        title={intl.formatMessage({ id: "gsc.import.outcome.title" })}
        footer={
          <Button onClick={onClose}>
            {intl.formatMessage({ id: "gsc.import.outcome.done" })}
          </Button>
        }
      >
        <ul className="divide-y divide-border">
          {rows.map((row) => (
            <OutcomeRow key={row.siteUrl} row={row} />
          ))}
        </ul>
      </Dialog>
    );
  }

  const hasList =
    !candidatesQuery.isLoading &&
    !candidatesQuery.data?.apiDisabled &&
    !requiresReconnect &&
    !candidatesQuery.isError &&
    candidates.length > 0;
  const allSelected =
    importable.length > 0 && selectedUrls.length === importable.length;

  return (
    <Dialog
      open
      sheet
      size="lg"
      className="max-h-[calc(100dvh-2rem)]"
      bodyClassName="px-5 pt-2 pb-4"
      onOpenChange={() => {
        if (!busy) onClose();
      }}
      title={intl.formatMessage({ id: "gsc.import.title" })}
      description={intl.formatMessage({ id: "gsc.import.description" })}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={busy}>
            {intl.formatMessage({ id: "gsc.cancel" })}
          </Button>
          {hasList ? (
            <Button
              loading={busy}
              disabled={selectedUrls.length === 0}
              onClick={() => importMutation.mutate()}
            >
              {selectedUrls.length > 0
                ? intl.formatMessage(
                    { id: "gsc.import.submitButtonCount" },
                    { count: selectedUrls.length },
                  )
                : intl.formatMessage({ id: "gsc.import.submitButton" })}
            </Button>
          ) : null}
        </>
      }
    >
      {candidatesQuery.isLoading ? (
        <SkeletonList rows={4} />
      ) : candidatesQuery.data?.apiDisabled ? (
        <Alert tone="warning">
          {intl.formatMessage({ id: "gsc.failure.apiDisabled" })}
        </Alert>
      ) : requiresReconnect ? (
        <div className="space-y-4">
          <Alert tone="warning">
            {intl.formatMessage({ id: "gsc.import.reconnectPrompt.body" })}
          </Alert>
          <Button
            variant="secondary"
            size="lg"
            icon={<GoogleGlyph />}
            onClick={() => void startGscLink(window.location.href)}
          >
            {intl.formatMessage({ id: "gsc.import.reconnectPrompt.button" })}
          </Button>
        </div>
      ) : candidatesQuery.isError ? (
        <Alert tone="danger">
          {getLocalizedErrorMessage(
            intl,
            candidatesQuery.error,
            intl.formatMessage({ id: "gsc.import.loadError" }),
          )}
        </Alert>
      ) : candidates.length === 0 ? (
        <Empty
          size="sm"
          icon={<Globe />}
          title={intl.formatMessage({ id: "gsc.import.empty" })}
        />
      ) : (
        <div className="space-y-4">
          <div>
            <div className="mb-2 flex items-center justify-between gap-3">
              <Button
                variant="secondary"
                size="sm"
                disabled={busy || importable.length === 0}
                onClick={() =>
                  setSelected(
                    allSelected
                      ? {}
                      : Object.fromEntries(
                          importable.map((candidate) => [
                            candidate.siteUrl,
                            true as const,
                          ]),
                        ),
                  )
                }
              >
                {allSelected
                  ? intl.formatMessage({ id: "gsc.import.clearSelection" })
                  : intl.formatMessage(
                      { id: "gsc.import.selectAll" },
                      { count: importable.length },
                    )}
              </Button>
              <span className="text-[13px] text-muted-foreground tabular-nums">
                {intl.formatMessage(
                  { id: "gsc.import.selectedCount" },
                  { count: selectedUrls.length },
                )}
              </span>
            </div>
            <ul className="max-h-72 divide-y divide-border overflow-y-auto rounded-xl border border-border">
              {candidates.map((candidate) => (
                <CandidateRow
                  key={candidate.siteUrl}
                  candidate={candidate}
                  checked={Boolean(selected[candidate.siteUrl])}
                  disabled={busy}
                  onToggle={() =>
                    setSelected((current) => {
                      const next = { ...current };
                      if (next[candidate.siteUrl]) {
                        delete next[candidate.siteUrl];
                      } else {
                        next[candidate.siteUrl] = true;
                      }
                      return next;
                    })
                  }
                />
              ))}
            </ul>
          </div>

          <label className="flex cursor-pointer items-start gap-3">
            <input
              type="checkbox"
              className="checkbox checkbox-sm mt-0.5"
              checked={startAudits}
              disabled={busy}
              onChange={(event) => setStartAudits(event.target.checked)}
            />
            <span className="text-sm">
              {intl.formatMessage({ id: "gsc.import.startAudits.label" })}
              <span className="block text-[13px] text-muted-foreground">
                {intl.formatMessage({ id: "gsc.import.startAudits.hint" })}
              </span>
            </span>
          </label>

          {importMutation.isError ? (
            <Alert tone="danger">
              {getLocalizedErrorMessage(
                intl,
                importMutation.error,
                intl.formatMessage({ id: "gsc.import.submitError" }),
              )}
            </Alert>
          ) : null}
        </div>
      )}
    </Dialog>
  );
}
