import { useIntl } from "react-intl";
import { Section } from "@/client/components/Page";
import { Skeleton, SkeletonList } from "@/client/ui/skeleton";

export function AiSearchLoadingState() {
  const label = useIntl().formatMessage({ id: "ui.loading" });
  return (
    <div className="space-y-6" aria-busy>
      <div className="grid gap-6 lg:grid-cols-2">
        <Section>
          <div className="space-y-3">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-8 w-32" />
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-full" />
          </div>
        </Section>
        <Section>
          <Skeleton className="h-32 w-full rounded-lg" />
        </Section>
      </div>
      <Section>
        <SkeletonList rows={5} label={label} />
      </Section>
    </div>
  );
}
