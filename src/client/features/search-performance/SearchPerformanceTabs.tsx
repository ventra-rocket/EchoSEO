import { useIntl } from "react-intl";
import type { StrikingReport } from "@/client/features/search-performance/SearchPerformanceColumns";
import type { MessageId } from "@/client/i18n/messages";
import { Tabs, TabsList, TabsTrigger } from "@/client/ui/tabs";

const TAB_IDS = {
  striking: "searchPerf.tab.striking",
  drops: "searchPerf.tab.drops",
  queries: "searchPerf.tab.queries",
  pages: "searchPerf.tab.pages",
} as const satisfies Record<string, MessageId>;

export type Tab = keyof typeof TAB_IDS;

export function SearchPerformanceTabs({
  tab,
  hasQueries,
  striking,
  onSelect,
}: {
  tab: Tab;
  hasQueries: boolean;
  striking: StrikingReport | null;
  onSelect: (tab: Tab) => void;
}) {
  const intl = useIntl();
  const tabs: Tab[] = hasQueries
    ? ["striking", "drops", "queries", "pages"]
    : ["drops", "pages"];
  return (
    <Tabs
      variant="pill"
      value={tab}
      onValueChange={(next) => {
        const chosen = tabs.find((item) => item === next);
        if (chosen) onSelect(chosen);
      }}
      className="min-w-0"
    >
      <TabsList aria-label={intl.formatMessage({ id: "searchPerf.title" })}>
        {tabs.map((item) => (
          <TabsTrigger
            key={item}
            value={item}
            badge={
              item === "striking" && striking
                ? `${striking.rows.length}${striking.hasMore ? "+" : ""}`
                : undefined
            }
          >
            {intl.formatMessage({ id: TAB_IDS[item] })}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
}
