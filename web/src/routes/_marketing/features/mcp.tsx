import { createFileRoute } from "@tanstack/react-router";
import {
  ClosingCta,
  PageHero,
  Questions,
  type Question,
} from "@/components/page-parts";
import { AgentDemo } from "@/landing/agent-demo";
import { landingCopy } from "@/landing/copy";
import { LINKS } from "@/landing/links";
import { buildPageSeo } from "@/lib/seo";

const mcpDescription =
  "An SEO MCP server you run yourself. Its 35 tools let Claude, Codex, Cursor and other clients audit your site, find keywords and read your Search Console data.";

/** Every tool in src/server/mcp/server.ts of the app, by what it needs. */
const TOOL_GROUPS = [
  {
    needs: "No key",
    text: "Site audits, free keyword ideas, linking domains, and your projects and saved keywords.",
    tools: [
      "whoami",
      "list_projects",
      "archive_project",
      "suggest_keywords",
      "list_saved_keywords",
      "save_keywords",
      "remove_saved_keywords",
      "get_linking_domains",
      "run_site_audit",
      "get_audit_status",
      "get_audit_issues",
      "get_audit_pages",
      "list_site_audits",
      "delete_site_audit",
    ],
  },
  {
    needs: "Search Console, free",
    text: "Your own clicks and positions, the pages that dropped, what a page is missing, and whether a change helped.",
    tools: [
      "get_search_console_performance",
      "inspect_urls",
      "get_search_drops",
      "get_page_brief",
      "get_search_tasks",
    ],
  },
  {
    needs: "Results you already have",
    text: "These read the checks you ran in the app and cost nothing to read.",
    tools: [
      "get_rank_tracker",
      "get_rank_history",
      "get_ai_visibility",
      "get_local_rank_grid",
    ],
  },
  {
    needs: "cloro.dev or DataForSEO",
    text: "Live Google results for up to 10 keywords at a time.",
    tools: ["get_serp_results"],
  },
  {
    needs: "DataForSEO",
    text: "Search volume, competitor keywords, link details and local business data. Each call is billed by DataForSEO.",
    tools: [
      "research_keywords",
      "get_keyword_metrics",
      "get_domain_overview",
      "get_domain_keyword_suggestions",
      "get_ranked_keywords",
      "find_serp_competitors",
      "get_backlinks_overview",
      "get_backlinks_profile",
      "search_local_businesses",
      "get_local_serp_results",
      "get_google_business_questions",
    ],
  },
];

const FAQS: Question[] = [
  {
    question: "What is an SEO MCP server?",
    answer:
      "MCP, the Model Context Protocol, is how AI clients call outside tools. An SEO MCP server gives your agent real data, such as audit results and search clicks, so it does not have to guess.",
  },
  {
    question: "Which clients work?",
    answer:
      "Any client that supports remote MCP servers over HTTP. Claude Code, Codex and Cursor can reach a copy on your own machine. Claude on the web connects from Anthropic's servers, so it needs a public address with sign-in.",
  },
  {
    question: "Can the agent change my website?",
    answer:
      "No. It can start an audit and edit your EchoSEO project: save or remove keywords, delete an audit, archive a project. It has no way to publish or edit pages on your site.",
  },
  {
    question: "Do I need to log in?",
    answer:
      "Not on your own machine: a local install has no login and listens only there. If you put EchoSEO on Cloudflare for a team, clients sign in through Cloudflare Access.",
  },
];

export const Route = createFileRoute("/_marketing/features/mcp")({
  head: () =>
    buildPageSeo({
      title: "SEO MCP Server for Claude, Codex and Cursor",
      description: mcpDescription,
      path: "/features/mcp",
      titleSuffix: "EchoSEO",
    }),
  component: McpPage,
});

function McpPage() {
  return (
    <article>
      <PageHero
        title="An SEO MCP server for your own data"
        lead="Install EchoSEO, add one address to your AI client, and it can use 35 tools: audit your site, find keywords and read your Search Console data."
        parent={{ label: "All features", href: "/features" }}
        actions={
          <div className="flex flex-wrap gap-3">
            <a href="/docs/mcp" className="land-btn land-btn-mint">
              Set up MCP
            </a>
            <a href="/docs/skills" className="land-btn land-btn-ghost">
              See the agent skills
            </a>
          </div>
        }
      />

      <section className="land-section">
        <div className="land-wrap">
          <h2 className="land-title">35 tools, by what they need</h2>
          <p className="land-lead text-ink-2">
            Fourteen work right after you install. The others wait until you
            connect their source.
          </p>
          <dl className="mt-10">
            {TOOL_GROUPS.map((group) => (
              <div
                key={group.needs}
                className="grid gap-x-16 gap-y-4 border-t border-line-strong py-8 last:border-b lg:grid-cols-[5fr_7fr]"
              >
                <dt>
                  <span className="block font-display text-2xl font-semibold tracking-[-0.015em]">
                    {group.needs}
                  </span>
                  <span className="mt-2 block max-w-[44ch] leading-relaxed text-ink-2">
                    {group.text}
                  </span>
                </dt>
                <dd>
                  <ul className="grid gap-x-8 gap-y-2 font-mono text-sm sm:grid-cols-2">
                    {group.tools.map((tool) => (
                      <li key={tool} className="break-words">
                        {tool}
                      </li>
                    ))}
                  </ul>
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <AgentDemo copy={landingCopy.en} />

      <Questions items={FAQS} />
      <ClosingCta
        links={[
          {
            label: "Search Console over MCP",
            href: "/google-search-console-mcp",
          },
          { label: "Install the agent skills", href: "/docs/skills/setup" },
          { label: "Which key asks which AI engine", href: LINKS.aiVisibility },
        ]}
      />
    </article>
  );
}
