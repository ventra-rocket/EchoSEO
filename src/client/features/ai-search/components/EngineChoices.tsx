import type { ReactNode } from "react";
import { AiSourceLabel } from "@/client/features/ai-search/components/AiSources";
import { EngineName } from "@/client/features/ai-search/components/EngineName";
import type { AiEngineSources } from "@/shared/ai-answer-source";
import {
  PROMPT_EXPLORER_MODELS,
  type PromptExplorerModel,
} from "@/types/schemas/ai-search";

/**
 * The engines to ask, each with the service that asks it. An engine no service
 * reaches cannot be added, but one picked earlier can still be taken out.
 */
export function EngineChoices({
  legend,
  value,
  sources,
  onChange,
}: {
  legend: ReactNode;
  value: PromptExplorerModel[];
  sources: AiEngineSources;
  onChange: (value: PromptExplorerModel[]) => void;
}) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 text-[13px] font-medium">{legend}</legend>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {PROMPT_EXPLORER_MODELS.map((model) => {
          const checked = value.includes(model);
          return (
            <label
              key={model}
              className="flex cursor-pointer items-start justify-between gap-3 rounded-xl border border-border px-3.5 py-3 transition-colors hover:bg-muted/50 has-checked:border-primary/40 has-checked:bg-primary/5 has-disabled:cursor-not-allowed has-disabled:opacity-55"
            >
              <span className="min-w-0 text-sm font-medium">
                <EngineName engine={model} />
                <span className="mt-0.5 block text-xs font-normal text-muted-foreground">
                  <AiSourceLabel source={sources[model]} />
                </span>
              </span>
              <input
                type="checkbox"
                className="checkbox checkbox-primary checkbox-sm"
                disabled={!sources[model] && !checked}
                checked={checked}
                onChange={() =>
                  onChange(
                    checked
                      ? value.filter((item) => item !== model)
                      : [...value, model],
                  )
                }
              />
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
