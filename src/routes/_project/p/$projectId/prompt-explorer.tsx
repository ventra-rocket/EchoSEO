import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useIntl } from "react-intl";
import { PromptExplorerPage } from "@/client/features/ai-search/PromptExplorerPage";
import { promptExplorerSearchSchema } from "@/types/schemas/ai-search";

export const Route = createFileRoute("/_project/p/$projectId/prompt-explorer")({
  validateSearch: promptExplorerSearchSchema,
  component: PromptExplorerRoute,
});

function PromptExplorerRoute() {
  const { projectId } = Route.useParams();
  const navigate = useNavigate({ from: Route.fullPath });
  const search = Route.useSearch();
  const defaultCountry = useIntl().locale.startsWith("vi") ? "VN" : "US";

  return (
    <PromptExplorerPage
      projectId={projectId}
      urlState={{
        prompt: search.q ?? "",
        highlightBrand: search.hb ?? "",
        models: search.models ?? [],
        webSearch: search.web ?? true,
        webSearchCountryCode: search.cc ?? defaultCountry,
      }}
      onSubmit={(values) => {
        void navigate({
          search: {
            q: values.prompt,
            models: values.models,
            web: values.webSearch ? undefined : false,
            cc: values.webSearchCountryCode,
            hb: values.highlightBrand || undefined,
          },
          replace: true,
        });
      }}
    />
  );
}
