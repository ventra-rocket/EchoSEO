import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { TrendingDown } from "lucide-react";
import { FormattedMessage, useIntl } from "react-intl";
import { buttonClass } from "@/client/ui/button";
import { getTrafficDrop } from "@/serverFunctions/searchImprovement";

/**
 * Shown on the project home when last week's clicks fell clearly. Loaded apart
 * from the page, because it waits for Google.
 */
export function TrafficDropBanner({ projectId }: { projectId: string }) {
  const intl = useIntl();
  const { data: drop } = useQuery({
    queryKey: ["trafficDrop", projectId],
    queryFn: () => getTrafficDrop({ data: { projectId } }),
    staleTime: 60 * 60 * 1000,
    retry: false,
  });
  if (!drop) return null;
  const day = (date: string) =>
    intl.formatDate(date, { dateStyle: "medium", timeZone: "UTC" });
  return (
    <div
      role="alert"
      className="flex flex-col gap-4 rounded-2xl border border-amber-500/30 bg-amber-500/8 p-4 sm:flex-row sm:items-center sm:px-5"
    >
      <span
        aria-hidden
        className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-300"
      >
        <TrendingDown className="size-5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[15px] font-semibold tracking-tight">
          <FormattedMessage id="improve.banner.title" />
        </p>
        <p className="mt-0.5 text-sm text-pretty text-foreground/80">
          <FormattedMessage
            id="improve.banner"
            values={{
              clicks: drop.clicks,
              usual: Math.round(drop.usualClicks),
              start: day(drop.startDate),
              end: day(drop.endDate),
            }}
          />
        </p>
      </div>
      <Link
        to="/p/$projectId/search-performance"
        params={{ projectId }}
        search={{ tab: "drops" }}
        className={buttonClass("secondary", "lg")}
      >
        <FormattedMessage id="improve.banner.action" />
      </Link>
    </div>
  );
}
