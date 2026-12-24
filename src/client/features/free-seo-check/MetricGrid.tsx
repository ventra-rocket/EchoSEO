import { cn } from "@/client/ui/lib/utils";

/** A group of measured figures in one row of cells split by hairlines. */
export function MetricGrid({
  metrics,
  narrow = false,
}: {
  metrics: { label: string; value: string | number | null; tone?: string }[];
  /** For the side column, which never has room for four across once it sits
   * beside the findings. */
  narrow?: boolean;
}) {
  return (
    <div
      className={cn(
        "grid grid-cols-2 gap-px border-y border-border bg-border sm:grid-cols-4",
        narrow && "lg:grid-cols-2",
      )}
    >
      {metrics.map((metric) => (
        <div key={metric.label} className="bg-card px-4 py-3 sm:px-5">
          <div className="text-xs text-muted-foreground">{metric.label}</div>
          <div
            className={cn(
              "mt-1 text-xl font-semibold tracking-tight tabular-nums",
              metric.tone,
            )}
          >
            {metric.value}
          </div>
        </div>
      ))}
    </div>
  );
}
