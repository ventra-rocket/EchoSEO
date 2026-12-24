import { SlidersHorizontal } from "lucide-react";
import { useIntl } from "react-intl";
import { Badge } from "@/client/ui/badge";
import { Button } from "@/client/ui/button";

/** Opens the filter panel of a table and says how many filters are on. */
export function FilterToggleButton({
  label,
  title,
  open,
  activeCount,
  onToggle,
}: {
  label: string;
  title: string;
  open: boolean;
  activeCount: number;
  onToggle: () => void;
}) {
  const intl = useIntl();
  return (
    <Button
      variant={open ? "secondary" : "ghost"}
      icon={<SlidersHorizontal />}
      title={title}
      aria-expanded={open}
      onClick={onToggle}
    >
      <span className="inline-flex items-center gap-1.5">
        {label}
        {activeCount > 0 ? (
          <Badge tone="success" size="sm" shape="pill">
            {intl.formatNumber(activeCount)}
          </Badge>
        ) : null}
      </span>
    </Button>
  );
}
