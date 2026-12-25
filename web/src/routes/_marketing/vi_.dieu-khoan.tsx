import { createFileRoute } from "@tanstack/react-router";
import { LegalPage, legalSeo } from "@/components/legal-page";

export const Route = createFileRoute("/_marketing/vi_/dieu-khoan")({
  head: () => legalSeo("terms", "vi"),
  component: () => <LegalPage kind="terms" locale="vi" />,
});
