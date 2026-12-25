import { createFileRoute } from "@tanstack/react-router";
import { DocsBody } from "fumadocs-ui/page";
import { mdxComponents } from "@/components/mdx-components";
import { ClosingCta, PageHero } from "@/components/page-parts";
import { buildPageSeo } from "@/lib/seo";
import OpenSourceSeoContent, {
  frontmatter,
} from "../../../content/marketing/open-source-seo.md";

export const Route = createFileRoute("/_marketing/open-source-seo")({
  head: () =>
    buildPageSeo({
      title: frontmatter.title,
      description: frontmatter.description,
      path: "/open-source-seo",
      titleSuffix: "EchoSEO",
      ogType: "article",
    }),
  component: OpenSourceSeoPage,
});

function OpenSourceSeoPage() {
  return (
    <article>
      <PageHero title={frontmatter.title} lead={frontmatter.description} />
      <div className="mx-auto max-w-[56rem] px-5 py-16 sm:px-8 sm:py-24">
        <DocsBody className="site-prose min-w-0">
          <OpenSourceSeoContent components={mdxComponents} />
        </DocsBody>
      </div>
      <ClosingCta
        links={[
          { label: "What the optional services cost", href: "/pricing" },
          { label: "All features", href: "/features" },
          {
            label: "Open-source SEO tools compared",
            href: "/blogs/best-open-source-seo-tools",
          },
        ]}
      />
    </article>
  );
}
