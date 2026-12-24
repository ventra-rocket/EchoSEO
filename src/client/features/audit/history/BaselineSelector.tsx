import { useIntl } from "react-intl";
import { parseAuditTimestamp } from "@/client/features/audit/shared";
import { Select } from "@/client/ui/select";
import type { ComparableSnapshot } from "@/server/features/audit/services/AuditComparisonService";

/**
 * Picks which past crawl the current one is compared against. The default
 * (empty value) lets the server auto-pick the most recent comparable crawl.
 *
 * `requireMaterialized` reflects what the consuming comparison actually needs.
 * The issue delta needs a baseline whose issues materialized, so it disables the
 * others (shown, not hidden, with a reason). Page-fact changes don't — a
 * snapshot's page facts are sealed regardless of materialization — so they pass
 * false and every earlier crawl is selectable. Either way the server enforces
 * the same rule; the flag only keeps the menu honest about what will work.
 */
export function BaselineSelector({
  snapshots,
  value,
  onChange,
  requireMaterialized = true,
}: {
  snapshots: ComparableSnapshot[];
  value: string | undefined;
  onChange: (baselineAuditId: string | undefined) => void;
  requireMaterialized?: boolean;
}) {
  const intl = useIntl();
  // Only earlier crawls are valid baselines: the delta reads "changes since the
  // baseline", so a later crawl would invert added/resolved. The server rejects
  // a newer baseline too; this keeps it off the menu in the first place.
  const current = snapshots.find((snapshot) => snapshot.isCurrent);
  const options = snapshots.filter(
    (snapshot) =>
      !snapshot.isCurrent && (!current || snapshot.sealedAt < current.sealedAt),
  );
  if (options.length === 0) return null;

  return (
    <label className="flex flex-none items-center gap-2 text-[13px] text-muted-foreground">
      <span className="whitespace-nowrap">
        {intl.formatMessage({ id: "audit.history.baselineSelector.label" })}
      </span>
      <Select
        size="sm"
        className="max-w-60"
        value={value ?? ""}
        onChange={(event) => onChange(event.target.value || undefined)}
        options={[
          {
            value: "",
            label: intl.formatMessage({
              id: "audit.history.baselineSelector.auto",
            }),
          },
          ...options.map((snapshot) => {
            const disabled = requireMaterialized && !snapshot.materialized;
            const label = intl.formatMessage(
              { id: "audit.history.baselineSelector.option" },
              {
                date: intl.formatDate(parseAuditTimestamp(snapshot.sealedAt), {
                  dateStyle: "medium",
                }),
                count: snapshot.pagesCrawled,
              },
            );
            return {
              value: snapshot.auditId,
              disabled,
              label: disabled
                ? label +
                  intl.formatMessage({
                    id: "audit.history.baselineSelector.analysisPending",
                  })
                : label,
            };
          }),
        ]}
      />
    </label>
  );
}
