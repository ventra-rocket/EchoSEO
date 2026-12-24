import { Info, Search } from "lucide-react";
import { FormattedMessage, useIntl } from "react-intl";
import { LocationSelect } from "@/client/components/LocationSelect";
import {
  isResultLimit,
  normalizeKeywordMode,
} from "@/client/features/keywords/keywordSearchParams";
import {
  MAX_KEYWORDS_PER_SUBMIT,
  RESULT_LIMITS,
} from "@/client/features/keywords/keywordResearchTypes";
import { isLabsLocationCode } from "@/client/features/keywords/locations";
import { getFieldError } from "@/client/lib/forms";
import { Button } from "@/client/ui/button";
import { focusRing } from "@/client/ui/lib/utils";
import { Select } from "@/client/ui/select";
import { Switch } from "@/client/ui/switch";
import { Textarea } from "@/client/ui/textarea";
import { Tooltip } from "@/client/ui/tooltip";
import type { KeywordResearchControllerState } from "./types";

type Props = {
  controller: KeywordResearchControllerState;
};

const ERROR_ID = "keyword-research-error";

export function KeywordResearchSearchBar({ controller }: Props) {
  const { controlsForm, handleSearchSubmit } = controller;
  const intl = useIntl();

  return (
    // Not clipped: the country list opens out of it.
    <form
      className="rounded-2xl border border-border bg-card shadow-xs"
      onSubmit={handleSearchSubmit}
    >
      <div className="flex flex-col gap-2.5 p-3 sm:flex-row sm:items-start sm:p-4">
        <controlsForm.Field name="keyword">
          {(field) => {
            const keywordError = getFieldError(field.state.meta.errors);
            return (
              <div className="min-w-0 flex-1">
                <div className="relative">
                  <Search
                    aria-hidden
                    className="pointer-events-none absolute top-2.5 left-3.5 z-10 size-4 text-muted-foreground pointer-coarse:top-3.5"
                  />
                  <Textarea
                    autosize
                    minRows={1}
                    maxRows={MAX_KEYWORDS_PER_SUBMIT}
                    invalid={Boolean(keywordError)}
                    aria-describedby={keywordError ? ERROR_ID : undefined}
                    aria-label={intl.formatMessage({
                      id: "keywordResearch.searchBar.keywordLabel",
                    })}
                    className="block min-h-9 py-2 pl-10 text-sm leading-5 pointer-coarse:py-3"
                    placeholder={intl.formatMessage({
                      id: "keywordResearch.searchBar.keywordPlaceholder",
                    })}
                    value={field.state.value}
                    onChange={(event) => field.handleChange(event.target.value)}
                    onKeyDown={(event) => {
                      // Cmd/Ctrl+Enter submits without leaving a stray newline.
                      // Bare Enter stays as the textarea default (insert newline)
                      // so multi-keyword input remains discoverable.
                      if (
                        event.key === "Enter" &&
                        (event.metaKey || event.ctrlKey)
                      ) {
                        event.preventDefault();
                        void controlsForm.handleSubmit();
                      }
                    }}
                  />
                </div>
                {keywordError ? (
                  <p
                    id={ERROR_ID}
                    className="mt-1.5 text-[13px] text-red-600 dark:text-red-400"
                  >
                    {keywordError}
                  </p>
                ) : null}
              </div>
            );
          }}
        </controlsForm.Field>
        <controlsForm.Field name="locationCode">
          {(field) => (
            <LocationSelect
              value={field.state.value}
              onChange={(code) => field.handleChange(code)}
              className="w-full sm:w-52 sm:shrink-0"
            />
          )}
        </controlsForm.Field>
        <Button type="submit" size="lg" className="px-6">
          <FormattedMessage id="keywordResearch.searchBar.submit" />
        </Button>
      </div>
      <SearchOptions controller={controller} />
    </form>
  );
}

function SearchOptions({ controller }: Props) {
  const { controlsForm } = controller;
  const intl = useIntl();
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-3 border-t border-border px-3 py-3 sm:px-4">
      <div className="flex gap-2 max-sm:w-full">
        <controlsForm.Field name="mode">
          {(field) => (
            <Select
              className="sm:w-48"
              aria-label={intl.formatMessage({
                id: "keywordResearch.searchBar.modeLabel",
              })}
              value={field.state.value}
              onChange={(event) =>
                field.handleChange(normalizeKeywordMode(event.target.value))
              }
              options={(
                ["auto", "related", "suggestions", "ideas"] as const
              ).map((mode) => ({
                value: mode,
                label: intl.formatMessage({
                  id: `keywordResearch.mode.${mode}`,
                }),
              }))}
            />
          )}
        </controlsForm.Field>
        <controlsForm.Field name="resultLimit">
          {(field) => (
            <Select
              className="sm:w-36"
              aria-label={intl.formatMessage({
                id: "keywordResearch.searchBar.resultLimitLabel",
              })}
              value={String(field.state.value)}
              onChange={(event) => {
                const next = Number(event.target.value);
                field.handleChange(isResultLimit(next) ? next : 150);
              }}
              options={RESULT_LIMITS.map((limit) => ({
                value: String(limit),
                label: intl.formatMessage(
                  { id: "keywordResearch.searchBar.resultLimitOption" },
                  { count: limit },
                ),
              }))}
            />
          )}
        </controlsForm.Field>
      </div>
      <Switch
        checked={controller.groupKeywords}
        onCheckedChange={controller.setGroupKeywords}
        label={
          <FormattedMessage id="keywordResearch.searchBar.groupKeywords" />
        }
      />
      <controlsForm.Field name="locationCode">
        {(locationField) =>
          isLabsLocationCode(locationField.state.value) ? (
            <controlsForm.Field name="clickstream">
              {(field) => (
                <span className="flex items-center gap-2">
                  <Switch
                    checked={field.state.value}
                    onCheckedChange={(checked) => field.handleChange(checked)}
                    label={
                      <FormattedMessage id="keywordResearch.searchBar.clickstreamLabel" />
                    }
                  />
                  <Tooltip
                    content={intl.formatMessage({
                      id: "keywordResearch.searchBar.clickstreamTooltip",
                    })}
                  >
                    <button
                      type="button"
                      aria-label={intl.formatMessage({ id: "ui.moreInfo" })}
                      className={`grid size-5 cursor-help place-items-center rounded-full text-muted-foreground hover:text-foreground ${focusRing}`}
                    >
                      <Info className="size-3.5" />
                    </button>
                  </Tooltip>
                </span>
              )}
            </controlsForm.Field>
          ) : (
            <p
              role="status"
              className="flex basis-full items-start gap-2 text-[13px] text-muted-foreground"
            >
              <Info className="mt-0.5 size-4 shrink-0 text-info" />
              <FormattedMessage id="keywordResearch.searchBar.googleAdsNotice" />
            </p>
          )
        }
      </controlsForm.Field>
    </div>
  );
}
