import { StatStrip } from "@/client/components/StatStrip";
import { Skeleton } from "@/client/ui/skeleton";

export function StatStripSkeleton({ count }: { count: number }) {
  return (
    <StatStrip
      stats={Array.from({ length: count }, () => ({
        label: <Skeleton className="my-0.5 h-3.5 w-28" />,
        value: <Skeleton className="my-1 h-6.5 w-24" />,
      }))}
    />
  );
}
