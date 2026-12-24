import { createFileRoute } from "@tanstack/react-router";
import { SearchTaskList } from "@/client/features/search-improvement/SearchTaskList";

export const Route = createFileRoute("/_project/p/$projectId/improvements/")({
  component: ImprovementsIndex,
});

function ImprovementsIndex() {
  const { projectId } = Route.useParams();
  return <SearchTaskList projectId={projectId} />;
}
