import type { FormEvent } from "react";
import { FormattedMessage, useIntl } from "react-intl";
import { EngineChoices } from "@/client/features/ai-search/components/EngineChoices";
import { formatCountryLabel } from "@/client/features/ai-search/platformLabels";
import { Button } from "@/client/ui/button";
import { Field, Input } from "@/client/ui/input";
import { cn } from "@/client/ui/lib/utils";
import { Select } from "@/client/ui/select";
import { Switch } from "@/client/ui/switch";
import type { AiEngineSources } from "@/shared/ai-answer-source";
import {
  PROMPT_EXPLORER_MAX_PROMPT_LENGTH,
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
  const promptCharCount = form.prompt.length;
  const promptOverLimit = promptCharCount > PROMPT_EXPLORER_MAX_PROMPT_LENGTH;

  return (
    <form
      onSubmit={onSubmit}
      className="overflow-hidden rounded-2xl border border-border bg-card shadow-xs transition-colors has-[textarea:focus-visible]:border-ring/50"
    >
      <div className="px-5 pt-4.5 pb-4">
        <div className="flex items-baseline justify-between gap-3">
          <label
            className="text-[13px] font-medium"
            htmlFor="prompt-explorer-prompt"
          >
            <FormattedMessage id="aiPromptExplorer.form.promptLabel" />
          </label>
          <span
            className={cn(
              "text-xs text-muted-foreground tabular-nums",
              promptOverLimit && "font-medium text-error",
            )}
          >
            {promptCharCount}/{PROMPT_EXPLORER_MAX_PROMPT_LENGTH}
          </span>
        </div>
        <textarea
          id="prompt-explorer-prompt"
          className="mt-2 block field-sizing-content max-h-60 min-h-18 w-full resize-none bg-transparent text-base leading-relaxed outline-none placeholder:text-muted-foreground"
          rows={3}
          value={form.prompt}
          maxLength={PROMPT_EXPLORER_MAX_PROMPT_LENGTH + 50}
          placeholder={intl.formatMessage({
            id: "aiPromptExplorer.form.promptHint",
          })}
          onChange={(event) => onPromptChange(event.target.value)}
          aria-invalid={promptOverLimit ? true : undefined}
          autoFocus
        />
      </div>

      <div className="space-y-5 border-t border-border p-5">
        <EngineChoices
          legend={<FormattedMessage id="aiPromptExplorer.form.modelsLabel" />}
          value={form.models}
          sources={sources}
          onChange={onModelsChange}
        />
        <div className="grid gap-5 sm:grid-cols-2">
          <Field
            id="prompt-explorer-brand"
            label={<FormattedMessage id="aiPromptExplorer.form.brandLabel" />}
            hint={<FormattedMessage id="aiPromptExplorer.form.brandHint" />}
          >
            <Input
              id="prompt-explorer-brand"
              size="lg"
              value={form.highlightBrand}
              onChange={(event) => onHighlightBrandChange(event.target.value)}
              autoComplete="off"
              spellCheck={false}
            />
          </Field>
          <div className="flex flex-col gap-1.5">
            <Switch
              checked={form.webSearch}
              onCheckedChange={onWebSearchChange}
              label={
                <span className="text-[13px] font-medium">
                  <FormattedMessage id="aiPromptExplorer.form.webSearchLabel" />
                </span>
              }
            />
            <Select
              id="prompt-explorer-country"
              size="lg"
              aria-label={intl.formatMessage({
                id: "aiPromptExplorer.form.webSearchLocationAria",
              })}
              value={form.webSearchCountryCode}
              onChange={(event) =>
                onCountryChange(parseCountryCode(event.target.value))
              }
              disabled={!form.webSearch}
              options={WEB_SEARCH_COUNTRY_CODES.map((code) => ({
                value: code,
                label: formatCountryLabel(code),
              }))}
            />
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-x-4 gap-y-2 border-t border-border bg-muted/30 px-5 py-3">
        {validationError ? (
          <p role="alert" className="mr-auto text-[13px] text-error">
            {validationError}
          </p>
        ) : null}
        <Button
          type="submit"
          size="lg"
          loading={isLoading}
          disabled={isLoading || form.models.length === 0}
        >
          <FormattedMessage
            id={
              isLoading
                ? "aiPromptExplorer.form.submitting"
                : "aiPromptExplorer.form.submit"
            }
          />
        </Button>
      </div>
    </form>
  );
}
