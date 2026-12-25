import { createFileRoute } from "@tanstack/react-router";
import { LegalPage, legalSeo } from "@/components/legal-page";

export const Route = createFileRoute("/_marketing/terms-and-conditions")({
  head: () => legalSeo("terms", "en"),
  component: () => <LegalPage kind="terms" locale="en" />,
});
