import { ArrowDown, ArrowUp } from "lucide-react";
import { useIntl } from "react-intl";
import { HeaderHelpLabel } from "@/client/features/keywords/components";
import type { SortOrder } from "@/client/features/domain/types";
import { cn, focusRing } from "@/client/ui/lib/utils";

type Props = {
  label: string;
  helpText?: string;
  isActive: boolean;
  order: SortOrder;
  onClick: () => void;
};

export function SortableHeader({
  label,
  helpText,
  isActive,
  order,
  onClick,
}: Props) {
  const intl = useIntl();
  const Arrow = order === "asc" ? ArrowUp : ArrowDown;
  return (
    <button
      type="button"
      className={cn(
        "inline-flex cursor-pointer items-center gap-1 rounded-sm font-medium transition-colors hover:text-foreground",
        isActive && "text-foreground",
        focusRing,
      )}
      onClick={onClick}
      aria-label={intl.formatMessage({ id: "common.table.sortBy" }, { label })}
      aria-pressed={isActive}
    >
      {helpText ? (
        <HeaderHelpLabel label={label} helpText={helpText} />
      ) : (
        <span>{label}</span>
      )}
      {isActive ? <Arrow className="size-3" /> : null}
    </button>
  );
}
