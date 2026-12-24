import { useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { listLocalTrackers } from "@/serverFunctions/local-seo";
import {
  LocalTrackerList,
  localTrackersQueryKey,
} from "@/client/features/local-seo/LocalTrackerList";
import { LocalTrackerFormModal } from "@/client/features/local-seo/LocalTrackerFormModal";

export const Route = createFileRoute("/_project/p/$projectId/local-seo/")({
  component: LocalSeoIndex,
});

function LocalSeoIndex() {
  const { projectId } = Route.useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const { data } = useQuery({
    queryKey: localTrackersQueryKey(projectId),
    queryFn: () => listLocalTrackers({ data: { projectId } }),
  });

  return (
    <>
      <LocalTrackerList projectId={projectId} onAdd={() => setShowForm(true)} />
      {showForm && (
        <LocalTrackerFormModal
          projectId={projectId}
          tracker={null}
          keywords={[]}
          defaultLocationCode={data?.defaultLocationCode}
          source={data?.source ?? null}
          onClose={() => setShowForm(false)}
          onSaved={(trackerId) => {
            setShowForm(false);
            void queryClient.invalidateQueries({
              queryKey: localTrackersQueryKey(projectId),
            });
            void navigate({
              to: "/p/$projectId/local-seo/$trackerId",
              params: { projectId, trackerId },
            });
          }}
        />
      )}
    </>
  );
}
