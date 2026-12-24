import { createFileRoute } from "@tanstack/react-router";
import { DocsBody } from "fumadocs-ui/page";
import { mdxComponents } from "@/components/mdx-components";
import { ClosingCta, PageHero } from "@/components/page-parts";
import { LINKS } from "@/landing/links";
import { StoryDemo } from "@/landing/story-demo";
import { buildPageSeo, SITE_URL, toCanonicalUrl } from "@/lib/seo";
import GoogleSearchConsoleMcpContent, {
  frontmatter,
} from "../../../content/marketing/google-search-console-mcp.mdx";

const PATH = "/google-search-console-mcp";

const softwareApplicationLd = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "EchoSEO Google Search Console MCP",
  applicationCategory: "BusinessApplication",
  operatingSystem: "macOS, Linux, Windows",
  url: toCanonicalUrl(PATH),
  description: frontmatter.description,
  // Google can quote this in a rich result, so it must match the page: free.
  offers: {
    "@type": "Offer",
    price: "0",
    priceCurrency: "USD",
  },
  provider: {
    "@type": "Organization",
    name: "EchoSEO",
    url: SITE_URL,
  },
};

export const Route = createFileRoute("/_marketing/google-search-console-mcp")({
  head: () =>
    buildPageSeo({
      title: frontmatter.title,
      description: frontmatter.description,
      path: PATH,
      titleSuffix: "EchoSEO",
      ogType: "article",
    }),
  component: GoogleSearchConsoleMcpPage,
});

function GoogleSearchConsoleMcpPage() {
  return (
    <article>
      <PageHero
        title="Ask your AI agent about your Google traffic"
        lead="EchoSEO is a Google Search Console MCP server you run yourself. Your agent reads clicks, positions, drops and indexing from Google's own data, for free."
      >
        <StoryDemo />
      </PageHero>
      <div className="mx-auto max-w-[56rem] px-5 py-16 sm:px-8 sm:py-24">
        <DocsBody className="site-prose min-w-0">
          <GoogleSearchConsoleMcpContent components={mdxComponents} />
        </DocsBody>
      </div>
      <ClosingCta
        links={[
          { label: "MCP setup for each client", href: "/docs/mcp" },
          { label: "Search Console setup guide", href: LINKS.searchConsole },
          { label: "All 35 tools", href: "/features/mcp" },
        ]}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(softwareApplicationLd),
        }}
      />
    </article>
  );
}
