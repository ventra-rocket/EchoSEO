import { createFileRoute } from "@tanstack/react-router";
import { SearchTaskDetail } from "@/client/features/search-improvement/SearchTaskDetail";

export const Route = createFileRoute(
  "/_project/p/$projectId/improvements/$taskId",
)({
  component: ImprovementRoute,
});

function ImprovementRoute() {
  const { projectId, taskId } = Route.useParams();
  return (
    <SearchTaskDetail key={taskId} projectId={projectId} taskId={taskId} />
  );
}
