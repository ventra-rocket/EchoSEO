import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { RotateCcw } from "lucide-react";
import { useIntl } from "react-intl";
import {
  FilterGroup,
  FilterNumberInput,
  FilterTextInput,
} from "@/client/features/domain/components/DomainFilterFields";
import {
  debugDomain,
  useDomainRenderDebug,
} from "@/client/features/domain/domainDebug";
import { MAX_DATAFORSEO_FILTER_CONDITIONS } from "@/types/schemas/domain";
import type { MessageId } from "@/client/i18n/messages";
import { Alert } from "@/client/ui/alert";
import { Badge } from "@/client/ui/badge";
import { Button } from "@/client/ui/button";

type FilterValues = Record<string, string>;

type FilterTextField<TValues extends FilterValues> = {
  key: keyof TValues;
  labelId: MessageId;
  placeholderId: MessageId;
};

type FilterRangeField<TValues extends FilterValues> = {
  titleId: MessageId;
  minKey: keyof TValues;
  maxKey: keyof TValues;
  step?: string;
};

type Props<TValues extends FilterValues> = {
  debugName: string;
  activeFilterCount: number;
  appliedFilters: TValues;
  fields: ReadonlyArray<keyof TValues>;
  textFields: ReadonlyArray<FilterTextField<TValues>>;
  rangeFields: ReadonlyArray<FilterRangeField<TValues>>;
  countConditions: (values: TValues) => number;
  onApply: (values: TValues) => void;
  onClear: () => void;
  /** Extra feature-specific controls (toggles etc.) bound to the draft. */
  renderExtra?: (
    draft: TValues,
    setValue: (key: keyof TValues, value: string) => void,
  ) => ReactNode;
};

export function DomainFilterPanel<TValues extends FilterValues>({
  debugName,
  activeFilterCount,
  appliedFilters,
  fields,
  textFields,
  rangeFields,
  countConditions,
  onApply,
  onClear,
  renderExtra,
}: Props<TValues>) {
  const intl = useIntl();
  const appliedKey = useMemo(
    () => fields.map((key) => appliedFilters[key]).join("|"),
    [appliedFilters, fields],
  );
  const [draftFilters, setDraftFilters] = useState(appliedFilters);
  useEffect(() => {
    setDraftFilters(appliedFilters);
    // appliedKey covers content changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appliedKey]);

  const meta = useMemo(
    () =>
      getFilterMeta({
        values: draftFilters,
        appliedFilters,
        fields,
        countConditions,
      }),
    [appliedFilters, countConditions, draftFilters, fields],
  );
  useDomainRenderDebug(debugName, {
    activeFilterCount,
    conditionCount: meta.conditionCount,
    dirtyCount: meta.dirtyCount,
  });
  const applyFilters = useCallback(() => {
    if (meta.overLimit) return;
    debugDomain(`${debugName}:apply`, {
      conditionCount: meta.conditionCount,
      dirtyCount: meta.dirtyCount,
      draftFilters,
    });
    onApply(draftFilters);
  }, [
    debugName,
    draftFilters,
    meta.conditionCount,
    meta.dirtyCount,
    meta.overLimit,
    onApply,
  ]);
  const cancelFilterEdits = useCallback(() => {
    debugDomain(`${debugName}:cancel`);
    setDraftFilters(appliedFilters);
  }, [appliedFilters, debugName]);
  const resetFilters = useCallback(() => {
    debugDomain(`${debugName}:clear`);
    // Also clear unapplied draft edits — when the applied filters are already
    // empty, the applied-sync effect won't fire (appliedKey is unchanged).
    setDraftFilters((current) => {
      const next = { ...current };
      for (const key of fields) Object.assign(next, { [key]: "" });
      return next;
    });
    onClear();
  }, [debugName, fields, onClear]);
  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (event.key !== "Enter") return;
    // Let buttons (Cancel, toggles) handle their own Enter activation.
    if (event.target instanceof HTMLButtonElement) return;
    if (meta.overLimit) return;
    event.preventDefault();
    applyFilters();
  };
  const handleValueChange = useCallback(
    (key: keyof TValues, value: string) => {
      debugDomain(`${debugName}:draft-change`, {
        field: String(key),
        valueLength: value.length,
      });
      setDraftFilters((current) => ({ ...current, [key]: value }));
    },
    [debugName],
  );

  const minPlaceholder = intl.formatMessage({
    id: "domainTables.filterPanel.min",
  });
  const maxPlaceholder = intl.formatMessage({
    id: "domainTables.filterPanel.max",
  });

  return (
    <div
      className="flex flex-col gap-4 border-b border-border bg-background/60 px-5 py-4"
      onKeyDown={handleKeyDown}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-sm font-semibold tracking-tight">
            {intl.formatMessage({ id: "domainTables.filterPanel.title" })}
          </p>
          {activeFilterCount > 0 ? (
            <Badge tone="success" size="sm">
              {intl.formatMessage(
                { id: "domainTables.filterPanel.activeCount" },
                { count: activeFilterCount },
              )}
            </Badge>
          ) : null}
          {meta.dirtyCount > 0 ? (
            <Badge tone="warning" size="sm">
              {intl.formatMessage(
                { id: "domainTables.filterPanel.unappliedCount" },
                { count: meta.dirtyCount },
              )}
            </Badge>
          ) : null}
        </div>
        <Button
          variant="ghost"
          size="sm"
          icon={<RotateCcw />}
          onClick={resetFilters}
          disabled={activeFilterCount === 0 && !meta.isDirty}
        >
          {intl.formatMessage({ id: "domainTables.filterPanel.clearAll" })}
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {textFields.map((field) => (
          <FilterTextInput
            key={String(field.key)}
            label={intl.formatMessage({ id: field.labelId })}
            placeholder={intl.formatMessage({ id: field.placeholderId })}
            value={draftFilters[field.key]}
            onChange={(value) => handleValueChange(field.key, value)}
          />
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-[repeat(auto-fit,minmax(11rem,1fr))]">
        {rangeFields.map((field) => (
          <FilterGroup
            key={String(field.minKey)}
            title={intl.formatMessage({ id: field.titleId })}
          >
            <div className="grid grid-cols-2 gap-2">
              <FilterNumberInput
                value={draftFilters[field.minKey]}
                onChange={(value) => handleValueChange(field.minKey, value)}
                placeholder={minPlaceholder}
                step={field.step}
              />
              <FilterNumberInput
                value={draftFilters[field.maxKey]}
                onChange={(value) => handleValueChange(field.maxKey, value)}
                placeholder={maxPlaceholder}
                step={field.step}
              />
            </div>
          </FilterGroup>
        ))}
      </div>

      {renderExtra ? renderExtra(draftFilters, handleValueChange) : null}

      {meta.overLimit ? (
        <Alert tone="warning">
          {intl.formatMessage(
            { id: "domainTables.filterPanel.overLimit" },
            {
              count: meta.conditionCount,
              max: MAX_DATAFORSEO_FILTER_CONDITIONS,
            },
          )}
        </Alert>
      ) : null}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[13px] text-muted-foreground tabular-nums">
          {intl.formatMessage(
            { id: "domainTables.filterPanel.conditionCount" },
            {
              count: meta.conditionCount,
              max: MAX_DATAFORSEO_FILTER_CONDITIONS,
            },
          )}
        </span>
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            onClick={cancelFilterEdits}
            disabled={!meta.isDirty}
          >
            {intl.formatMessage({ id: "domainTables.filterPanel.cancel" })}
          </Button>
          <Button
            onClick={applyFilters}
            disabled={!meta.isDirty || meta.overLimit}
            title={
              meta.overLimit
                ? intl.formatMessage(
                    { id: "domainTables.filterPanel.applyDisabledTitle" },
                    { max: MAX_DATAFORSEO_FILTER_CONDITIONS },
                  )
                : undefined
            }
          >
            {intl.formatMessage({ id: "domainTables.filterPanel.apply" })}
          </Button>
        </div>
      </div>
    </div>
  );
}

function getFilterMeta<TValues extends FilterValues>({
  values,
  appliedFilters,
  fields,
  countConditions,
}: {
  values: TValues;
  appliedFilters: TValues;
  fields: ReadonlyArray<keyof TValues>;
  countConditions: (values: TValues) => number;
}) {
  const conditionCount = countConditions(values);
  const dirtyCount = fields.reduce(
    (acc, key) =>
      acc + (values[key].trim() !== appliedFilters[key].trim() ? 1 : 0),
    0,
  );
  return {
    conditionCount,
    dirtyCount,
    isDirty: dirtyCount > 0,
    overLimit: conditionCount > MAX_DATAFORSEO_FILTER_CONDITIONS,
  };
}
