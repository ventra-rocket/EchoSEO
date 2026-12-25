import { createFileRoute } from "@tanstack/react-router";
import { LegalPage, legalSeo } from "@/components/legal-page";

export const Route = createFileRoute("/_marketing/vi_/quyen-rieng-tu")({
  head: () => legalSeo("privacy", "vi"),
  component: () => <LegalPage kind="privacy" locale="vi" />,
});
