import { Sparkles } from "lucide-react";
import { useIntl } from "react-intl";
import { Badge } from "@/client/ui/badge";

const FEATURE_SHORT_LABEL_IDS: Record<string, string> = {
  featured_snippet: "rank.table.serp.featuredSnippet.short",
  people_also_ask: "rank.table.serp.peopleAlsoAsk.short",
  ai_overview: "rank.table.serp.aiOverview.short",
  local_pack: "rank.table.serp.localPack.short",
  knowledge_panel: "rank.table.serp.knowledgePanel.short",
  video: "rank.table.serp.video.short",
  images: "rank.table.serp.images.short",
  shopping: "rank.table.serp.shopping.short",
  top_stories: "rank.table.serp.topStories.short",
};

const FEATURE_TOOLTIP_IDS: Record<string, string> = {
  featured_snippet: "rank.table.serp.featuredSnippet.tooltip",
  people_also_ask: "rank.table.serp.peopleAlsoAsk.tooltip",
  ai_overview: "rank.table.serp.aiOverview.tooltip",
  local_pack: "rank.table.serp.localPack.tooltip",
  knowledge_panel: "rank.table.serp.knowledgePanel.tooltip",
  video: "rank.table.serp.video.tooltip",
  images: "rank.table.serp.images.tooltip",
  shopping: "rank.table.serp.shopping.tooltip",
  top_stories: "rank.table.serp.topStories.tooltip",
};

export function SerpFeatureTags({ features }: { features: string[] }) {
  const intl = useIntl();
  const notable = features.filter((f) => f in FEATURE_SHORT_LABEL_IDS);
  if (notable.length === 0) return null;
  return (
    <div className="flex gap-1">
      {notable.map((f) => (
        <Badge
          key={f}
          size="sm"
          className="cursor-help"
          title={intl.formatMessage({ id: FEATURE_TOOLTIP_IDS[f] })}
        >
          {f === "ai_overview" && <Sparkles aria-hidden />}
          {intl.formatMessage({ id: FEATURE_SHORT_LABEL_IDS[f] })}
        </Badge>
      ))}
    </div>
  );
}
