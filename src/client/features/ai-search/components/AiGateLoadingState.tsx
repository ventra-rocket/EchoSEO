import { useIntl } from "react-intl";
import { Section } from "@/client/components/Page";
import { SkeletonText } from "@/client/ui/skeleton";

/** While it is not known yet whether the page can be used. */
export function AiGateLoadingState() {
  const label = useIntl().formatMessage({ id: "ui.loading" });
  return (
    <Section>
      <SkeletonText lines={5} label={label} className="max-w-2xl py-2" />
    </Section>
  );
}
