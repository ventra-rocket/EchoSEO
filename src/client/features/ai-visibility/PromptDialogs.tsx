import { useState } from "react";
import { FormattedMessage, useIntl } from "react-intl";
import { Button } from "@/client/ui/button";
import { Dialog } from "@/client/ui/dialog";
import { Field, Input } from "@/client/ui/input";
import { Textarea } from "@/client/ui/textarea";
import {
  AI_VISIBILITY_MAX_PROMPT_LENGTH,
  AI_VISIBILITY_MAX_TOPIC_LENGTH,
} from "@/shared/ai-visibility";
import type { AiVisibilityPromptRow } from "@/types/schemas/ai-visibility";

const ADD_FORM = "ai-visibility-add-prompts";
const EDIT_FORM = "ai-visibility-edit-prompt";

/** Prompts to track, one per line, with one optional topic for all of them. */
export function AddPromptsDialog({
  open,
  remaining,
  isAdding,
  onOpenChange,
  onAdd,
}: {
  open: boolean;
  remaining: number;
  isAdding: boolean;
  onOpenChange: (open: boolean) => void;
  onAdd: (input: { prompts: string[]; topic: string }) => Promise<unknown>;
}) {
  const intl = useIntl();
  const [draft, setDraft] = useState("");
  const [topic, setTopic] = useState("");
  const lines = draft
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length >= 3);

  return (
    <Dialog
      sheet
      open={open}
      onOpenChange={onOpenChange}
      title={intl.formatMessage({ id: "aiVisibility.prompts.add" })}
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            <FormattedMessage id="aiVisibility.prompts.cancel" />
          </Button>
          <Button
            type="submit"
            form={ADD_FORM}
            loading={isAdding}
            disabled={
              isAdding || lines.length === 0 || lines.length > remaining
            }
          >
            <FormattedMessage id="aiVisibility.prompts.add" />
          </Button>
        </>
      }
    >
      <form
        id={ADD_FORM}
        className="space-y-4 pb-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (lines.length === 0) return;
          void onAdd({
            prompts: lines.map((line) =>
              line.slice(0, AI_VISIBILITY_MAX_PROMPT_LENGTH),
            ),
            topic: topic.trim(),
          })
            .then(() => {
              setDraft("");
              onOpenChange(false);
            })
            // The mutation already toasts the error; keep the draft for a retry.
            .catch(() => undefined);
        }}
      >
        <Field
          id="ai-visibility-new-prompts"
          label={<FormattedMessage id="aiVisibility.prompts.addLabel" />}
          hint={
            <FormattedMessage
              id="aiVisibility.prompts.remaining"
              values={{ count: remaining }}
            />
          }
        >
          <Textarea
            id="ai-visibility-new-prompts"
            className="min-h-32"
            data-autofocus
            value={draft}
            placeholder={intl.formatMessage({
              id: "aiVisibility.prompts.addPlaceholder",
            })}
            onChange={(event) => setDraft(event.target.value)}
          />
        </Field>
        <TopicField
          id="ai-visibility-new-topic"
          value={topic}
          onChange={setTopic}
        />
      </form>
    </Dialog>
  );
}

export function EditPromptDialog({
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
    <Dialog
      sheet
      open
      onOpenChange={onCancel}
      title={<FormattedMessage id="aiVisibility.prompts.editTitle" />}
      footer={
        <>
          <Button variant="ghost" onClick={onCancel}>
            <FormattedMessage id="aiVisibility.prompts.cancel" />
          </Button>
          <Button type="submit" form={EDIT_FORM} disabled={!valid}>
            <FormattedMessage id="aiVisibility.prompts.save" />
          </Button>
        </>
      }
    >
      <form
        id={EDIT_FORM}
        className="space-y-4 pb-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (valid) onSave({ text: text.trim(), topic: topic.trim() });
        }}
      >
        <Field
          id="ai-visibility-edit-text"
          label={<FormattedMessage id="aiVisibility.prompts.col.prompt" />}
          hint={<FormattedMessage id="aiVisibility.prompts.editTextHint" />}
        >
          <Textarea
            id="ai-visibility-edit-text"
            value={text}
            maxLength={AI_VISIBILITY_MAX_PROMPT_LENGTH}
            onChange={(event) => setText(event.target.value)}
          />
        </Field>
        <TopicField
          id="ai-visibility-edit-topic"
          value={topic}
          onChange={setTopic}
        />
      </form>
    </Dialog>
  );
}

function TopicField({
  id,
  value,
  onChange,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <Field id={id} label={<FormattedMessage id="aiVisibility.prompts.topic" />}>
      <Input
        id={id}
        size="lg"
        value={value}
        maxLength={AI_VISIBILITY_MAX_TOPIC_LENGTH}
        onChange={(event) => onChange(event.target.value)}
      />
    </Field>
  );
}

export function RemovePromptDialog({
  prompt,
  onCancel,
  onConfirm,
}: {
  prompt: AiVisibilityPromptRow;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <Dialog
      size="sm"
      open
      onOpenChange={onCancel}
      title={<FormattedMessage id="aiVisibility.prompts.removeTitle" />}
      description={<FormattedMessage id="aiVisibility.prompts.removeConfirm" />}
      footer={
        <>
          <Button variant="ghost" onClick={onCancel}>
            <FormattedMessage id="aiVisibility.prompts.cancel" />
          </Button>
          <Button variant="destructive" onClick={onConfirm}>
            <FormattedMessage id="aiVisibility.prompts.remove" />
          </Button>
        </>
      }
    >
      <p className="font-medium break-words">{prompt.text}</p>
    </Dialog>
  );
}
