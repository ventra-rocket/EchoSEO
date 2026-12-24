import { useState } from "react";
import { FormattedMessage } from "react-intl";
import { Modal } from "@/client/components/Modal";
import {
  AI_VISIBILITY_MAX_PROMPT_LENGTH,
  AI_VISIBILITY_MAX_TOPIC_LENGTH,
} from "@/shared/ai-visibility";
import type { AiVisibilityPromptRow } from "@/types/schemas/ai-visibility";

export function PromptEditModal({
  prompt,
  onCancel,
  onSave,
}: {
  prompt: AiVisibilityPromptRow;
  onCancel: () => void;
  onSave: (input: { text: string; topic: string }) => void;
}) {
  const [text, setText] = useState(prompt.text);
  const [topic, setTopic] = useState(prompt.topic ?? "");
  const valid = text.trim().length >= 3;

  return (
    <Modal
      maxWidth="max-w-lg"
      onClose={onCancel}
      labelledBy="ai-visibility-edit-title"
    >
      <h3 id="ai-visibility-edit-title" className="text-lg font-semibold">
        <FormattedMessage id="aiVisibility.prompts.editTitle" />
      </h3>
      <label className="flex flex-col">
        <span className="label-text mb-1 text-sm">
          <FormattedMessage id="aiVisibility.prompts.col.prompt" />
        </span>
        <textarea
          className="textarea textarea-bordered textarea-sm min-h-20 w-full"
          value={text}
          maxLength={AI_VISIBILITY_MAX_PROMPT_LENGTH}
          onChange={(event) => setText(event.target.value)}
        />
        <span className="mt-1 text-xs text-base-content/60">
          <FormattedMessage id="aiVisibility.prompts.editTextHint" />
        </span>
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
      <div className="flex justify-end gap-2">
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={onCancel}
        >
          <FormattedMessage id="aiVisibility.prompts.cancel" />
        </button>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          disabled={!valid}
          onClick={() => onSave({ text: text.trim(), topic: topic.trim() })}
        >
          <FormattedMessage id="aiVisibility.prompts.save" />
        </button>
      </div>
    </Modal>
  );
}
