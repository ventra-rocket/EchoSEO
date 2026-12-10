import { z } from "zod";
import type { SerpLiveItem } from "@/server/lib/dataforseo/serp";
import { createSeoDataProvider } from "@/server/lib/seo-data";
import { mcpResponse } from "@/server/mcp/formatters";
import { buildProjectMeta } from "@/server/mcp/context";
import { optionalMetaOutputSchema } from "@/server/mcp/output-schemas";
import { withMcpProjectAuth } from "@/server/mcp/project-auth";
import { formatMcpTable, type McpTableColumn } from "@/server/mcp/table";
import { toolErrorMessage } from "@/server/mcp/tool-error-message";
import {
  DEFAULT_LANGUAGE_CODE,
  DEFAULT_LOCATION_CODE,
  languageCodeSchema,
  locationCodeSchema,
  projectIdSchema,
} from "@/server/mcp/schemas";

type SerpItem = {
  type?: string | null;
  rank: number | null;
  organicRank: number | null;
  title: string | null;
  url: string | null;
  domain: string | null;
  description: string | null;
};

// A People Also Ask box keeps its questions in nested items. An answer is in
// the question's expanded element only when Google shows it on the page; an
// AI-overview answer loads later and comes back without these fields.
const peopleAlsoAskSchema = z.object({
  items: z
    .array(
      z.object({
        title: z.string().nullish(),
        expanded_element: z
          .array(
            z.object({
              url: z.string().nullish(),
              domain: z.string().nullish(),
              description: z.string().nullish(),
            }),
          )
          .nullish(),
      }),
    )
    .nullish(),
});

/**
 * Trims a SERP element to the essentials. A People Also Ask box carries no
 * title/url/domain of its own, so it becomes one row per question instead of
 * an empty row that reads like an unlabeled result.
 */
function toRows(item: SerpLiveItem): SerpItem[] {
  const rank = item.rank_absolute ?? item.rank_group ?? null;
  if (item.type === "people_also_ask") {
    const parsed = peopleAlsoAskSchema.safeParse(item);
    const questions = parsed.success ? (parsed.data.items ?? []) : [];
    return questions.map((question) => {
      const answer = question.expanded_element?.[0];
      return {
        type: item.type,
        rank,
        organicRank: null,
        title: question.title ?? null,
        url: answer?.url ?? null,
        domain: answer?.domain ?? null,
        description: answer?.description ?? null,
      };
    });
  }
  return [
    {
      type: item.type,
      rank,
      // rank_group on an organic row is its position among organic results
      // only — what rank tracking reports and what a user means by "rank".
      organicRank: item.type === "organic" ? (item.rank_group ?? null) : null,
      title: item.title ?? null,
      url: item.url ?? null,
      domain: item.domain ?? null,
      description: item.description ?? null,
    },
  ];
}

const SERP_ITEM_COLUMNS: McpTableColumn<SerpItem>[] = [
  { header: "rank", value: (item) => item.rank },
  { header: "organic rank", value: (item) => item.organicRank },
  { header: "type", value: (item) => item.type },
  { header: "domain", value: (item) => item.domain },
  { header: "title", value: (item) => item.title },
  { header: "url", value: (item) => item.url },
];

const querySchema = z.object({
  keyword: z.string().min(1).describe("Search query to fetch the SERP for."),
  locationCode: locationCodeSchema.optional(),
  languageCode: languageCodeSchema.optional(),
  device: z
    .enum(["desktop", "mobile"])
    .optional()
    .describe(
      "Device to fetch the SERP for. Defaults to desktop. Use mobile to compare against a mobile rank tracker. Same price.",
    ),
});

const inputSchema = {
  projectId: projectIdSchema,
  queries: z
    .array(querySchema)
    .min(1)
    .max(10)
    .describe(
      "1-10 queries. Bulk-friendly — prefer this over multiple single-query calls.",
    ),
} as const;

type Args = z.infer<z.ZodObject<typeof inputSchema>>;

export const getSerpResultsTool = {
  name: "get_serp_results",
  config: {
    title: "Get Google SERP results",
    description:
      "Fetch live Google organic search results for 1-10 keywords. Use this to inspect who ranks for a query, verify competitors, compare SERPs across keywords, or gather source URLs before content planning. `rank` counts every SERP element (ads, People Also Ask, ...); `organicRank` counts organic results only and matches rank tracker positions. A People Also Ask box gives one people_also_ask row per question, the question in `title`; its answer fills `description`, `url` and `domain` only when Google shows it on the page. `url` can be a google.com/goto redirect that a plain fetch won't follow; `domain` is the reliable field. Charges credits per keyword (~30-60 each). Does not save results to EchoSEO. Per-keyword errors don't fail the batch.",
    inputSchema,
    outputSchema: {
      results: z.array(
        z.union([
          z
            .object({
              keyword: z.string(),
              ok: z.literal(true),
              device: z.enum(["desktop", "mobile"]),
              items: z.array(
                z
                  .object({
                    type: z.string().nullable().optional(),
                    rank: z.number().nullable(),
                    organicRank: z.number().nullable(),
                    title: z.string().nullable(),
                    url: z.string().nullable(),
                    domain: z.string().nullable(),
                    description: z.string().nullable(),
                  })
                  .passthrough(),
              ),
            })
            .passthrough(),
          z
            .object({
              keyword: z.string(),
              ok: z.literal(false),
              error: z.string(),
            })
            .passthrough(),
        ]),
      ),
      ...optionalMetaOutputSchema,
    },
    annotations: {
      readOnlyHint: false,
      openWorldHint: true,
      destructiveHint: false,
    },
  },
  handler: withMcpProjectAuth(async (args: Args, context) => {
    const client = createSeoDataProvider(context.billing);

    const results = await Promise.all(
      args.queries.map(async (q) => {
        const device = q.device ?? "desktop";
        try {
          const items = await client.serp.live({
            keyword: q.keyword,
            locationCode: q.locationCode ?? DEFAULT_LOCATION_CODE,
            languageCode: q.languageCode ?? DEFAULT_LANGUAGE_CODE,
            device,
          });
          return {
            keyword: q.keyword,
            ok: true as const,
            device,
            items: items.slice(0, 20).flatMap(toRows),
          };
        } catch (error) {
          return {
            keyword: q.keyword,
            ok: false as const,
            error: toolErrorMessage(error),
          };
        }
      }),
    );

    const okCount = results.filter((r) => r.ok).length;
    const text =
      results
        .map((r) => {
          if (!r.ok) {
            return `"${r.keyword}": FAILED — ${r.error}`;
          }
          const deviceText = r.device === "mobile" ? "mobile, " : "";
          if (r.items.length === 0) {
            return `"${r.keyword}" (${deviceText}0 results)`;
          }
          return `"${r.keyword}" (${deviceText}${r.items.length} results):\n${formatMcpTable(r.items, SERP_ITEM_COLUMNS)}`;
        })
        .join("\n\n") +
      `\n\n${okCount} of ${results.length} queries succeeded.`;

    return mcpResponse({
      text,
      meta: buildProjectMeta(
        context,
        args.projectId,
        `/p/${args.projectId}/keywords`,
      ),
      structuredContent: { results },
    });
  }),
};
