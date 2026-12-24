import { useId, useState } from "react";
import { FormattedMessage, useIntl } from "react-intl";
import type { MessageId } from "@/client/i18n/messages";
import { Button } from "@/client/ui/button";
import { Field, Input } from "@/client/ui/input";
import { cn, focusRing } from "@/client/ui/lib/utils";
import {
  resolveTagColor,
  TAG_COLOR_KEYS,
  tagSwatchClass,
  type TagColorKey,
} from "@/shared/tag-colors";
import type { SavedKeywordTagSummary } from "@/types/keywords";

const COLOR_LABEL_IDS: Record<TagColorKey, MessageId> = {
  slate: "saved.tagManage.row.color.slate",
  rose: "saved.tagManage.row.color.rose",
  amber: "saved.tagManage.row.color.amber",
  lime: "saved.tagManage.row.color.lime",
  emerald: "saved.tagManage.row.color.emerald",
  sky: "saved.tagManage.row.color.sky",
  violet: "saved.tagManage.row.color.violet",
  fuchsia: "saved.tagManage.row.color.fuchsia",
};

export function ManageTagRow({
  tag,
  isBusy,
  onSave,
  onDelete,
  onCancel,
}: {
  tag: SavedKeywordTagSummary;
  isBusy: boolean;
  onSave: (input: { name?: string; color?: TagColorKey | null }) => void;
  onDelete: () => void;
  onCancel: () => void;
}) {
  const intl = useIntl();
  const nameId = useId();
  const colorId = useId();
  const [name, setName] = useState(tag.name);
  const currentColor = resolveTagColor(tag);
  const [color, setColor] = useState<TagColorKey>(currentColor);
  const nameChanged = name.trim() !== tag.name && name.trim().length > 0;
  const colorChanged = color !== currentColor;
  const canSave = (nameChanged || colorChanged) && !isBusy;

  return (
    <div className="my-1 space-y-3 rounded-lg bg-muted/60 p-3">
      <Field
        id={nameId}
        label={intl.formatMessage({ id: "saved.tagManage.row.renameLabel" })}
      >
        <Input
          id={nameId}
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
      </Field>

      <div role="radiogroup" aria-labelledby={colorId}>
        <span id={colorId} className="mb-2 block text-[13px] font-medium">
          <FormattedMessage id="saved.tagManage.row.colorLabel" />
        </span>
        <div className="flex flex-wrap items-center gap-2.5 px-0.5 pointer-coarse:justify-between pointer-coarse:gap-1">
          {TAG_COLOR_KEYS.map((key) => (
            <button
              key={key}
              type="button"
              role="radio"
              aria-checked={color === key}
              aria-label={intl.formatMessage({ id: COLOR_LABEL_IDS[key] })}
              className={cn(
                "size-5 cursor-pointer rounded-full transition-transform hover:scale-110 motion-reduce:transform-none pointer-coarse:size-6.5",
                focusRing,
                tagSwatchClass(key),
                color === key &&
                  "ring-2 ring-foreground/70 ring-offset-2 ring-offset-popover",
              )}
              onClick={() => setColor(key)}
            />
          ))}
        </div>
      </div>

      <div className="flex items-center gap-1.5">
        <Button
          variant="destructive"
          size="sm"
          className="mr-auto"
          onClick={onDelete}
          disabled={isBusy}
        >
          <FormattedMessage id="saved.tagManage.row.delete" />
        </Button>
        <Button variant="ghost" size="sm" onClick={onCancel}>
          <FormattedMessage id="common.action.cancel" />
        </Button>
        <Button
          size="sm"
          disabled={!canSave}
          onClick={() =>
            onSave({
              name: nameChanged ? name.trim() : undefined,
              color: colorChanged ? color : undefined,
            })
          }
        >
          <FormattedMessage id="saved.tagManage.row.save" />
        </Button>
      </div>
    </div>
  );
}
