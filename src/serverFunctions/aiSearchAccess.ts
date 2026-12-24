import { createServerFn } from "@tanstack/react-start";
import {
  fetchDataforseoAccountState,
  hasActiveDataforseoSubscription,
} from "@/server/lib/dataforseoAccountState";
import { isHostedServerAuthMode } from "@/server/lib/runtime-env";
import { resolveAiEngineSources } from "@/server/lib/seo-data/ai-source";
import { requireProjectContext } from "@/serverFunctions/middleware";
import { aiSearchProjectSchema } from "@/types/schemas/ai-search";

const AI_SEARCH_NOT_ENABLED_MESSAGE =
  "AI Optimization is not enabled for the connected DataForSEO account yet. Turn it on in DataForSEO, then confirm here.";

type AiSearchAccessStatus = {
  enabled: boolean;
  errorMessage: string | null;
};

async function dataforseoAiAccess(): Promise<AiSearchAccessStatus> {
  if (await isHostedServerAuthMode()) {
    return { enabled: true, errorMessage: null };
  }

  const state = await fetchDataforseoAccountState();
  const enabled = hasActiveDataforseoSubscription(
    state?.llmMentionsSubscriptionExpiryDate ?? null,
  );
  return {
    enabled,
    errorMessage: enabled ? null : AI_SEARCH_NOT_ENABLED_MESSAGE,
  };
}

/** Brand Lookup's gate: only DataForSEO has its LLM Mentions data. */
export const getAiSearchAccessSetupStatus = createServerFn({ method: "GET" })
  .middleware(requireProjectContext)
  .inputValidator((data: unknown) => aiSearchProjectSchema.parse(data))
  .handler(dataforseoAiAccess);

/**
 * The gate of Prompt Tracking and Prompt Explorer: which source asks each
 * engine. DataForSEO needs its AI product switched on, which only matters when
 * no other source is connected.
 */
export const getAiEngineAccessStatus = createServerFn({ method: "GET" })
  .middleware(requireProjectContext)
  .inputValidator((data: unknown) => aiSearchProjectSchema.parse(data))
  .handler(async ({ context }) => {
    const engines = await resolveAiEngineSources(context.organizationId);
    const sources = Object.values(engines);
    const onlyDataforseo =
      sources.length > 0 && sources.every((source) => source === "dataforseo");
    const access = onlyDataforseo
      ? await dataforseoAiAccess()
      : { enabled: true, errorMessage: null };
    return { ...access, engines };
  });
