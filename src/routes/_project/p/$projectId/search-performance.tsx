import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { SearchPerformancePage } from "@/client/features/search-performance/SearchPerformancePage";

export const Route = createFileRoute(
  "/_project/p/$projectId/search-performance",
)({
  // Alerts link straight to the drops; every other tab is chosen on the page.
  validateSearch: z.object({
    tab: z.literal("drops").optional().catch(undefined),
  }),
  component: SearchPerformanceRoute,
});

function SearchPerformanceRoute() {
  const { projectId } = Route.useParams();
  const { tab } = Route.useSearch();
  return (
    <SearchPerformancePage
      key={projectId}
      projectId={projectId}
      initialTab={tab ?? "striking"}
    />
  );
}
