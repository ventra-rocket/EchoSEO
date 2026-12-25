import { createFileRoute } from "@tanstack/react-router";
import { landingCopy } from "@/landing/copy";
import { LandingPage } from "@/landing/landing-page";
import { buildPageSeo } from "@/lib/seo";

const LOCALE_ALTERNATES = [
  { hreflang: "en", path: "/" },
  { hreflang: "vi", path: "/vi" },
  { hreflang: "x-default", path: "/" },
];

export const Route = createFileRoute("/_marketing/vi")({
  head: () => {
    const c = landingCopy.vi;
    return buildPageSeo({
      title: c.meta.title,
      description: c.meta.description,
      path: "/vi",
      imageAlt: "EchoSEO, công cụ SEO mã nguồn mở",
      ogLocale: "vi_VN",
      alternates: LOCALE_ALTERNATES,
    });
  },
  component: () => <LandingPage locale="vi" />,
});
