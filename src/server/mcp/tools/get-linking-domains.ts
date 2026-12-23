import { z } from "zod";
import { LinkIndexService } from "@/server/features/link-index/LinkIndexService";
import { buildProjectMeta } from "@/server/mcp/context";
import { mcpResponse } from "@/server/mcp/formatters";
import { optionalMetaOutputSchema } from "@/server/mcp/output-schemas";
import { withMcpProjectAuth } from "@/server/mcp/project-auth";
import { projectIdSchema } from "@/server/mcp/schemas";
import { formatMcpTable, type McpTableColumn } from "@/server/mcp/table";
import type { BacklinkReport, LinkLookup } from "@/shared/link-profile";

const domainInput = z.string().trim().min(1).max(2048);

const inputSchema = {
  projectId: projectIdSchema,
  domain: domainInput.describe("Domain to look up, e.g. example.com."),
  competitor: domainInput
    .optional()
    .describe(
      "Also return the domains that link to this competitor but not to `domain`.",
    ),
} as const;

type Args = z.infer<z.ZodObject<typeof inputSchema>>;
type LinkingDomain = { domain: string; authority: number };

const linkingDomainsSchema = z.array(
  z.object({ domain: z.string(), authority: z.number() }),
);
const lookupSchema = z.object({ state: z.string() }).passthrough();

const COLUMNS: McpTableColumn<LinkingDomain>[] = [
  { header: "domain", value: (entry) => entry.domain },
  { header: "authority", value: (entry) => entry.authority },
];

function describe(lookup: LinkLookup): string {
  if (lookup.state === "not_found") {
    return `${lookup.domain}: no links in this crawl. It is a sample of the web, so this does not prove there are none.`;
  }
  const { profile } = lookup;
  const popularity = profile.popularity
    .map(
      ({ country, bucket }) =>
        `top ${bucket} ${country === "*" ? "worldwide" : `in ${country.toUpperCase()}`}`,
    )
    .join(", ");
  return `${profile.domain}: ${profile.linkingDomains} linking domains, authority ${profile.authority}/100, rank ${profile.rank} by links. Chrome popularity: ${popularity || "outside the published lists"}.`;
}

function section(title: string, domains: LinkingDomain[] | null): string[] {
  return domains
    ? [`${title} (${domains.length}):\n${formatMcpTable(domains, COLUMNS)}`]
    : [];
}

function toText(report: BacklinkReport): string {
  const { lookup, changes, competitor, index } = report;
  return [
    `Source: Common Crawl ${index.period}.`,
    describe(lookup),
    ...(lookup.state === "found"
      ? section("Strongest linking domains", lookup.profile.referrers)
      : []),
    ...(changes
      ? [
          `Previous crawl (${changes.previousPeriod}): ${changes.previousLinkingDomains} linking domains.`,
          ...section("Only in the latest crawl", changes.gained),
          ...section("Only in the previous crawl", changes.lost),
        ]
      : []),
    ...(competitor
      ? [
          describe(competitor.lookup),
          ...(competitor.gap
            ? section("Link to the competitor only", competitor.gap)
            : [
                "The link gap can't be computed: the domain has more linking domains than the index lists.",
              ]),
        ]
      : []),
  ].join("\n\n");
}

export const getLinkingDomainsTool = {
  name: "get_linking_domains",
  config: {
    title: "Get linking domains (free)",
    description:
      "Which domains link to a domain, its authority and world rank by links, and its Chrome popularity by country, from Common Crawl's open web graph. Free: needs no DataForSEO key and charges no credits, so use it first and use get_backlinks_overview or get_backlinks_profile only when source URLs, anchor text, nofollow or dates are required. Works at domain level, not per page. The crawl is a sample, so totals are lower bounds, and about 1 in 5 linking domains differ between crawls from sampling alone: verify before calling a link new or lost.",
    inputSchema,
    outputSchema: {
      index: z
        .object({
          period: z.string(),
          domainsInGraph: z.number(),
          maxReferrers: z.number(),
        })
        .passthrough(),
      lookup: lookupSchema,
      changes: z
        .object({
          previousPeriod: z.string(),
          previousLinkingDomains: z.number(),
          gained: linkingDomainsSchema.nullable(),
          lost: linkingDomainsSchema.nullable(),
        })
        .nullable(),
      competitor: z
        .object({
          lookup: lookupSchema,
          gap: linkingDomainsSchema.nullable(),
        })
        .nullable(),
      ...optionalMetaOutputSchema,
    },
    annotations: {
      readOnlyHint: true,
      openWorldHint: true,
      destructiveHint: false,
    },
  },
  handler: withMcpProjectAuth(async (args: Args, context) => {
    const report = await LinkIndexService.getBacklinks(args);
    return mcpResponse({
      text: toText(report),
      meta: buildProjectMeta(
        context,
        args.projectId,
        `/p/${args.projectId}/backlinks?linkView=free&target=${encodeURIComponent(args.domain)}`,
      ),
      structuredContent: { ...report },
    });
  }),
};
