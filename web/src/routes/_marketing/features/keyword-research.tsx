import { createFileRoute } from "@tanstack/react-router";
import { FeaturePageTemplate } from "@/components/feature-page";
import { featurePages } from "@/lib/feature-pages";
import { buildPageSeo } from "@/lib/seo";

const page = featurePages.keywordResearch;

export const Route = createFileRoute("/_marketing/features/keyword-research")({
  head: () =>
    buildPageSeo({
      title: "Keyword Research Tool",
      description: page.description,
      path: "/features/keyword-research",
      titleSuffix: "EchoSEO",
    }),
  component: () => <FeaturePageTemplate page={page} />,
});
