import { createServerFn } from "@tanstack/react-start";
import { KeywordIdeasService } from "@/server/features/keyword-ideas/KeywordIdeasService";
import { requireProjectContext } from "@/serverFunctions/middleware";
import { keywordIdeasSchema } from "@/types/schemas/keywords";

/** Keyword ideas from free sources. Never calls a paid provider. */
export const getKeywordIdeas = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .inputValidator((data: unknown) => keywordIdeasSchema.parse(data))
  .handler(({ data, context }) =>
    KeywordIdeasService.explore({
      ...data,
      projectId: context.projectId,
      organizationId: context.organizationId,
    }),
  );
