import { useIntl } from "react-intl";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/client/ui/tabs";

type McpTool = {
  name: string;
  title: string;
  description: string;
};

type ToolCategory = {
  label: string;
  tools: McpTool[];
};

const toolCategories: ToolCategory[] = [
  {
    label: "Keywords",
    tools: [
      {
        name: "research_keywords",
        title: "Research keywords",
        description: "Get keyword ideas with volume, difficulty, and CPC.",
      },
      {
        name: "get_rank_tracker",
        title: "Get rank tracking positions",
        description: "Read tracked keyword positions.",
      },
      {
        name: "get_keyword_metrics",
        title: "Get keyword metrics",
        description:
          "Volume, difficulty, intent, CPC, and trends for any keyword list.",
      },
      {
        name: "list_saved_keywords",
        title: "Get saved keywords",
        description: "Pull your saved keyword lists.",
      },
      {
        name: "save_keywords",
        title: "Save keywords",
        description: "Save keywords back to EchoSEO.",
      },
    ],
  },
  {
    label: "Competitive Research",
    tools: [
      {
        name: "get_serp_results",
        title: "Get SERP results",
        description: "See live Google results for a keyword.",
      },
      {
        name: "find_serp_competitors",
        title: "Find SERP competitors",
        description: "Compare domains across a keyword set.",
      },
      {
        name: "get_ranked_keywords",
        title: "Get ranked keywords",
        description: "Find exact keyword, page, and rank rows.",
      },
      {
        name: "get_domain_overview",
        title: "Get domain overview",
        description: "Summarize a domain's organic footprint.",
      },
      {
        name: "get_domain_keyword_suggestions",
        title: "Get domain keywords",
        description: "Find keywords a domain already ranks for.",
      },
      {
        name: "get_backlinks_overview",
        title: "Get backlinks overview",
        description: "Check backlink and referring-domain stats.",
      },
      {
        name: "get_backlinks_profile",
        title: "Get backlinks profile",
        description: "Fetch paginated link-level backlink rows.",
      },
    ],
  },
  {
    label: "Local Business",
    tools: [
      {
        name: "search_local_businesses",
        title: "Search local businesses",
        description: "Find local business candidates near a coordinate.",
      },
      {
        name: "get_local_serp_results",
        title: "Get local SERP results",
        description: "Fetch one Maps or Local Finder result set.",
      },
      {
        name: "get_google_business_questions",
        title: "Get business questions",
        description: "Read Google Business Profile Q&A rows.",
      },
    ],
  },
  {
    label: "Search Console",
    tools: [
      {
        name: "get_search_console_performance",
        title: "Get Search Console performance",
        description:
          "Read clicks, impressions, CTR, and position from Search Console.",
      },
      {
        name: "get_search_drops",
        title: "Get search drops",
        description:
          "Find pages or queries that lost clearly more Google clicks than normal, and what changed.",
      },
      {
        name: "get_page_brief",
        title: "Get page brief",
        description: "See what a page is missing for a search query.",
      },
      {
        name: "get_search_tasks",
        title: "Get search tasks",
        description:
          "List the pages being improved, with Search Console data from before and after each change.",
      },
      {
        name: "inspect_urls",
        title: "Inspect URLs",
        description:
          "Check index status, crawl, and canonical for up to 10 URLs.",
      },
    ],
  },
];

export function AvailableTools() {
  const intl = useIntl();
  return (
    <Tabs variant="pill" defaultValue={toolCategories[0].label}>
      <div className="px-4 pt-4 pb-1">
        <TabsList
          className="max-w-full"
          aria-label={intl.formatMessage({
            id: "aiWorkspace.availableTools.heading",
          })}
        >
          {toolCategories.map(({ label, tools }) => (
            <TabsTrigger
              key={label}
              value={label}
              badge={intl.formatNumber(tools.length)}
            >
              {label}
            </TabsTrigger>
          ))}
        </TabsList>
      </div>
      {toolCategories.map(({ label, tools }) => (
        <TabsContent key={label} value={label}>
          <ul className="divide-y divide-border">
            {tools.map((tool) => (
              <li
                key={tool.name}
                className="grid gap-x-6 gap-y-0.5 px-5 py-3 text-sm sm:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]"
              >
                <div className="min-w-0">
                  <p className="font-medium">{tool.title}</p>
                  <code className="font-mono text-xs break-all text-muted-foreground">
                    {tool.name}
                  </code>
                </div>
                <p className="text-[13px] text-pretty text-muted-foreground">
                  {tool.description}
                </p>
              </li>
            ))}
          </ul>
        </TabsContent>
      ))}
    </Tabs>
  );
}
