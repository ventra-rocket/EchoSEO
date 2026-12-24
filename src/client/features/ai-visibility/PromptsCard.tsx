import { useState } from "react";
import {
  Ellipsis,
  MessageCircleQuestion,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { FormattedMessage, useIntl } from "react-intl";
import { Section } from "@/client/components/Page";
import { EngineName } from "@/client/features/ai-search/components/EngineName";
import type { MessageId } from "@/client/i18n/messages";
import { Badge } from "@/client/ui/badge";
import { Button } from "@/client/ui/button";
import { Empty } from "@/client/ui/empty";
import { Menu } from "@/client/ui/menu";
import { SegmentedControl } from "@/client/ui/segmented-control";
import { AI_VISIBILITY_MAX_PROMPTS } from "@/shared/ai-visibility";
import type {
  AiVisibilityEngineValue,
  AiVisibilityPromptRow,
} from "@/types/schemas/ai-visibility";
import {
  AddPromptsDialog,
  EditPromptDialog,
  RemovePromptDialog,
} from "./PromptDialogs";
import { EngineCell, RateText } from "./resultCells";

const FILTER_IDS = {
  all: "aiVisibility.prompts.filter.all",
  branded: "aiVisibility.prompts.filter.branded",
  nonBranded: "aiVisibility.prompts.filter.nonBranded",
} as const satisfies Record<string, MessageId>;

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
  const [adding, setAdding] = useState(false);
  const [filter, setFilter] = useState("all");
  const [editing, setEditing] = useState<AiVisibilityPromptRow | null>(null);
  const [removing, setRemoving] = useState<AiVisibilityPromptRow | null>(null);

  const remaining = AI_VISIBILITY_MAX_PROMPTS - prompts.length;
  const visible = prompts.filter((prompt) =>
    filter === "all" ? true : (filter === "branded") === prompt.branded,
  );

  return (
    <>
      {prompts.length === 0 ? (
        <Empty
          bordered
          icon={<MessageCircleQuestion />}
          title={<FormattedMessage id="aiVisibility.prompts.empty.title" />}
          description={<FormattedMessage id="aiVisibility.prompts.empty" />}
          actions={
            <Button size="lg" icon={<Plus />} onClick={() => setAdding(true)}>
              <FormattedMessage id="aiVisibility.prompts.add" />
            </Button>
          }
        />
      ) : (
        <Section
          flush
          title={<FormattedMessage id="aiVisibility.prompts.title" />}
          description={
            <FormattedMessage
              id="aiVisibility.prompts.count"
              values={{ count: prompts.length, max: AI_VISIBILITY_MAX_PROMPTS }}
            />
          }
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <SegmentedControl
                size="sm"
                aria-label={intl.formatMessage({
                  id: "aiVisibility.prompts.filter.label",
                })}
                value={filter}
                onValueChange={setFilter}
                options={Object.entries(FILTER_IDS).map(([value, id]) => ({
                  value,
                  label: intl.formatMessage({ id }),
                }))}
              />
              <Button
                variant="secondary"
                icon={<Plus />}
                disabled={remaining <= 0}
                onClick={() => setAdding(true)}
              >
                <FormattedMessage id="aiVisibility.prompts.add" />
              </Button>
            </div>
          }
        >
          <PromptsTable
            prompts={visible}
            engines={engines}
            onOpen={onOpen}
            onEdit={setEditing}
            onRemove={setRemoving}
          />
        </Section>
      )}

      <AddPromptsDialog
        open={adding}
        remaining={remaining}
        isAdding={isAdding}
        onOpenChange={setAdding}
        onAdd={onAdd}
      />
      {editing ? (
        <EditPromptDialog
          prompt={editing}
          onCancel={() => setEditing(null)}
          onSave={(input) => {
            onUpdate({ promptId: editing.promptId, ...input });
            setEditing(null);
          }}
        />
      ) : null}
      {removing ? (
        <RemovePromptDialog
          prompt={removing}
          onCancel={() => setRemoving(null)}
          onConfirm={() => {
            onRemove(removing.promptId);
            setRemoving(null);
          }}
        />
      ) : null}
    </>
  );
}

function PromptsTable({
  prompts,
  engines,
  onOpen,
  onEdit,
  onRemove,
}: {
  prompts: AiVisibilityPromptRow[];
  engines: AiVisibilityEngineValue[];
  onOpen: (prompt: AiVisibilityPromptRow) => void;
  onEdit: (prompt: AiVisibilityPromptRow) => void;
  onRemove: (prompt: AiVisibilityPromptRow) => void;
}) {
  const intl = useIntl();
  if (prompts.length === 0) {
    return (
      <p role="status" className="px-5 py-8 text-sm text-muted-foreground">
        <FormattedMessage id="aiVisibility.prompts.filter.none" />
      </p>
    );
  }
  return (
    <div className="overflow-x-auto">
      <table className="table table-sm [&_td]:py-3 [&_tr>*]:px-2.5 [&_th]:whitespace-nowrap [&_tr>*:first-child]:pl-5 [&_tr>*:last-child]:pr-3">
        <thead>
          <tr>
            <th>
              <FormattedMessage id="aiVisibility.prompts.col.prompt" />
            </th>
            <th className="text-right">
              <FormattedMessage id="aiVisibility.prompts.col.overall" />
            </th>
            {engines.map((engine) => (
              <th key={engine}>
                <EngineName engine={engine} />
              </th>
            ))}
            <th>
              <FormattedMessage id="aiVisibility.prompts.col.competitors" />
            </th>
            <th className="sticky right-0 bg-card">
              <span className="sr-only">
                <FormattedMessage id="aiVisibility.prompts.col.actions" />
              </span>
            </th>
          </tr>
        </thead>
        <tbody>
          {prompts.map((prompt) => (
            <tr key={prompt.promptId}>
              <td className="max-w-md min-w-44 sm:min-w-52">
                <button
                  type="button"
                  className="cursor-pointer rounded-sm text-left text-sm font-medium underline-offset-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring/50"
                  aria-label={intl.formatMessage(
                    { id: "aiVisibility.prompts.openAnswers" },
                    { prompt: prompt.text },
                  )}
                  onClick={() => onOpen(prompt)}
                >
                  {prompt.text}
                </button>
                {prompt.topic || prompt.branded ? (
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {prompt.topic ? (
                      <Badge size="sm">{prompt.topic}</Badge>
                    ) : null}
                    {prompt.branded ? (
                      <Badge size="sm" variant="outline">
                        <FormattedMessage id="aiVisibility.prompts.branded" />
                      </Badge>
                    ) : null}
                  </div>
                ) : null}
              </td>
              <td className="text-right text-sm font-semibold tabular-nums">
                <RateText rate={prompt.overall} />
              </td>
              {engines.map((engine) => (
                <td key={engine}>
                  <EngineCell cell={prompt.engines[engine]} />
                </td>
              ))}
              <td className="min-w-36 text-[13px] text-muted-foreground">
                {prompt.competitorsNamed.join(", ")}
              </td>
              {/* In view however far the engines scroll. */}
              <td className="sticky right-0 bg-card text-right">
                <Menu
                  align="end"
                  aria-label={intl.formatMessage(
                    { id: "aiVisibility.prompts.actionsFor" },
                    { prompt: prompt.text },
                  )}
                  trigger={
                    <Button
                      variant="ghost"
                      size="sm"
                      icon={<Ellipsis />}
                      aria-label={intl.formatMessage(
                        { id: "aiVisibility.prompts.actionsFor" },
                        { prompt: prompt.text },
                      )}
                    />
                  }
                  items={[
                    {
                      id: "edit",
                      icon: <Pencil />,
                      label: intl.formatMessage({
                        id: "aiVisibility.prompts.edit",
                      }),
                    },
                    {
                      id: "remove",
                      icon: <Trash2 />,
                      danger: true,
                      label: intl.formatMessage({
                        id: "aiVisibility.prompts.remove",
                      }),
                    },
                  ]}
                  onSelect={({ id }) =>
                    id === "edit" ? onEdit(prompt) : onRemove(prompt)
                  }
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
