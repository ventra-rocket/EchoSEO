import { useIntl } from "react-intl";
import { Section } from "@/client/components/Page";
import { EngineName } from "@/client/features/ai-search/components/EngineName";
import { SkeletonText } from "@/client/ui/skeleton";
import type { PromptExplorerModel } from "@/types/schemas/ai-search";

/** The answers' places, each already naming the engine it waits for. */
export function PromptExplorerLoadingState({
  models,
}: {
  models: PromptExplorerModel[];
}) {
  const label = useIntl().formatMessage({
    id: "aiPromptExplorer.form.submitting",
  });
  return (
    <div className="grid items-start gap-6 lg:grid-cols-2" aria-busy>
      {models.map((model) => (
        <Section key={model} flush title={<EngineName engine={model} />}>
          <SkeletonText lines={5} label={label} className="p-5" />
        </Section>
      ))}
    </div>
  );
}
