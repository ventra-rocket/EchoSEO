import { useState } from "react";
import { RotateCcw } from "lucide-react";
import { FormattedMessage, useIntl } from "react-intl";
import type { TextFilter } from "@/client/features/search-performance/searchPerformanceQueries";
import type { MessageId } from "@/client/i18n/messages";
import { SEARCH_PERFORMANCE_TEXT_MATCHES } from "@/types/schemas/search-performance";

export type TextFilters = {
  pageFilter?: TextFilter;
  queryFilter?: TextFilter;
};

type Operator = TextFilter["operator"];

const MATCH_MESSAGE_IDS: Record<Operator, MessageId> = {
  contains: "searchPerf.textFilter.contains",
  equals: "searchPerf.textFilter.equals",
};

function toFilter(operator: Operator, text: string): TextFilter | undefined {
  const expression = text.trim();
  return expression ? { operator, expression } : undefined;
}

function TextFilterField({
  label,
  matchLabel,
  placeholder,
  operator,
  text,
  onOperatorChange,
  onTextChange,
}: {
  label: string;
  matchLabel: string;
  placeholder: string;
  operator: Operator;
  text: string;
  onOperatorChange: (operator: Operator) => void;
  onTextChange: (text: string) => void;
}) {
  const intl = useIntl();
  return (
    <div className="space-y-1.5">
      <span className="text-[11px] font-semibold uppercase tracking-wide text-base-content/60">
        {label}
      </span>
      <div className="flex flex-col gap-2 sm:flex-row">
        <select
          aria-label={matchLabel}
          className="select select-bordered select-sm w-full bg-base-100 sm:w-40 sm:shrink-0"
          value={operator}
          onChange={(event) =>
            onOperatorChange(
              event.target.value === "equals" ? "equals" : "contains",
            )
          }
        >
          {SEARCH_PERFORMANCE_TEXT_MATCHES.map((match) => (
            <option key={match} value={match}>
              {intl.formatMessage({ id: MATCH_MESSAGE_IDS[match] })}
            </option>
          ))}
        </select>
        <input
          className="input input-bordered input-sm w-full min-w-0 bg-base-100 sm:flex-1"
          aria-label={label}
          value={text}
          maxLength={4096}
          placeholder={placeholder}
          onChange={(event) => onTextChange(event.target.value)}
        />
      </div>
    </div>
  );
}

/**
 * Page and query text filters. Edits stay a draft until applied; the parent
 * remounts this panel whenever the applied filters change so the draft
 * restarts from them. Discover and Google News have no queries to filter.
 */
export function SearchPerformanceTextFilters({
  value,
  showQuery,
  onApply,
}: {
  value: TextFilters;
  showQuery: boolean;
  onApply: (filters: TextFilters) => void;
}) {
  const intl = useIntl();
  const [pageText, setPageText] = useState(value.pageFilter?.expression ?? "");
  const [pageOperator, setPageOperator] = useState<Operator>(
    value.pageFilter?.operator ?? "contains",
  );
  const [queryText, setQueryText] = useState(
    value.queryFilter?.expression ?? "",
  );
  const [queryOperator, setQueryOperator] = useState<Operator>(
    value.queryFilter?.operator ?? "contains",
  );
  const draft: TextFilters = {
    pageFilter: toFilter(pageOperator, pageText),
    queryFilter: showQuery ? toFilter(queryOperator, queryText) : undefined,
  };
  const isDirty =
    JSON.stringify(draft) !==
    JSON.stringify({
      pageFilter: value.pageFilter,
      queryFilter: value.queryFilter,
    });
  const hasApplied = Boolean(value.pageFilter || value.queryFilter);

  return (
    <form
      id="search-performance-filters"
      className="space-y-3 border-b border-base-300 bg-base-200/30 px-4 py-3"
      onSubmit={(event) => {
        event.preventDefault();
        onApply(draft);
      }}
    >
      <div className={`grid gap-3 ${showQuery ? "md:grid-cols-2" : ""}`}>
        <TextFilterField
          label={intl.formatMessage({ id: "searchPerf.textFilter.page" })}
          matchLabel={intl.formatMessage({
            id: "searchPerf.textFilter.pageMatch",
          })}
          placeholder={intl.formatMessage({
            id: "searchPerf.textFilter.pagePlaceholder",
          })}
          operator={pageOperator}
          text={pageText}
          onOperatorChange={setPageOperator}
          onTextChange={setPageText}
        />
        {showQuery ? (
          <TextFilterField
            label={intl.formatMessage({ id: "searchPerf.textFilter.query" })}
            matchLabel={intl.formatMessage({
              id: "searchPerf.textFilter.queryMatch",
            })}
            placeholder={intl.formatMessage({
              id: "searchPerf.textFilter.queryPlaceholder",
            })}
            operator={queryOperator}
            text={queryText}
            onOperatorChange={setQueryOperator}
            onTextChange={setQueryText}
          />
        ) : null}
      </div>
      <p className="text-xs text-base-content/70">
        <FormattedMessage id="searchPerf.textFilter.help" />
      </p>
      <div className="flex items-center justify-end gap-2">
        <button
          type="button"
          className="btn btn-ghost btn-sm gap-1"
          disabled={!hasApplied && !isDirty}
          onClick={() => {
            setPageText("");
            setPageOperator("contains");
            setQueryText("");
            setQueryOperator("contains");
            if (hasApplied) onApply({});
          }}
        >
          <RotateCcw className="size-3.5" />
          <FormattedMessage id="searchPerf.textFilter.clear" />
        </button>
        <button
          type="submit"
          className="btn btn-primary btn-sm"
          disabled={!isDirty}
        >
          <FormattedMessage id="searchPerf.textFilter.apply" />
        </button>
      </div>
    </form>
  );
}
