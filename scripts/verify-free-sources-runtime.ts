/**
 * What `verify-free-sources.ts` needs around the app's adapters to run them in
 * Node. The package script also preloads this file (`tsx --import`), so that
 * `cloudflare:workers` is stubbed before the adapters' imports are resolved.
 */
import { existsSync, readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import process from "node:process";
import { createInterface } from "node:readline/promises";
import { parseEnv } from "node:util";
import { z } from "zod";
import { AppError } from "@/server/lib/errors";
import type {
  AiAnswer,
  AiAnswerRequest,
} from "@/server/lib/seo-data/ai-answer";
import type { PromptExplorerModel } from "@/types/schemas/ai-search";

// The bucket behind the app's cache is always empty, so every read is live.
const WORKERS_STUB = `export const env = {
  ...process.env,
  R2: { get: async () => null, put: async () => undefined },
};`;

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier !== "cloudflare:workers") {
      return nextResolve(specifier, context);
    }
    return {
      url: `data:text/javascript,${encodeURIComponent(WORKERS_STUB)}`,
      format: "module",
      shortCircuit: true,
    };
  },
});

const secrets: string[] = [];

/** Fills unset variables from the settings files; those already set win. */
export function loadKeys(names: string[]) {
  for (const path of [".dev.vars", ".env"]) {
    if (!existsSync(path)) continue;
    const values = parseEnv(readFileSync(path, "utf8"));
    for (const name of names) {
      if (!process.env[name] && values[name]) process.env[name] = values[name];
    }
  }
  for (const name of names) {
    const value = process.env[name];
    if (value && name.endsWith("_KEY")) secrets.push(value);
  }
}

/** Prints a line, hiding any key a provider repeats in its message. */
export function print(line = "") {
  console.log(
    secrets.reduce((text, secret) => text.replaceAll(secret, "[key]"), line),
  );
}

export async function confirmSpending(): Promise<boolean> {
  if (!process.stdin.isTTY) {
    print("\nNothing was sent. Add --yes to spend this.");
    return false;
  }
  const prompt = createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  const reply = await prompt.question("\nSpend this now? [y/N] ");
  prompt.close();
  return /^y(es)?$/i.test(reply.trim());
}

const openRouterCostSchema = z.object({
  usage: z.object({ cost: z.number() }),
});
const googleErrorSchema = z.object({
  error: z.object({ message: z.string() }),
});

/** What the adapters leave out: OpenRouter's price, Google's refusal reason. */
export const lastResponse: { openRouterCost?: number; googleReason?: string } =
  {};

export function watchResponses() {
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (input, init) => {
    lastResponse.openRouterCost = undefined;
    lastResponse.googleReason = undefined;
    const response = await realFetch(input, init);
    const { hostname } = new URL(response.url);
    const fromGoogleApi = hostname.endsWith(".googleapis.com") && !response.ok;
    if (hostname === "openrouter.ai" || fromGoogleApi) {
      const body: unknown = await response
        .clone()
        .json()
        .catch(() => null);
      lastResponse.openRouterCost =
        openRouterCostSchema.safeParse(body).data?.usage.cost;
      lastResponse.googleReason =
        googleErrorSchema.safeParse(body).data?.error.message;
    }
    return response;
  };
}

export function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export type Outcome<T> = { value: T } | { error: string };

/**
 * Sends one source's requests. The first goes alone, and once the provider
 * refuses the account nothing more is sent, so a bad key costs one request.
 */
export class Sender {
  /** Why the provider refused the account, once it has. */
  refusal: string | null = null;
  private accepted = false;

  constructor(private readonly concurrency: number) {}

  /** Outcomes in item order; null for an item that was never sent. */
  async send<I, O>(
    items: I[],
    call: (item: I) => Promise<O>,
  ): Promise<(Outcome<O> | null)[]> {
    const outcomes: (Outcome<O> | null)[] = items.map(() => null);
    let next = 0;
    const sendNext = async () => {
      const index = next++;
      try {
        outcomes[index] = { value: await call(items[index]) };
        this.accepted = true;
      } catch (error) {
        outcomes[index] = { error: errorText(error) };
        if (
          error instanceof AppError &&
          (error.code === "DATA_SOURCE_REJECTED" ||
            error.code === "INSUFFICIENT_CREDITS")
        ) {
          this.refusal = error.message;
        }
      }
    };
    while (!this.accepted && !this.refusal && next < items.length) {
      await sendNext();
    }
    const worker = async () => {
      while (!this.refusal && next < items.length) await sendNext();
    };
    await Promise.all(Array.from({ length: this.concurrency }, worker));
    return outcomes;
  }
}

export type Check = { name: string; pass: boolean; detail: string };

/** A refused account explains every other failure, so it is reported alone. */
export function withRefusal(checks: Check[], sender: Sender): Check[] {
  if (!sender.refusal) return checks;
  const detail = `refused, stopped. ${sender.refusal}`;
  return [
    ...checks.filter((check) => check.pass),
    { name: "account", pass: false, detail },
  ];
}

const PROMPT = "Cách pha cà phê phin ngon tại nhà như thế nào?";

/** Asks every engine the same Vietnamese question, one check per engine. */
export async function askEngines(
  engines: PromptExplorerModel[],
  sender: Sender,
  ask: (input: AiAnswerRequest) => Promise<AiAnswer>,
  costOf: (engine: PromptExplorerModel) => string,
): Promise<Check[]> {
  const outcomes = await sender.send(engines, async (engine) => {
    const answer = await ask({
      engine,
      prompt: PROMPT,
      webSearch: true,
      countryCode: "VN",
    });
    return { answer, cost: costOf(engine) };
  });
  return engines.flatMap((engine, index) => {
    const outcome = outcomes[index];
    if (!outcome) return [];
    const name = `${engine} answer`;
    if ("error" in outcome) {
      return [{ name, pass: false, detail: outcome.error }];
    }
    const { answer, cost } = outcome.value;
    if (!answer.shown) {
      const detail = `Google showed no AI Overview for "${PROMPT}" (${cost}). It decides this per search, so check the same search in Chrome.`;
      return [{ name, pass: false, detail }];
    }
    const excerpt = answer.plainText.replace(/\s+/g, " ").trim().slice(0, 80);
    const detail = `model ${answer.modelName ?? "not named"}, ${answer.citations.length} citations, ${cost}: "${excerpt}"`;
    return [{ name, pass: excerpt.length > 0, detail }];
  });
}
