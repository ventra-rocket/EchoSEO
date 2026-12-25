import { createFileRoute } from "@tanstack/react-router";
import { LegalPage, legalSeo } from "@/components/legal-page";

export const Route = createFileRoute("/_marketing/privacy")({
  head: () => legalSeo("privacy", "en"),
  component: () => <LegalPage kind="privacy" locale="en" />,
});
