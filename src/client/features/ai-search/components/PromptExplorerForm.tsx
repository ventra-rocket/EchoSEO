import type { FormEvent } from "react";
import { FormattedMessage, useIntl } from "react-intl";
import {
  formatCountryLabel,
  formatModelLabel,
} from "@/client/features/ai-search/platformLabels";
import { AiSourceLabel } from "@/client/features/ai-search/components/AiSources";
import type { AiEngineSources } from "@/shared/ai-answer-source";
import {
  PROMPT_EXPLORER_MAX_PROMPT_LENGTH,
  PROMPT_EXPLORER_MODELS,
  WEB_SEARCH_COUNTRY_CODES,
  type PromptExplorerModel,
  type WebSearchCountryCode,
} from "@/types/schemas/ai-search";

type FormValues = {
  prompt: string;
  highlightBrand: string;
  models: PromptExplorerModel[];
  webSearch: boolean;
  webSearchCountryCode: WebSearchCountryCode;
};

type Props = {
  form: FormValues;
  sources: AiEngineSources;
  onPromptChange: (value: string) => void;
  onHighlightBrandChange: (value: string) => void;
  onModelsChange: (value: PromptExplorerModel[]) => void;
  onWebSearchChange: (value: boolean) => void;
  onCountryChange: (value: WebSearchCountryCode) => void;
  onSubmit: (event: FormEvent) => void;
  isLoading: boolean;
  validationError: string | null;
};

function isCountryCode(value: string): value is WebSearchCountryCode {
  return (WEB_SEARCH_COUNTRY_CODES as readonly string[]).includes(value);
}

function parseCountryCode(value: string): WebSearchCountryCode {
  return isCountryCode(value) ? value : "US";
}

export function PromptExplorerForm({
  form,
  sources,
  onPromptChange,
  onHighlightBrandChange,
  onModelsChange,
  onWebSearchChange,
  onCountryChange,
  onSubmit,
  isLoading,
  validationError,
}: Props) {
  const intl = useIntl();
  const toggleModel = (model: PromptExplorerModel) => {
    if (form.models.includes(model)) {
      onModelsChange(form.models.filter((m) => m !== model));
    } else {
      onModelsChange([...form.models, model]);
    }
  };

  const promptCharCount = form.prompt.length;
  const promptOverLimit = promptCharCount > PROMPT_EXPLORER_MAX_PROMPT_LENGTH;

  return (
    <form
      onSubmit={onSubmit}
      className="card border border-base-300 bg-base-100"
    >
      <div className="card-body gap-5">
        <div className="space-y-1.5">
          <label
            className="block text-sm font-medium"
            htmlFor="prompt-explorer-prompt"
          >
            <FormattedMessage id="aiPromptExplorer.form.promptLabel" />
          </label>
          <textarea
            id="prompt-explorer-prompt"
            className={`textarea textarea-bordered w-full resize-none ${
              promptOverLimit ? "textarea-error" : ""
            }`}
            rows={3}
            value={form.prompt}
            maxLength={PROMPT_EXPLORER_MAX_PROMPT_LENGTH + 50}
            onChange={(event) => onPromptChange(event.target.value)}
            aria-invalid={promptOverLimit ? true : undefined}
            autoFocus
          />
          <div className="flex items-center justify-between text-xs text-base-content/60">
            <span>
              <FormattedMessage id="aiPromptExplorer.form.promptHint" />
            </span>
            <span
              className={`tabular-nums ${promptOverLimit ? "font-medium text-error" : ""}`}
            >
              {promptCharCount}/{PROMPT_EXPLORER_MAX_PROMPT_LENGTH}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label
              className="block text-sm font-medium"
              htmlFor="prompt-explorer-brand"
            >
              <FormattedMessage id="aiPromptExplorer.form.brandLabel" />
            </label>
            <input
              id="prompt-explorer-brand"
              type="text"
              className="input input-bordered w-full"
              value={form.highlightBrand}
              onChange={(event) => onHighlightBrandChange(event.target.value)}
              autoComplete="off"
              spellCheck={false}
            />
            <p className="text-xs text-base-content/60">
              <FormattedMessage id="aiPromptExplorer.form.brandHint" />
            </p>
          </div>

          <div className="space-y-1.5">
            <span className="block text-sm font-medium">
              <FormattedMessage id="aiPromptExplorer.form.modelsLabel" />
            </span>
            <div className="grid gap-x-5 gap-y-2 pt-1.5 lg:grid-cols-2">
              {PROMPT_EXPLORER_MODELS.map((model) => {
                const isActive = form.models.includes(model);
                return (
                  <label
                    key={model}
                    className="flex cursor-pointer items-start gap-2"
                  >
                    <input
                      type="checkbox"
                      className="checkbox checkbox-sm"
                      disabled={!sources[model] && !isActive}
                      checked={isActive}
                      onChange={() => toggleModel(model)}
                    />
                    <span className="text-sm">
                      {formatModelLabel(model)}
                      <span className="block text-xs text-base-content/60">
                        <AiSourceLabel source={sources[model]} />
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-base-300 pt-4">
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                className="checkbox checkbox-sm"
                checked={form.webSearch}
                onChange={(event) => onWebSearchChange(event.target.checked)}
              />
              <span className="text-sm">
                <FormattedMessage id="aiPromptExplorer.form.webSearchLabel" />
              </span>
            </label>
            <select
              id="prompt-explorer-country"
              aria-label={intl.formatMessage({
                id: "aiPromptExplorer.form.webSearchLocationAria",
              })}
              className="select select-bordered select-sm min-w-0 sm:max-w-xs"
              value={form.webSearchCountryCode}
              onChange={(event) =>
                onCountryChange(parseCountryCode(event.target.value))
              }
              disabled={!form.webSearch}
            >
              {WEB_SEARCH_COUNTRY_CODES.map((code) => (
                <option key={code} value={code}>
                  {formatCountryLabel(code)}
                </option>
              ))}
            </select>
          </div>
          <button
            type="submit"
            className="btn btn-primary"
            disabled={isLoading || form.models.length === 0}
          >
            {isLoading ? (
              <FormattedMessage id="aiPromptExplorer.form.submitting" />
            ) : (
              <FormattedMessage id="aiPromptExplorer.form.submit" />
            )}
          </button>
        </div>

        {validationError ? (
          <p className="text-sm text-error">{validationError}</p>
        ) : null}
      </div>
    </form>
  );
}
