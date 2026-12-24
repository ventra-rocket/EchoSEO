import { Skeleton } from "@/client/ui/skeleton";

/** The shape of a table whose rows are on their way. */
export function TableLoadingRows({
  rows = 8,
  label,
}: {
  rows?: number;
  label?: string;
}) {
  return (
    <div
      role={label ? "status" : undefined}
      aria-label={label}
      aria-busy
      className="divide-y divide-border"
    >
      {Array.from({ length: rows }).map((_, index) => (
        <div key={index} className="flex items-center gap-6 px-5 py-3.5">
          <Skeleton className={index % 2 ? "h-3.5 w-2/5" : "h-3.5 w-1/2"} />
          <div className="ml-auto flex gap-6">
            <Skeleton className="h-3.5 w-12" />
            <Skeleton className="h-3.5 w-12 max-sm:hidden" />
            <Skeleton className="h-3.5 w-16 max-md:hidden" />
          </div>
        </div>
      ))}
    </div>
  );
}
