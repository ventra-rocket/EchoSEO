import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "react-intl";
import { describe, expect, it, vi } from "vitest";
import { SerpAnalysisCard } from "./SerpAnalysisCard";
import type { SerpResultItem } from "@/types/keywords";
import { en } from "@/client/i18n/messages/en";

// The states under test link to the help page; the router itself is not.
vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children }: { to: string; children?: ReactNode }) =>
    createElement("a", { href: to }, children),
  linkOptions: (options: unknown) => options,
}));

const baseProps = {
  items: [] as SerpResultItem[],
  keyword: "seo tools",
  loading: false,
  error: null,
  onRetry: vi.fn(),
  page: 0,
  pageSize: 10,
  deepDepth: 100,
  onPageChange: vi.fn(),
};

// SerpAnalysisCard resolves its copy through react-intl (SERP empty state,
// pagination, retry), so it needs an IntlProvider around it the same way the
// real app does — see SitePicker.test.ts for the same pattern.
function renderCard(
  props: Partial<typeof baseProps> & {
    seoKeyMissing: boolean;
    canLoadMore?: boolean;
    loadingMore?: boolean;
  },
) {
  return renderToStaticMarkup(
    createElement(
      IntlProvider,
      { locale: "en", messages: en },
      createElement(SerpAnalysisCard, { ...baseProps, ...props }),
    ),
  );
}

/** The opening tag of the button with this label. */
function buttonTag(markup: string, label: string) {
  const button = markup
    .split("<button")
    .find((part) => part.includes(`>${label}<`));
  if (!button) throw new Error(`No button "${label}"`);
  return button.slice(0, button.indexOf(">"));
}

describe("SerpAnalysisCard", () => {
  it("reports the missing key rather than a keyword without SERP details", () => {
    const markup = renderCard({ seoKeyMissing: true });

    expect(markup).toContain("No DataForSEO API key connected");
    expect(markup).toContain('href="/help/dataforseo-api-key"');
    expect(markup).not.toContain("No SERP details available");
  });

  it("still reports an empty SERP response for a query that ran", () => {
    const markup = renderCard({ seoKeyMissing: false });

    expect(markup).toContain("No SERP details available for this keyword yet.");
    expect(markup).not.toContain("No DataForSEO API key connected");
  });

  const twentyResults: SerpResultItem[] = Array.from(
    { length: 20 },
    (_, index) => ({
      rank: index + 1,
      title: `Result ${index + 1}`,
      url: `https://site${index + 1}.example/`,
      domain: `site${index + 1}.example`,
      description: "",
      etv: null,
      estimatedPaidTrafficCost: null,
      referringDomains: null,
      backlinks: null,
      isNew: false,
      rankChange: null,
    }),
  );

  // On the last loaded page "Next" buys a deeper crawl; it must say so and
  // stay enabled instead of dead-ending at the top 20.
  it("offers the top 100 from the last loaded page of a shallow snapshot", () => {
    const markup = renderCard({
      seoKeyMissing: false,
      items: twentyResults,
      page: 1,
      canLoadMore: true,
    });

    expect(buttonTag(markup, "Load top 100")).not.toContain("disabled=");
  });

  it("stops at the last page once the deep snapshot is loaded", () => {
    const markup = renderCard({
      seoKeyMissing: false,
      items: twentyResults,
      page: 1,
      canLoadMore: false,
    });

    expect(markup).not.toContain("Load top 100");
    expect(buttonTag(markup, "Next")).toContain("disabled=");
  });
});
