import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useSeoApiKeyStatus } from "@/client/features/access-gate/useSeoApiKeyStatus";
import { BacklinksPage } from "@/client/features/backlinks/BacklinksPage";
import { inferBacklinksSearchScopeFromTarget } from "@/client/features/backlinks/backlinksSearchScope";
import { FreeBacklinksPage } from "@/client/features/link-index/FreeBacklinksPage";
import {
  DEFAULT_BACKLINKS_PAGE_SIZE,
  backlinksSearchSchema,
} from "@/types/schemas/backlinks";

export const Route = createFileRoute("/_project/p/$projectId/backlinks")({
  validateSearch: backlinksSearchSchema,
  component: BacklinksRoute,
});

function BacklinksRoute() {
  const { projectId } = Route.useParams();
  const navigate = useNavigate({ from: Route.fullPath });
  const {
    target = "",
    scope: rawScope,
    tab = "backlinks",
    page = 1,
    size = DEFAULT_BACKLINKS_PAGE_SIZE,
    sort,
    order,
    view,
    includeSpam,
    linkView,
    vs = "",
  } = Route.useSearch();
  const seoApiKeyStatus = useSeoApiKeyStatus();
  const scope = rawScope ?? inferBacklinksSearchScopeFromTarget(target);

  // Without an explicit choice, a workspace with a DataForSEO key gets its data
  // and everyone else gets the free link index.
  if (!linkView && seoApiKeyStatus.isPending) return null;
  const activeLinkView =
    linkView ?? (seoApiKeyStatus.data?.configured ? "paid" : "free");
  if (activeLinkView === "free") {
    return (
      <FreeBacklinksPage
        projectId={projectId}
        domain={target}
        competitor={vs}
      />
    );
  }

  return (
    <BacklinksPage
      projectId={projectId}
      navigate={navigate}
      searchState={{
        target,
        scope,
        tab,
        page,
        pageSize: size,
        sort,
        order,
        view,
        includeSpam,
      }}
    />
  );
}
