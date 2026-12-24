import { FEATURE_PAGE_SLUGS } from "@/lib/feature-page-slugs";
import { LINKS } from "@/landing/links";

export type FeaturePage = {
  slug: string;
  name: string;
  /** One line for the features index. */
  summary: string;
  /** What it needs to run, for the features index. */
  needs: string;
  title: string;
  /** The lead on the page and the meta description. */
  description: string;
  /** A real screenshot. Left out for features that need a paid key to show. */
  image?: { src: string; alt: string };
  workflows: { title: string; description: string }[];
  sources: { name: string; price: string; gives: string }[];
  limits: string[];
  related: { label: string; href: string }[];
  faqs: { question: string; answer: string }[];
};

export const featurePages = {
  keywordResearch: {
    slug: FEATURE_PAGE_SLUGS.keywordResearch,
    name: "Keyword research",
    summary:
      "Collect what people type into Google, sorted into questions, comparisons and buying searches.",
    needs: "No key. DataForSEO adds search volume.",
    title: "Keyword research that starts free",
    description:
      "Type a topic and get the searches Google suggests for it, sorted by what the person wants. No key needed. Connect Search Console to see which ones you already appear for.",
    image: {
      src: "/features/keyword-research.webp",
      alt: "EchoSEO keyword ideas for one topic, grouped into questions, comparisons and buying searches",
    },
    workflows: [
      {
        title: "Collect ideas for a topic",
        description:
          "EchoSEO asks Google's own suggestions about your topic and sorts the answers into questions, comparisons and buying searches. Load more from A to Z when you want a longer list.",
      },
      {
        title: "See where you already appear",
        description:
          "With Search Console connected, each idea shows your impressions, clicks and average position. An idea with impressions and no page behind it is a good place to start.",
      },
      {
        title: "Keep the ones worth a page",
        description:
          "Copy the list, export it as CSV, or save it to the project, where you can tag it and use it later.",
      },
      {
        title: "Check demand when it matters",
        description:
          "Add a DataForSEO key and the Search volume tab shows monthly volume, difficulty, cost per click, intent and the Google results for a keyword.",
      },
    ],
    sources: [
      {
        name: "Google suggestions",
        price: "Free, no key",
        gives: "Keyword ideas, grouped by type, with CSV export.",
      },
      {
        name: "Google Search Console",
        price: "Free",
        gives: "Your own impressions, clicks and position beside each idea.",
      },
      {
        name: "DataForSEO",
        price: "Optional, billed by DataForSEO",
        gives:
          "Search volume, difficulty, cost per click, intent, trends and related keywords.",
      },
    ],
    limits: [
      "Free ideas come without search volume, and their order is not a ranking by volume.",
      "Google sometimes skips a lookup. EchoSEO tells you when ideas are missing, so you can search again.",
      "For some countries DataForSEO has only Google Ads data: volume, cost per click and trends, but no difficulty or intent.",
    ],
    related: [
      { label: "Saved keywords", href: "/features/saved-keywords" },
      { label: "Rank tracking", href: "/features/rank-tracking" },
      {
        label: "Keyword research skill",
        href: "/docs/skills/keyword-research",
      },
    ],
    faqs: [
      {
        question: "Is this a free keyword research tool?",
        answer:
          "Yes. Keyword ideas work without any key, and you run EchoSEO yourself. Only search volume and difficulty need a paid source, DataForSEO, which bills you directly.",
      },
      {
        question: "Where do the ideas come from?",
        answer:
          "From Google's autocomplete, the suggestions people see while they type. If you connect Search Console, your own numbers are added next to them.",
      },
      {
        question: "Can my AI agent do this?",
        answer:
          "Yes. The MCP tool suggest_keywords returns the same free ideas, and save_keywords puts the chosen ones in your project.",
      },
    ],
  },
  siteAudit: {
    slug: FEATURE_PAGE_SLUGS.siteAudit,
    name: "Site audit",
    summary:
      "Crawl your site, fix what is broken, and scan again to see which fixes landed.",
    needs: "No key. A free Google key adds Lighthouse.",
    title: "A site audit that checks your fixes",
    description:
      "Crawl your site for technical SEO problems, read why each one matters, then scan again to see what is really fixed, what is still there and what is new.",
    image: {
      src: "/features/site-audit.webp",
      alt: "EchoSEO site audit with a health score and the issues to fix first",
    },
    workflows: [
      {
        title: "Crawl the site",
        description:
          "The crawler reads robots.txt and your sitemaps, follows internal links on the same site, and slows down when the site pushes back. One audit covers up to 5,000 pages.",
      },
      {
        title: "Start with what matters",
        description:
          "Issues are sorted into critical, high and low. Each one lists the affected pages, the value that was measured, the steps to fix it and a link to Google's own documentation.",
      },
      {
        title: "Scan again after the fix",
        description:
          "The next audit is compared with an earlier one. You see which issues are resolved, which are still present, which are new, and which pages changed.",
      },
      {
        title: "Hand it over",
        description:
          "Export pages and issues for a developer, compare your pages with up to three competitors, or turn on a weekly report by email, which needs a Resend key.",
      },
    ],
    sources: [
      {
        name: "EchoSEO's own crawler",
        price: "Free, no key",
        gives:
          "Status codes, titles, descriptions, headings, canonicals, noindex, broken internal links, orphan pages, sitemap gaps, image alt text and response times.",
      },
      {
        name: "Google PageSpeed Insights",
        price: "Free key from Google",
        gives:
          "Lighthouse scores for performance, SEO and accessibility on a sample of your pages.",
      },
      {
        name: "Google Search Console",
        price: "Free",
        gives: "Clicks, impressions and index status beside the crawl.",
      },
      {
        name: "OpenRouter",
        price: "Optional, billed by OpenRouter",
        gives: "A short AI explanation of an issue for your site.",
      },
    ],
    limits: [
      "Audits do not check redirect chains, structured data or AI crawler rules yet.",
      "If a crawl stops early or the site blocks pages, the report says so. A partial crawl is never shown as a clean result.",
      "The crawler reads the HTML your server sends. Content added later by JavaScript is not seen.",
    ],
    related: [
      { label: "Domain comparison", href: "/features/domain-overview" },
      { label: "Search Console over MCP", href: "/google-search-console-mcp" },
      { label: "MCP for AI agents", href: "/features/mcp" },
    ],
    faqs: [
      {
        question: "Is the SEO audit free?",
        answer:
          "Yes. The crawl, the issues and the comparison with earlier audits need no key. Lighthouse needs a PageSpeed Insights key, which Google gives out for free.",
      },
      {
        question: "How does EchoSEO know an issue is fixed?",
        answer:
          "It reads the pages again. An issue counts as resolved only when a later crawl no longer finds it.",
      },
      {
        question: "Can an AI agent run it?",
        answer:
          "Yes. Over MCP an agent can start an audit, wait for it and read the issues with their evidence. It cannot change your website.",
      },
    ],
  },
  backlinkChecker: {
    slug: FEATURE_PAGE_SLUGS.backlinkChecker,
    name: "Backlinks",
    summary:
      "See which domains link to a site, and which link to a competitor but not to you.",
    needs: "No key. DataForSEO adds link URLs and anchors.",
    title: "See who links to any domain",
    description:
      "A backlink checker built on Common Crawl's open data. See the strongest domains that link to a site and find the ones that link to a competitor but not to you. No key needed.",
    image: {
      src: "/features/backlink-checker.webp",
      alt: "EchoSEO backlinks page listing the strongest domains that link to a site",
    },
    workflows: [
      {
        title: "Look up a domain",
        description:
          "Get the number of linking domains, an authority score, the domain's world rank by links, and the 200 strongest domains that link to it.",
      },
      {
        title: "Find the gap",
        description:
          "Add a competitor and EchoSEO lists the domains that link to them but not to you. That is a ready list of sites to contact.",
      },
      {
        title: "Go down to single links",
        description:
          "With a DataForSEO key you also get the linking page, the anchor text, nofollow, lost and broken links, and spam signals.",
      },
    ],
    sources: [
      {
        name: "Common Crawl",
        price: "Free, no key",
        gives:
          "Linking domains, authority, world rank and link gap, for about 111 million domains.",
      },
      {
        name: "DataForSEO",
        price: "Optional, billed by DataForSEO",
        gives:
          "Link URLs, anchors, nofollow, first seen dates, and new and lost links over the last year.",
      },
    ],
    limits: [
      "Common Crawl visits a sample of the web. Real totals are higher, and new or small websites are often missing.",
      "Free data works for whole domains. It does not know the linking page or the anchor text.",
      "About one in five linking domains differ between two crawls from sampling alone. Open the site before you call a link new or lost.",
      "The authority score is EchoSEO's own. It cannot be compared with Ahrefs DR or Moz DA.",
    ],
    related: [
      { label: "Domain comparison", href: "/features/domain-overview" },
      {
        label: "Link prospecting skill",
        href: "/docs/skills/link-prospecting",
      },
      {
        label: "How the free link data is built",
        href: `${LINKS.repo}/blob/main/docs/LINK_INDEX.md`,
      },
    ],
    faqs: [
      {
        question: "Is this a free backlink checker?",
        answer:
          "Yes, at domain level. You see which domains link to a site without any key. Individual link URLs and anchor text need DataForSEO.",
      },
      {
        question: "Can I check a competitor?",
        answer:
          "Yes. Any domain works, and adding your own next to a competitor shows the link gap.",
      },
      {
        question: "How fresh is the data?",
        answer:
          "Common Crawl publishes a new web graph about once a month, and EchoSEO rebuilds its index when that happens.",
      },
    ],
  },
  domainOverview: {
    slug: FEATURE_PAGE_SLUGS.domainOverview,
    name: "Domain comparison",
    summary:
      "Put up to five domains side by side: authority, linking domains and popularity.",
    needs: "No key. DataForSEO adds traffic and keywords.",
    title: "Compare domains side by side",
    description:
      "A domain overview for you and your competitors: authority, linking domains and popularity in Chrome, with no key. Add DataForSEO for estimated traffic, ranking keywords and top pages.",
    image: {
      src: "/features/domain-overview.webp",
      alt: "EchoSEO domain overview comparing authority, linking domains and popularity",
    },
    workflows: [
      {
        title: "Compare up to five domains",
        description:
          "Enter your domain and your competitors. EchoSEO shows authority, linking domains and world rank by links in one table.",
      },
      {
        title: "See how visited they are",
        description:
          "Popularity comes from real Chrome visits, worldwide and by country. Top 10,000 means the site is among the 10,000 most visited.",
      },
      {
        title: "Read their keywords and pages",
        description:
          "With a DataForSEO key, one domain at a time opens up: estimated search traffic, the keywords it ranks for and its strongest pages.",
      },
    ],
    sources: [
      {
        name: "Common Crawl",
        price: "Free, no key",
        gives: "Authority, linking domains and world rank by links.",
      },
      {
        name: "Chrome UX Report",
        price: "Free, no key",
        gives: "Popularity worldwide and by country.",
      },
      {
        name: "DataForSEO",
        price: "Optional, billed by DataForSEO",
        gives:
          "Estimated traffic, organic keywords, positions and top pages for a domain.",
      },
    ],
    limits: [
      "Popularity is a band such as Top 10,000, not a visitor count.",
      "A dash means the site is outside the published lists, which is normal for small sites.",
      "Traffic from DataForSEO is an estimate. For your own site, Search Console has the real numbers.",
    ],
    related: [
      { label: "Backlinks", href: "/features/backlink-checker" },
      {
        label: "Competitor analysis skill",
        href: "/docs/skills/competitor-analysis",
      },
      { label: "Keyword research", href: "/features/keyword-research" },
    ],
    faqs: [
      {
        question: "What is a domain overview?",
        answer:
          "A short profile of a website in search: how strong it is, who links to it, how popular it is and, with paid data, which keywords and pages bring it traffic.",
      },
      {
        question: "How does this compare to Semrush Domain Overview?",
        answer:
          "Semrush has a much larger database of its own. EchoSEO's free view compares strength and popularity. Traffic and keywords come from DataForSEO, which you pay per request instead of a monthly plan.",
      },
      {
        question: "Can I see a competitor's keywords for free?",
        answer:
          "No. We have not found a free source for them, so that part needs a DataForSEO key.",
      },
    ],
  },
  rankTracking: {
    slug: FEATURE_PAGE_SLUGS.rankTracking,
    name: "Rank tracking",
    summary:
      "Follow your positions on Google by country, language and device, on a schedule you set.",
    needs: "cloro.dev or DataForSEO",
    title: "Rank tracking on your own schedule",
    description:
      "Follow where your pages rank on Google, on desktop and mobile, by country and language. Check by hand, daily, weekly or monthly, and see your real Search Console clicks beside each position.",
    image: {
      src: "/landing/rank-tracking-en-light.webp",
      alt: "EchoSEO rank tracking with visibility, positions and a chart of rankings over time",
    },
    workflows: [
      {
        title: "Choose what to follow",
        description:
          "Add a domain, a country and a language, then your keywords. One domain can have a tracker for each market, with up to 1,000 keywords each.",
      },
      {
        title: "Check when you want",
        description:
          "Run a check by hand, or every day, week or month. Schedules start switched off, and EchoSEO shows the estimated cost before a check runs.",
      },
      {
        title: "See what moved",
        description:
          "Compare with yesterday, last week, last month or 90 days ago. Each keyword has its history, the page that ranks and the special results around it, such as an AI Overview.",
      },
      {
        title: "Set it against real clicks",
        description:
          "With Search Console connected, clicks, impressions and average position from Google sit next to each tracked position.",
      },
    ],
    sources: [
      {
        name: "cloro.dev",
        price: "Free plan, then paid",
        gives: "Google positions down to 30.",
      },
      {
        name: "DataForSEO",
        price: "Billed by DataForSEO",
        gives:
          "Google positions down to 100, plus volume and difficulty for tracked keywords.",
      },
      {
        name: "Google Search Console",
        price: "Free",
        gives: "Real clicks and impressions for the same keywords.",
      },
    ],
    limits: [
      "There is no free source for live Google positions. You need a key for one of the two services.",
      "When Google returns an unusual page, EchoSEO reads it once more. If it still looks wrong, the check is marked unreliable and never shown as a drop.",
      "Checks through cloro.dev are new. They are built and tested, but have had little use with real accounts.",
    ],
    related: [
      { label: "Keyword research", href: "/features/keyword-research" },
      { label: "Search Console over MCP", href: "/google-search-console-mcp" },
      { label: "Which services cost what", href: "/pricing" },
    ],
    faqs: [
      {
        question: "Does it track mobile and desktop?",
        answer:
          "Yes, either one or both. Tracking both doubles the number of checks you pay your data service for.",
      },
      {
        question: "Can I track my position on Google Maps?",
        answer:
          "Yes, with the Local Rank Grid. It checks a business at every point of a grid around it, and it needs a Bright Data or DataForSEO key.",
      },
      {
        question: "Can I see my rankings without paying?",
        answer:
          "Search Console gives your average position for free, and EchoSEO shows it in Search Performance. It is an average of real views, not a live check.",
      },
    ],
  },
  savedKeywords: {
    slug: FEATURE_PAGE_SLUGS.savedKeywords,
    name: "Saved keywords",
    summary:
      "One list per project, with tags, filters and export. Your AI agent can use it too.",
    needs: "No key",
    title: "Keep the keywords worth a page",
    description:
      "Save keywords from research, tag them by page or topic, filter the list and export it. Your AI agent reads and writes the same list over MCP.",
    image: {
      src: "/features/saved-keywords.webp",
      alt: "EchoSEO saved keywords with tags and filters",
    },
    workflows: [
      {
        title: "Save from anywhere",
        description:
          "Keep keywords from free ideas, from Search Console queries near the top of Google, or from a list you paste or import.",
      },
      {
        title: "Tag by page or topic",
        description:
          "Tags turn a long list into a plan: one tag for each page you mean to write or improve.",
      },
      {
        title: "Use the list",
        description:
          "Filter it, copy it, export it to CSV or a sheet, or let an agent group it into pages with the keyword clustering skill.",
      },
    ],
    sources: [
      {
        name: "Your own project",
        price: "Free, no key",
        gives:
          "Saving, tags, filters and export. The list lives in your own database.",
      },
      {
        name: "DataForSEO",
        price: "Optional, billed by DataForSEO",
        gives:
          "Volume, difficulty, cost per click and intent for saved keywords.",
      },
    ],
    limits: [
      "Without DataForSEO the metric columns stay empty.",
      "EchoSEO does not group keywords by itself. The clustering skill lets your AI agent do it, and it asks before it changes tags.",
    ],
    related: [
      { label: "Keyword research", href: "/features/keyword-research" },
      {
        label: "Keyword clustering skill",
        href: "/docs/skills/keyword-clustering",
      },
      { label: "MCP for AI agents", href: "/features/mcp" },
    ],
    faqs: [
      {
        question: "Can I bring a list I already have?",
        answer: "Yes. Paste or import up to 2,000 keywords at a time.",
      },
      {
        question: "Are saved keywords tracked?",
        answer:
          "Not by themselves. Rank tracking is a separate list, so saving a keyword never starts a paid check.",
      },
      {
        question: "Who can see the list?",
        answer:
          "Only people who can open your copy of EchoSEO. It is stored where you run the app.",
      },
    ],
  },
  aiBrandVisibility: {
    slug: FEATURE_PAGE_SLUGS.aiBrandVisibility,
    name: "Mentions in AI answers",
    summary:
      "Ask AI engines your customers' questions and count how often they name your brand.",
    needs: "OpenRouter, cloro.dev or DataForSEO",
    title: "See how AI answers mention your brand",
    description:
      "Track the questions your customers ask ChatGPT, Claude, Gemini, Perplexity and Google's AI results. See how often your brand is named, which competitors appear and which sites are cited.",
    workflows: [
      {
        title: "Write the questions",
        description:
          "Add up to 25 prompts your customers might ask, your brand with its other spellings, and up to 10 competitors.",
      },
      {
        title: "Run a check",
        description:
          "Every prompt goes to every engine you selected. EchoSEO shows which service will be asked and what it charges before anything runs. A weekly check is optional.",
      },
      {
        title: "Read the answers",
        description:
          "See the mention rate per engine, your share against competitors and the domains cited most. Each stored answer is there to open.",
      },
      {
        title: "Look up any brand",
        description:
          "Brand Lookup shows known ChatGPT and Google AI Overview answers that mention a brand. It needs DataForSEO, the only source we found for this data.",
      },
    ],
    sources: [
      {
        name: "OpenRouter",
        price: "Usually $0.01 to $0.03 an answer",
        gives:
          "ChatGPT, Claude, Gemini and Perplexity through their APIs, with web search. No subscription.",
      },
      {
        name: "cloro.dev",
        price: "Free plan, then paid",
        gives:
          "ChatGPT, Gemini, Google AI Overview and Google AI Mode as a signed-out visitor sees them.",
      },
      {
        name: "DataForSEO",
        price: "Billed by DataForSEO",
        gives:
          "ChatGPT, Claude, Gemini and Perplexity through their APIs, and Brand Lookup.",
      },
    ],
    limits: [
      "AI answers change from one run to the next. Compare several checks before you call a change a trend.",
      "An API answer can differ from what the app shows. cloro.dev reads the app, OpenRouter asks the API.",
      "Google shows an AI Overview only for some searches. When there is none, the prompt does not count against you.",
      "This feature is new and has had little use with real accounts.",
    ],
    related: [
      { label: "Prompt Explorer", href: "/features/ai-search-prompts" },
      { label: "Which key asks which engine", href: LINKS.aiVisibility },
      { label: "MCP for AI agents", href: "/features/mcp" },
    ],
    faqs: [
      {
        question: "What counts as a mention?",
        answer:
          "The words of the answer name your brand or one of its other spellings. A link to your site in the sources counts as cited, not as mentioned.",
      },
      {
        question: "Is there a free way to do this?",
        answer:
          "No engine lets a tool ask questions for free. The cheapest way in is OpenRouter, paid per answer, or the free plan of cloro.dev.",
      },
      {
        question: "Does this replace keyword research?",
        answer:
          "No. It adds one more place to watch. Pages that rank well are still a common source for AI answers, so the basics come first.",
      },
    ],
  },
  aiSearchPrompts: {
    slug: FEATURE_PAGE_SLUGS.aiSearchPrompts,
    name: "Prompt Explorer",
    summary:
      "Send one question to several AI engines and compare the answers and their sources.",
    needs: "OpenRouter, cloro.dev or DataForSEO",
    title: "Ask every AI engine the same question",
    description:
      "Send one prompt to ChatGPT, Claude, Gemini, Perplexity and Google's AI results, then compare the answers, the sources they cite and whether they name your brand.",
    workflows: [
      {
        title: "Ask what a customer would ask",
        description:
          "Write the prompt, pick the engines and a country for web search, and add a brand to look for.",
      },
      {
        title: "Compare the answers",
        description:
          "Answers sit in one view, and EchoSEO marks which of them name the brand.",
      },
      {
        title: "Follow the sources",
        description:
          "Every answer lists the pages it cites. Those pages show which sites the engines rely on for your topic.",
      },
    ],
    sources: [
      {
        name: "OpenRouter",
        price: "Usually $0.01 to $0.03 an answer",
        gives:
          "ChatGPT, Claude, Gemini and Perplexity through their APIs, with web search.",
      },
      {
        name: "cloro.dev",
        price: "Free plan, then paid",
        gives:
          "ChatGPT, Gemini, Google AI Overview and Google AI Mode as a signed-out visitor sees them.",
      },
      {
        name: "DataForSEO",
        price: "Billed by DataForSEO",
        gives: "ChatGPT, Claude, Gemini and Perplexity through their APIs.",
      },
    ],
    limits: [
      "Without one of these keys there is nothing to ask, so the page explains how to connect one.",
      "With several keys, each engine uses the first service that supports it. The page names that service before you run.",
      "One answer is one sample. Use Prompt Tracking to follow a question over time.",
    ],
    related: [
      {
        label: "Mentions in AI answers",
        href: "/features/ai-brand-visibility",
      },
      { label: "Which key asks which engine", href: LINKS.aiVisibility },
      { label: "Keyword research", href: "/features/keyword-research" },
    ],
    faqs: [
      {
        question: "Which engines can I ask?",
        answer:
          "ChatGPT, Claude, Gemini, Perplexity, Google AI Overview and Google AI Mode. Which of them you get depends on the key you add.",
      },
      {
        question: "Why does an answer differ from the one in my app?",
        answer:
          "OpenRouter and DataForSEO call the model's API, which can answer differently from the app. cloro.dev reads what a signed-out visitor sees.",
      },
      {
        question: "What does one run cost?",
        answer:
          "Through OpenRouter an answer usually costs $0.01 to $0.03, so four engines cost a few cents. You pay OpenRouter directly.",
      },
    ],
  },
} satisfies Record<string, FeaturePage>;

type FeatureRow = {
  name: string;
  summary: string;
  needs: string;
  href: string;
};

const row = (page: FeaturePage): FeatureRow => ({
  name: page.name,
  summary: page.summary,
  needs: page.needs,
  href: `/features/${page.slug}`,
});

/** Everything the app does, in the order the features index shows it. */
export const featureGroups: { label: string; rows: FeatureRow[] }[] = [
  {
    label: "Your site",
    rows: [
      row(featurePages.siteAudit),
      {
        name: "Search performance",
        summary:
          "Clicks, impressions and positions from Google, the pages that dropped, and what a page is missing for a search.",
        needs: "Search Console, free",
        href: "/google-search-console-mcp",
      },
      row(featurePages.rankTracking),
      {
        name: "Local Rank Grid",
        summary:
          "Where a business ranks on Google Maps at every point of a grid around it.",
        needs: "Bright Data or DataForSEO",
        href: LINKS.docker,
      },
    ],
  },
  {
    label: "Your market",
    rows: [
      row(featurePages.keywordResearch),
      row(featurePages.savedKeywords),
      row(featurePages.backlinkChecker),
      row(featurePages.domainOverview),
    ],
  },
  {
    label: "AI",
    rows: [
      {
        name: "MCP for AI agents",
        summary:
          "35 tools that let Claude, Codex, Cursor and other clients work on your data.",
        needs: "No key",
        href: "/features/mcp",
      },
      row(featurePages.aiBrandVisibility),
      row(featurePages.aiSearchPrompts),
    ],
  },
];
