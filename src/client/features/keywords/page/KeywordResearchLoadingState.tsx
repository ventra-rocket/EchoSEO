import { SerpAnalysisLoadingState } from "@/client/features/keywords/components";
import { Skeleton } from "@/client/ui/skeleton";

const CARD =
  "overflow-hidden rounded-2xl border border-border bg-card shadow-xs";

/** The shape of the results: the keyword's numbers, the table, Google. */
export function KeywordResearchLoadingState() {
  return (
    <div className="flex flex-col gap-6" aria-busy>
      <div
        className={`${CARD} lg:grid lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]`}
      >
        <div className="p-5">
          <Skeleton className="h-6 w-48" />
          <div className="mt-6 grid grid-cols-2 gap-x-6 gap-y-6">
            {Array.from({ length: 4 }, (_, index) => (
              <div key={index}>
                <Skeleton className="h-3.5 w-20" />
                <Skeleton className="mt-2.5 h-7 w-24" />
              </div>
            ))}
          </div>
        </div>
        <div className="border-t border-border p-5 lg:border-t-0 lg:border-l">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="mt-4 h-44 w-full" />
        </div>
      </div>
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,5fr)_minmax(0,3fr)]">
        <div className={CARD}>
          <div className="flex items-center gap-3 border-b border-border px-5 py-3">
            <Skeleton className="h-7 w-24" />
            <Skeleton className="h-4 w-28" />
          </div>
          <div className="divide-y divide-border">
            {Array.from({ length: 10 }, (_, index) => (
              <div key={index} className="flex items-center gap-4 px-5 py-3.5">
                <Skeleton className="size-4 shrink-0" />
                <Skeleton
                  className="h-4"
                  style={{ width: `${40 - ((index * 7) % 18)}%` }}
                />
                <Skeleton className="ml-auto h-4 w-14" />
                <Skeleton className="h-4 w-12 max-sm:hidden" />
                <Skeleton className="size-6 max-sm:hidden" />
              </div>
            ))}
          </div>
        </div>
        <div className={`${CARD} max-xl:hidden`}>
          <div className="border-b border-border px-5 py-4">
            <Skeleton className="h-5 w-36" />
          </div>
          <SerpAnalysisLoadingState />
        </div>
      </div>
    </div>
  );
}
