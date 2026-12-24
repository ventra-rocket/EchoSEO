import { Section } from "@/client/components/Page";
import { StatStripSkeleton } from "@/client/features/domain/components/StatStripSkeleton";
import { TableLoadingRows } from "@/client/features/domain/components/TableLoadingRows";
import { Skeleton } from "@/client/ui/skeleton";

export function DomainOverviewLoadingState() {
  return (
    <div className="flex flex-col gap-6" aria-busy>
      <StatStripSkeleton count={2} />
      <Section flush>
        <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-3">
          <Skeleton className="h-8 w-56 rounded-[10px]" />
          <Skeleton className="h-8 w-20 rounded-[9px]" />
        </div>
        <TableLoadingRows />
      </Section>
    </div>
  );
}
