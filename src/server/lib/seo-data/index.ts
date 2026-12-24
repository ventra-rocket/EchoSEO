import type { BillingCustomerContext } from "@/server/billing/subscription";
import { fetchBrightDataMapsListings } from "@/server/lib/brightdata/maps";
import {
  fetchCloroLiveSerp,
  fetchCloroRankCheck,
  fetchCloroRankCheckTaskResult,
  postCloroRankCheckTasks,
} from "@/server/lib/cloro/serp";
import { fetchCloroAnswer } from "@/server/lib/cloro/ai-answer";
import {
  createDataforseoClient,
  type PostedRankCheckTask,
} from "@/server/lib/dataforseo";
import {
  llmResponseToAnswer,
  toLlmResponsesInput,
} from "@/server/lib/dataforseo/llm-answer";
import { fetchOpenRouterAnswer } from "@/server/lib/openrouter-answer";
import type {
  AiAnswer,
  AiAnswerRequest,
} from "@/server/lib/seo-data/ai-answer";
import {
  parseMapsListings,
  type LocalListing,
  type MapsSearchInput,
} from "@/server/lib/seo-data/local-listings";
import { resolveSerpSource } from "@/server/lib/seo-data/serp-source";
import type { AiAnswerSource } from "@/shared/ai-answer-source";
import { LOCAL_RANK_DEPTH, type LocalRankSource } from "@/shared/local-seo";

/**
 * The capability surface an SEO data provider exposes to feature services and
 * MCP tools, grouped by data domain (business, backlinks, keywords, domain,
 * serp, labs, aiSearch). Each method takes a typed input and resolves to
 * unwrapped provider data; billing/metering is handled inside the provider,
 * transparent to callers.
 *
 * The shapes are DataForSEO's response types, which are effectively the app's
 * SEO data model; another source maps its responses into them. This is the
 * single abstraction call sites depend on; they must not import the concrete
 * clients. See README.md for the add-a-provider contract.
 */
export type SeoDataProvider = ReturnType<typeof createSeoDataProvider>;

type DataforseoSerp = ReturnType<typeof createDataforseoClient>["serp"];

/**
 * Resolve the SEO data provider for a billing customer. DataForSEO serves every
 * domain except Google organic results, which Cloro can serve instead, the
 * local rank grid's Maps searches, which Bright Data can, and AI answers, which
 * Cloro and OpenRouter can.
 */
export function createSeoDataProvider(customer: BillingCustomerContext) {
  const dataforseo = createDataforseoClient(customer);
  const usesCloro = async () => (await resolveSerpSource()) === "cloro";
  return {
    ...dataforseo,
    serp: {
      ...dataforseo.serp,
      live: async (input: Parameters<DataforseoSerp["live"]>[0]) =>
        (await usesCloro())
          ? fetchCloroLiveSerp(input)
          : dataforseo.serp.live(input),
      rankCheck: async (input: Parameters<DataforseoSerp["rankCheck"]>[0]) =>
        (await usesCloro())
          ? fetchCloroRankCheck(input)
          : dataforseo.serp.rankCheck(input),
      rankCheckTaskPost: async (
        input: Parameters<DataforseoSerp["rankCheckTaskPost"]>[0],
      ) =>
        (await usesCloro())
          ? postCloroRankCheckTasks(input)
          : dataforseo.serp.rankCheckTaskPost(input),
      // A queued task is collected from the service that accepted it, even when
      // the deployment switched source in between.
      rankCheckTaskGet: (
        input: Parameters<DataforseoSerp["rankCheckTaskGet"]>[0] &
          Pick<PostedRankCheckTask, "provider">,
      ) =>
        input.provider === "cloro"
          ? fetchCloroRankCheckTaskResult(input)
          : dataforseo.serp.rankCheckTaskGet(input),
      // The caller picks the source with `resolveMapsSource` when a run starts,
      // stores it, and collects the whole run through it.
      mapsListings: async (
        source: LocalRankSource,
        input: MapsSearchInput,
      ): Promise<LocalListing[]> => {
        switch (source) {
          case "brightdata":
            return fetchBrightDataMapsListings(input);
          case "dataforseo":
            return parseMapsListings(
              await dataforseo.serp.local({
                keyword: input.keyword,
                locationCoordinate: input.coordinate,
                languageCode: input.languageCode,
                searchType: "maps",
                device: "mobile",
                depth: LOCAL_RANK_DEPTH,
                searchPlaces: false,
              }),
            );
        }
      },
    },
    aiSearch: {
      ...dataforseo.aiSearch,
      // The caller picks the source with `resolveAiEngineSources`, because it
      // also stores it and stops asking a source that refuses the account.
      answer: async (
        source: AiAnswerSource,
        input: AiAnswerRequest,
      ): Promise<AiAnswer> => {
        switch (source) {
          case "cloro":
            return fetchCloroAnswer(input);
          case "openrouter":
            return fetchOpenRouterAnswer(input);
          case "dataforseo":
            return llmResponseToAnswer(
              await dataforseo.aiSearch.llmResponse(toLlmResponsesInput(input)),
            );
        }
      },
    },
  };
}
