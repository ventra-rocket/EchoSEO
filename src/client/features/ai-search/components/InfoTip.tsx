import { Info } from "lucide-react";
import { focusRing, cn } from "@/client/ui/lib/utils";
import { Tooltip } from "@/client/ui/tooltip";

/** An info mark that explains the figure beside it, on hover and on focus. */
export function InfoTip({ text }: { text: string }) {
  return (
    <Tooltip content={text}>
      <button
        type="button"
        aria-label={text}
        className={cn(
          "grid size-4 cursor-help place-items-center rounded-full text-muted-foreground transition-colors hover:text-foreground [&_svg]:size-3.5",
          focusRing,
        )}
      >
        <Info aria-hidden />
      </button>
    </Tooltip>
  );
}
