import { createFileRoute } from "@tanstack/react-router";
import { landingCopy } from "@/landing/copy";
import { LandingPage } from "@/landing/landing-page";
import { buildPageSeo } from "@/lib/seo";

const LOCALE_ALTERNATES = [
  { hreflang: "en", path: "/" },
  { hreflang: "vi", path: "/vi" },
  { hreflang: "x-default", path: "/" },
];

export const Route = createFileRoute("/_marketing/")({
  head: () => {
    const c = landingCopy.en;
    return buildPageSeo({
      title: c.meta.title,
      description: c.meta.description,
      path: "/",
      imageAlt: "EchoSEO, the open-source SEO tool",
      ogLocale: "en_US",
      alternates: LOCALE_ALTERNATES,
    });
  },
  component: () => <LandingPage locale="en" />,
});
