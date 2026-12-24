import {
  formatModelLabel,
  MODEL_COLORS,
} from "@/client/features/ai-search/platformLabels";
import { cn } from "@/client/ui/lib/utils";
import type { PromptExplorerModel } from "@/types/schemas/ai-search";

/** An AI engine's name behind its colour, the same mark on every AI screen. */
export function EngineName({
  engine,
  className,
}: {
  engine: PromptExplorerModel;
  className?: string;
}) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <span
        aria-hidden
        className="size-2 flex-none rounded-full"
        style={{ backgroundColor: MODEL_COLORS[engine] }}
      />
      {formatModelLabel(engine)}
    </span>
  );
}
