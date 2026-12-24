import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createIntl, RawIntlProvider } from "react-intl";
import { describe, expect, it } from "vitest";
import { en } from "@/client/i18n/messages/en";
import { vi as viMessages } from "@/client/i18n/messages/vi";
import type { AiEngineSources } from "@/shared/ai-answer-source";
import type {
  AiVisibilityOverview,
  AiVisibilityResults,
} from "@/types/schemas/ai-visibility";
import { PromptsCard } from "./PromptsCard";
import { CitedDomainsCard, OverallCard, ShareCard } from "./ResultsPanels";
import { RunControls } from "./RunControls";
import { TrackerSettingsForm } from "./TrackerSettingsForm";

const CATALOGS = { en, vi: viMessages } as const;

function render(locale: keyof typeof CATALOGS, node: ReactNode) {
  const errors: string[] = [];
  const intl = createIntl({
    locale,
    messages: CATALOGS[locale],
    onError: (error) => errors.push(error.message),
  });
  const markup = renderToStaticMarkup(
    createElement(RawIntlProvider, { value: intl }, node),
  );
  return { markup, errors };
}

const results: AiVisibilityResults = {
  overall: { completed: 4, mentioned: 1, rate: 25 },
  trend: [
    {
      runId: "r1",
      createdAt: "2026-12-08T05:00:00.000Z",
      status: "partial",
      overall: { completed: 4, mentioned: 1, rate: 25 },
      byEngine: {},
    },
  ],
  prompts: [
    {
      promptId: "p1",
      text: "best crm for startups",
      topic: "crm",
      branded: false,
      engines: {
        chat_gpt: {
          completed: 1,
          mentioned: 1,
          rate: 100,
          latest: "mentioned",
        },
        claude: { completed: 0, mentioned: 0, rate: null, latest: "failed" },
      },
      overall: { completed: 1, mentioned: 1, rate: 100 },
      competitorsNamed: ["Globex"],
    },
    {
      promptId: "p2",
      text: "is acme legit",
      topic: null,
      branded: true,
      engines: {},
      overall: { completed: 0, mentioned: 0, rate: null },
      competitorsNamed: [],
    },
  ],
  share: [
    {
      name: "Globex",
      domain: "globex.com",
      own: false,
      mentions: 3,
      citedAnswers: 1,
      sharePct: 75,
    },
    {
      name: "Acme",
      domain: "acme.com",
      own: true,
      mentions: 1,
      citedAnswers: 1,
      sharePct: 25,
    },
  ],
  citedDomains: [
    {
      domain: "acme.com",
      citations: 2,
      answers: 1,
      brand: { name: "Acme", own: true },
    },
    { domain: "wiki.org", citations: 1, answers: 1, brand: null },
  ],
};

const overview: AiVisibilityOverview = {
  configured: true,
  settings: {
    brandName: "Acme",
    brandDomain: "acme.com",
    brandAliases: [],
    competitors: [{ name: "Globex", domain: "globex.com", aliases: [] }],
    engines: ["chat_gpt", "claude"],
    webSearchCountryCode: null,
    scheduleEnabled: true,
    nextCheckAt: "2026-12-15T05:00:00.000Z",
    lastSkipReason: "key_missing",
  },
  promptCount: 2,
  latestRun: {
    id: "r1",
    status: "partial",
    trigger: "scheduled",
    answersTotal: 4,
    errorCode: null,
    createdAt: "2026-12-08T05:00:00.000Z",
    completedAt: "2026-12-08T05:10:00.000Z",
  },
  results,
};

const SOURCES: AiEngineSources = {
  chat_gpt: "cloro",
  claude: "openrouter",
};

const noop = () => undefined;

describe.each(["en", "vi"] as const)("AI visibility views (%s)", (locale) => {
  it("renders every message of the results views", () => {
    const { markup, errors } = render(
      locale,
      createElement("div", null, [
        createElement(RunControls, {
          key: "run",
          overview,
          sources: SOURCES,
          isStarting: false,
          onRun: noop,
        }),
        createElement(OverallCard, { key: "overall", results }),
        createElement(ShareCard, { key: "share", results }),
        createElement(CitedDomainsCard, { key: "cited", results }),
        createElement(PromptsCard, {
          key: "prompts",
          prompts: results.prompts,
          engines: overview.settings.engines,
          isAdding: false,
          onAdd: () => Promise.resolve(),
          onUpdate: noop,
          onRemove: noop,
          onOpen: noop,
        }),
      ]),
    );
    expect(errors).toEqual([]);
    expect(markup).toContain("best crm for startups");
    expect(markup).toContain("Globex");
    expect(markup).toContain("wiki.org");
    // The skipped scheduled check explains itself.
    expect(markup).toContain(
      CATALOGS[locale]["aiVisibility.run.skip.key_missing"],
    );
  });

  it("says why a prompt cell is empty instead of showing a zero", () => {
    const { markup } = render(
      locale,
      createElement(PromptsCard, {
        prompts: results.prompts,
        engines: overview.settings.engines,
        isAdding: false,
        onAdd: () => Promise.resolve(),
        onUpdate: noop,
        onRemove: noop,
        onOpen: noop,
      }),
    );
    const catalog = CATALOGS[locale];
    expect(markup).toContain(catalog["aiVisibility.prompts.cell.failed"]);
    expect(markup).toContain(catalog["aiVisibility.prompts.cell.none"]);
  });

  it("renders the settings form with the weekly cost hint", () => {
    const { markup, errors } = render(
      locale,
      createElement(TrackerSettingsForm, {
        projectId: "p",
        settings: overview.settings,
        isNew: false,
        sources: SOURCES,
        promptCount: 2,
        isSaving: false,
        onSave: noop,
      }),
    );
    expect(errors).toEqual([]);
    expect(markup).toContain("globex.com");
  });
});
