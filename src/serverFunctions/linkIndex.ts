import { createServerFn } from "@tanstack/react-start";
import { LinkIndexService } from "@/server/features/link-index/LinkIndexService";
import { requireProjectContext } from "@/serverFunctions/middleware";
import {
  compareDomainsSchema,
  freeBacklinksSchema,
} from "@/types/schemas/link-index";

/** Linking domains from the free link index. Never calls a paid provider. */
export const getFreeBacklinks = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .inputValidator((data: unknown) => freeBacklinksSchema.parse(data))
  .handler(({ data }) => LinkIndexService.getBacklinks(data));

export const getDomainComparison = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .inputValidator((data: unknown) => compareDomainsSchema.parse(data))
  .handler(({ data }) => LinkIndexService.compareDomains(data.domains));
