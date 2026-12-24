import { useState, type FormEvent } from "react";
import { Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { FormattedMessage, useIntl } from "react-intl";
import type { MessageId } from "@/client/i18n/messages";
import { formatModelLabel } from "@/client/features/ai-search/platformLabels";
import {
  AI_VISIBILITY_MAX_PROMPT_LENGTH,
  AI_VISIBILITY_MAX_PROMPTS,
  AI_VISIBILITY_MAX_TOPIC_LENGTH,
} from "@/shared/ai-visibility";
import type {
  AiVisibilityEngineValue,
  AiVisibilityPromptRow,
} from "@/types/schemas/ai-visibility";
import { EngineCell, RateText } from "./resultCells";
import { PromptEditModal } from "./PromptEditModal";

type BrandFilter = "all" | "branded" | "nonBranded";

const FILTERS: { value: BrandFilter; labelId: MessageId }[] = [
  { value: "all", labelId: "aiVisibility.prompts.filter.all" },
  { value: "branded", labelId: "aiVisibility.prompts.filter.branded" },
  { value: "nonBranded", labelId: "aiVisibility.prompts.filter.nonBranded" },
];

/**
 * The tracked prompts with the own-brand mention rate per engine (over the
 * recent checks) and the latest answer's state; a row opens its answers.
 */
export function PromptsCard({
  prompts,
  engines,
  isAdding,
  onAdd,
  onUpdate,
  onRemove,
  onOpen,
}: {
  prompts: AiVisibilityPromptRow[];
  engines: AiVisibilityEngineValue[];
  isAdding: boolean;
  onAdd: (input: { prompts: string[]; topic: string }) => Promise<unknown>;
  onUpdate: (input: { promptId: string; text: string; topic: string }) => void;
  onRemove: (promptId: string) => void;
  onOpen: (prompt: AiVisibilityPromptRow) => void;
}) {
  const intl = useIntl();
  const [draft, setDraft] = useState("");
  const [topic, setTopic] = useState("");
  const [filter, setFilter] = useState<BrandFilter>("all");
  const [editing, setEditing] = useState<AiVisibilityPromptRow | null>(null);

  const lines = draft
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length >= 3);
  const remaining = AI_VISIBILITY_MAX_PROMPTS - prompts.length;
  const visible = prompts.filter((prompt) =>
    filter === "all" ? true : (filter === "branded") === prompt.branded,
  );

  const handleAdd = (event: FormEvent) => {
    event.preventDefault();
    if (lines.length === 0) return;
    void onAdd({
      prompts: lines.map((line) =>
        line.slice(0, AI_VISIBILITY_MAX_PROMPT_LENGTH),
      ),
      topic: topic.trim(),
    })
      .then(() => setDraft(""))
      // The mutation already toasts the error; keep the draft for a retry.
      .catch(() => undefined);
  };

  return (
    <section className="space-y-4 rounded-xl border border-base-300 bg-base-100 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-semibold">
            <FormattedMessage id="aiVisibility.prompts.title" />
          </h2>
          <p className="text-xs text-base-content/60">
            <FormattedMessage
              id="aiVisibility.prompts.count"
              values={{ count: prompts.length, max: AI_VISIBILITY_MAX_PROMPTS }}
            />
          </p>
        </div>
        <div className="join" role="group">
          {FILTERS.map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={filter === option.value}
              className={`btn join-item btn-xs ${filter === option.value ? "btn-active" : ""}`}
              onClick={() => setFilter(option.value)}
            >
              <FormattedMessage id={option.labelId} />
            </button>
          ))}
        </div>
      </div>

      {remaining > 0 ? (
        <form
          className="grid gap-2 md:grid-cols-[1fr_12rem_auto]"
          onSubmit={handleAdd}
        >
          <label className="flex flex-col">
            <span className="label-text mb-1 text-sm">
              <FormattedMessage id="aiVisibility.prompts.addLabel" />
            </span>
            <textarea
              className="textarea textarea-bordered textarea-sm min-h-20 w-full"
              value={draft}
              placeholder={intl.formatMessage({
                id: "aiVisibility.prompts.addPlaceholder",
              })}
              onChange={(event) => setDraft(event.target.value)}
            />
          </label>
          <label className="flex flex-col">
            <span className="label-text mb-1 text-sm">
              <FormattedMessage id="aiVisibility.prompts.topic" />
            </span>
            <input
              className="input input-bordered input-sm w-full"
              value={topic}
              maxLength={AI_VISIBILITY_MAX_TOPIC_LENGTH}
              onChange={(event) => setTopic(event.target.value)}
            />
          </label>
          <button
            type="submit"
            className="btn btn-sm gap-1 self-end"
            disabled={
              isAdding || lines.length === 0 || lines.length > remaining
            }
          >
            {isAdding ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Plus className="size-4" />
            )}
            <FormattedMessage id="aiVisibility.prompts.add" />
          </button>
        </form>
      ) : null}

      {prompts.length === 0 ? (
        <p className="rounded-lg border border-dashed border-base-300 p-6 text-center text-sm text-base-content/60">
          <FormattedMessage id="aiVisibility.prompts.empty" />
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="table table-sm">
            <thead>
              <tr>
                <th>
                  <FormattedMessage id="aiVisibility.prompts.col.prompt" />
                </th>
                {engines.map((engine) => (
                  <th key={engine} className="text-center">
                    {formatModelLabel(engine)}
                  </th>
                ))}
                <th className="text-right">
                  <FormattedMessage id="aiVisibility.prompts.col.overall" />
                </th>
                <th>
                  <FormattedMessage id="aiVisibility.prompts.col.competitors" />
                </th>
                <th className="text-right">
                  <span className="sr-only">
                    <FormattedMessage id="aiVisibility.prompts.col.actions" />
                  </span>
                </th>
              </tr>
            </thead>
            <tbody>
              {visible.map((prompt) => (
                <tr key={prompt.promptId} className="hover">
                  <td className="max-w-md">
                    <button
                      type="button"
                      className="link link-hover text-left"
                      aria-label={intl.formatMessage(
                        { id: "aiVisibility.prompts.openAnswers" },
                        { prompt: prompt.text },
                      )}
                      onClick={() => onOpen(prompt)}
                    >
                      {prompt.text}
                    </button>
                    <div className="mt-1 flex flex-wrap gap-1">
                      {prompt.topic ? (
                        <span className="badge badge-ghost badge-xs">
                          {prompt.topic}
                        </span>
                      ) : null}
                      {prompt.branded ? (
                        <span className="badge badge-outline badge-xs">
                          <FormattedMessage id="aiVisibility.prompts.branded" />
                        </span>
                      ) : null}
                    </div>
                  </td>
                  {engines.map((engine) => (
                    <td key={engine} className="text-center">
                      <EngineCell cell={prompt.engines[engine]} />
                    </td>
                  ))}
                  <td className="text-right tabular-nums">
                    <RateText rate={prompt.overall} />
                  </td>
                  <td className="text-xs text-base-content/70">
                    {prompt.competitorsNamed.join(", ")}
                  </td>
                  <td className="whitespace-nowrap text-right">
                    <button
                      type="button"
                      className="btn btn-ghost btn-xs btn-square"
                      aria-label={intl.formatMessage({
                        id: "aiVisibility.prompts.edit",
                      })}
                      onClick={() => setEditing(prompt)}
                    >
                      <Pencil className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-xs btn-square"
                      aria-label={intl.formatMessage({
                        id: "aiVisibility.prompts.remove",
                      })}
                      onClick={() => {
                        if (
                          window.confirm(
                            intl.formatMessage({
                              id: "aiVisibility.prompts.removeConfirm",
                            }),
                          )
                        ) {
                          onRemove(prompt.promptId);
                        }
                      }}
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {editing ? (
        <PromptEditModal
          prompt={editing}
          onCancel={() => setEditing(null)}
          onSave={(input) => {
            onUpdate({ promptId: editing.promptId, ...input });
            setEditing(null);
          }}
        />
      ) : null}
    </section>
  );
}
