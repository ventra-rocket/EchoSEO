import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { LocalTrackerDetail } from "@/client/features/local-seo/LocalTrackerDetail";

export const Route = createFileRoute(
  "/_project/p/$projectId/local-seo/$trackerId",
)({
  component: LocalTrackerRoute,
});

function LocalTrackerRoute() {
  const { projectId, trackerId } = Route.useParams();
  const navigate = useNavigate();
  return (
    <LocalTrackerDetail
      key={trackerId}
      projectId={projectId}
      trackerId={trackerId}
      onBack={() =>
        void navigate({ to: "/p/$projectId/local-seo", params: { projectId } })
      }
    />
  );
}
