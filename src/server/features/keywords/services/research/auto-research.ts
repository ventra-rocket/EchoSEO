import type { BillingCustomerContext } from "@/server/billing/subscription";
import type { CreditFeature } from "@/shared/billing-credit-features";
import type { ResearchKeywordsInput } from "@/types/schemas/keywords";
import { interleaveKeywordRows, type EnrichedKeyword } from "./helpers";
import {
  countNonSeedKeywords,
  MIN_NON_SEED_FOR_AUTO,
  type KeywordSource,
  type ResearchSource,
} from "./selection";
import { fetchResearchRowsBySource } from "./research-data";

type SourceAttempt = {
  source: ResearchSource;
  rowCount: number;
  nonSeedCount: number;
};

type ResearchDiagnostics = {
  requestedMode: "auto";
  threshold: number;
  sourceAttempts: SourceAttempt[];
};

type AutoResearchResult = {
  rows: EnrichedKeyword[];
  source: ResearchSource;
  usedFallback: boolean;
  partial?: boolean;
  diagnostics: ResearchDiagnostics;
};

type FetchContext = {
  input: ResearchKeywordsInput;
  seedKeyword: string;
  billingCustomer: BillingCustomerContext;
  creditFeature: CreditFeature | undefined;
};

async function fetchRows(
  source: KeywordSource,
  context: FetchContext,
  resultLimit: number = context.input.resultLimit,
): Promise<EnrichedKeyword[]> {
  const { input, seedKeyword, billingCustomer, creditFeature } = context;
  return fetchResearchRowsBySource(
    {
      source,
      seedKeyword,
      locationCode: input.locationCode,
      languageCode: input.languageCode,
      resultLimit,
      includeClickstreamData: input.clickstream,
      creditFeature,
    },
    billingCustomer,
  );
}

function sourceAttempt(
  source: ResearchSource,
  rows: EnrichedKeyword[],
  seedKeyword: string,
): SourceAttempt {
  return {
    source,
    rowCount: rows.length,
    nonSeedCount: countNonSeedKeywords(rows, seedKeyword),
  };
}

/**
 * One source timed out: keep what the other returned, since it is already paid
 * for. Any other failure, or a surviving source with no rows, still fails.
 */
function partialResult(
  error: unknown,
  source: KeywordSource,
  rows: EnrichedKeyword[],
  seedKeyword: string,
): AutoResearchResult {
  if (
    rows.length === 0 ||
    !(error instanceof Error) ||
    error.name !== "DataForSEOTimeoutError"
  ) {
    throw error;
  }
  return {
    rows,
    source,
    usedFallback: false,
    partial: true,
    diagnostics: {
      requestedMode: "auto",
      threshold: MIN_NON_SEED_FOR_AUTO,
      sourceAttempts: [sourceAttempt(source, rows, seedKeyword)],
    },
  };
}

/**
 * Auto mode blends phrase suggestions and broader ideas, then uses related
 * keywords only when that blend still has thin coverage. Both paid source calls
 * settle before an error escapes so a completed sibling request is not
 * abandoned while its billing record is still being written.
 */
export async function fetchAutoKeywordRows(
  input: ResearchKeywordsInput,
  seedKeyword: string,
  billingCustomer: BillingCustomerContext,
  creditFeature?: CreditFeature,
): Promise<AutoResearchResult> {
  const context: FetchContext = {
    input,
    seedKeyword,
    billingCustomer,
    creditFeature,
  };
  const perSourceLimit = Math.ceil(input.resultLimit / 2);
  const [suggestions, ideas] = await Promise.allSettled([
    fetchRows("suggestions", context, perSourceLimit),
    fetchRows("ideas", context, perSourceLimit),
  ]);
  if (suggestions.status === "rejected") {
    if (ideas.status === "rejected") {
      console.warn("keywords.research.ideas-leg failed:", ideas.reason);
      throw suggestions.reason;
    }
    return partialResult(suggestions.reason, "ideas", ideas.value, seedKeyword);
  }
  if (ideas.status === "rejected") {
    return partialResult(
      ideas.reason,
      "suggestions",
      suggestions.value,
      seedKeyword,
    );
  }

  const rows = interleaveKeywordRows(
    suggestions.value,
    ideas.value,
    input.resultLimit,
  );
  const attempts = [
    sourceAttempt("suggestions", suggestions.value, seedKeyword),
    sourceAttempt("ideas", ideas.value, seedKeyword),
  ];
  if (countNonSeedKeywords(rows, seedKeyword) >= MIN_NON_SEED_FOR_AUTO) {
    return {
      rows,
      source: "blended",
      usedFallback: false,
      diagnostics: {
        requestedMode: "auto",
        threshold: MIN_NON_SEED_FOR_AUTO,
        sourceAttempts: attempts,
      },
    };
  }

  const related = await fetchRows("related", context);
  attempts.push(sourceAttempt("related", related, seedKeyword));
  return {
    rows: interleaveKeywordRows(rows, related, input.resultLimit),
    // The UI names the fallback that ran, so report related, not the blend.
    source: "related",
    usedFallback: true,
    diagnostics: {
      requestedMode: "auto",
      threshold: MIN_NON_SEED_FOR_AUTO,
      sourceAttempts: attempts,
    },
  };
}
