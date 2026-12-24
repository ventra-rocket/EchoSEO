import { sortBy } from "remeda";
import type {
  AiVisibilityAnswerStatus,
  AiVisibilityCitedDomainRow,
  AiVisibilityEngineValue,
  AiVisibilityPromptEngineCell,
  AiVisibilityPromptRow,
  AiVisibilityRate,
  AiVisibilityResults,
  AiVisibilityRunStatus,
  AiVisibilityShareRow,
  AiVisibilityTrendPoint,
} from "@/types/schemas/ai-visibility";
import {
  isBrandedPrompt,
  isOwnedDomain,
  type AiVisibilityBrand,
} from "./aiVisibilityMatching";

export type AggregationInput = {
  /** Runs in the window, oldest first. */
  runs: { id: string; createdAt: string; status: AiVisibilityRunStatus }[];
  /** Active prompts, in display order. */
  prompts: { id: string; text: string; topic: string | null }[];
  answers: {
    id: string;
    runId: string;
    promptId: string;
    engine: AiVisibilityEngineValue;
    status: AiVisibilityAnswerStatus;
  }[];
  mentions: {
    answerId: string;
    domain: string;
    own: boolean;
    mentioned: boolean;
    cited: boolean;
  }[];
  citations: { answerId: string; domain: string }[];
  brand: AiVisibilityBrand;
  competitors: AiVisibilityBrand[];
};

const TOP_CITED_DOMAINS = 20;

type Counter = { completed: number; mentioned: number };

function toRate(counter: Counter): AiVisibilityRate {
  return {
    completed: counter.completed,
    mentioned: counter.mentioned,
    rate:
      counter.completed > 0
        ? Math.round((counter.mentioned / counter.completed) * 1000) / 10
        : null,
  };
}

function bump(counter: Counter, mentioned: boolean) {
  counter.completed++;
  if (mentioned) counter.mentioned++;
}

/**
 * Builds every view of the AI visibility page from the stored rows of the
 * runs in the window: the own-brand mention rate per run and engine (trend),
 * per prompt and engine (table), each tracked brand's share of mentions, and
 * the most cited domains. Only completed answers count toward a rate; failed,
 * pending and not-shown answers are neither mentions nor misses.
 */
export function aggregateAiVisibility(
  input: AggregationInput,
): AiVisibilityResults {
  const runOrder = new Map(input.runs.map((run, index) => [run.id, index]));
  const answers = input.answers.filter((answer) => runOrder.has(answer.runId));
  const answerIds = new Set(answers.map((answer) => answer.id));
  const completedIds = new Set(
    answers
      .filter((answer) => answer.status === "completed")
      .map((answer) => answer.id),
  );

  const ownMentioned = new Set<string>();
  const mentionsByAnswer = new Map<string, AggregationInput["mentions"]>();
  for (const mention of input.mentions) {
    if (!completedIds.has(mention.answerId)) continue;
    if (mention.own && mention.mentioned) ownMentioned.add(mention.answerId);
    const list = mentionsByAnswer.get(mention.answerId) ?? [];
    list.push(mention);
    mentionsByAnswer.set(mention.answerId, list);
  }

  const overall: Counter = { completed: 0, mentioned: 0 };
  const perRun = new Map<
    string,
    { overall: Counter; byEngine: Map<AiVisibilityEngineValue, Counter> }
  >();
  const perPrompt = new Map<
    string,
    {
      overall: Counter;
      byEngine: Map<
        AiVisibilityEngineValue,
        Counter & {
          latestRun: number;
          latest: AiVisibilityPromptEngineCell["latest"];
        }
      >;
      latestAnswerIds: Map<AiVisibilityEngineValue, string>;
    }
  >();

  for (const answer of answers) {
    const runIndex = runOrder.get(answer.runId) ?? -1;
    const completed = answer.status === "completed";
    const mentioned = ownMentioned.has(answer.id);

    let prompt = perPrompt.get(answer.promptId);
    if (!prompt) {
      prompt = {
        overall: { completed: 0, mentioned: 0 },
        byEngine: new Map(),
        latestAnswerIds: new Map(),
      };
      perPrompt.set(answer.promptId, prompt);
    }
    const cell = prompt.byEngine.get(answer.engine) ?? {
      completed: 0,
      mentioned: 0,
      latestRun: -1,
      latest: null,
    };
    if (runIndex > cell.latestRun) {
      cell.latestRun = runIndex;
      cell.latest =
        answer.status === "completed"
          ? mentioned
            ? "mentioned"
            : "not_mentioned"
          : answer.status;
      prompt.latestAnswerIds.set(answer.engine, answer.id);
    }
    prompt.byEngine.set(answer.engine, cell);
    if (!completed) continue;

    bump(overall, mentioned);
    bump(prompt.overall, mentioned);
    bump(cell, mentioned);
    let run = perRun.get(answer.runId);
    if (!run) {
      run = { overall: { completed: 0, mentioned: 0 }, byEngine: new Map() };
      perRun.set(answer.runId, run);
    }
    bump(run.overall, mentioned);
    const engineCounter = run.byEngine.get(answer.engine) ?? {
      completed: 0,
      mentioned: 0,
    };
    bump(engineCounter, mentioned);
    run.byEngine.set(answer.engine, engineCounter);
  }

  const trend: AiVisibilityTrendPoint[] = input.runs.map((run) => {
    const counters = perRun.get(run.id);
    const byEngine: AiVisibilityTrendPoint["byEngine"] = {};
    for (const [engine, counter] of counters?.byEngine ?? []) {
      byEngine[engine] = toRate(counter);
    }
    return {
      runId: run.id,
      createdAt: run.createdAt,
      status: run.status,
      overall: toRate(counters?.overall ?? { completed: 0, mentioned: 0 }),
      byEngine,
    };
  });

  const competitorNameByDomain = new Map(
    input.competitors.map((competitor) => [competitor.domain, competitor.name]),
  );
  const prompts: AiVisibilityPromptRow[] = input.prompts.map((prompt) => {
    const counters = perPrompt.get(prompt.id);
    const engines: AiVisibilityPromptRow["engines"] = {};
    for (const [engine, cell] of counters?.byEngine ?? []) {
      engines[engine] = { ...toRate(cell), latest: cell.latest };
    }
    const named = new Set<string>();
    for (const answerId of counters?.latestAnswerIds.values() ?? []) {
      for (const mention of mentionsByAnswer.get(answerId) ?? []) {
        const name = competitorNameByDomain.get(mention.domain);
        if (!mention.own && mention.mentioned && name) named.add(name);
      }
    }
    return {
      promptId: prompt.id,
      text: prompt.text,
      topic: prompt.topic,
      branded: isBrandedPrompt(prompt.text, input.brand),
      engines,
      overall: toRate(counters?.overall ?? { completed: 0, mentioned: 0 }),
      competitorsNamed: sortBy([...named], (name) => name),
    };
  });

  return {
    trend,
    prompts,
    share: computeShare(input, mentionsByAnswer),
    citedDomains: computeCitedDomains(input, answerIds),
    overall: toRate(overall),
  };
}

function computeShare(
  input: AggregationInput,
  mentionsByAnswer: Map<string, AggregationInput["mentions"]>,
): AiVisibilityShareRow[] {
  // Only brands tracked now: a removed competitor's history would otherwise
  // linger in a leaderboard the user no longer asked for.
  const brands = [input.brand, ...input.competitors];
  const counts = new Map(
    brands.map((brand) => [brand.domain, { mentions: 0, citedAnswers: 0 }]),
  );
  for (const mentions of mentionsByAnswer.values()) {
    for (const mention of mentions) {
      const count = counts.get(mention.domain);
      if (!count) continue;
      if (mention.mentioned) count.mentions++;
      if (mention.cited) count.citedAnswers++;
    }
  }
  const total = [...counts.values()].reduce(
    (sum, count) => sum + count.mentions,
    0,
  );
  const rows = brands.map((brand) => {
    const count = counts.get(brand.domain) ?? { mentions: 0, citedAnswers: 0 };
    return {
      name: brand.name,
      domain: brand.domain,
      own: brand.own,
      mentions: count.mentions,
      citedAnswers: count.citedAnswers,
      sharePct:
        total > 0 ? Math.round((count.mentions / total) * 1000) / 10 : null,
    };
  });
  return sortBy(rows, [(row) => row.mentions, "desc"]);
}

function computeCitedDomains(
  input: AggregationInput,
  answerIds: Set<string>,
): AiVisibilityCitedDomainRow[] {
  const byDomain = new Map<
    string,
    { citations: number; answers: Set<string> }
  >();
  for (const citation of input.citations) {
    if (!answerIds.has(citation.answerId)) continue;
    const row = byDomain.get(citation.domain) ?? {
      citations: 0,
      answers: new Set<string>(),
    };
    row.citations++;
    row.answers.add(citation.answerId);
    byDomain.set(citation.domain, row);
  }
  const brands = [input.brand, ...input.competitors];
  const rows = [...byDomain.entries()].map(([domain, row]) => {
    const brand = brands.find((candidate) =>
      isOwnedDomain(domain, candidate.domain),
    );
    return {
      domain,
      citations: row.citations,
      answers: row.answers.size,
      brand: brand ? { name: brand.name, own: brand.own } : null,
    };
  });
  return sortBy(
    rows,
    [(row) => row.answers, "desc"],
    [(row) => row.citations, "desc"],
    [(row) => row.domain, "asc"],
  ).slice(0, TOP_CITED_DOMAINS);
}
