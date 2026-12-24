import { createFileRoute } from "@tanstack/react-router";
import { createClientLoader } from "fumadocs-mdx/runtime/vite";
import { DocsBody } from "fumadocs-ui/page";
import { Suspense } from "react";
import { mdxComponents } from "@/components/mdx-components";
import { ClosingCta } from "@/components/page-parts";
import { SiteShell } from "@/components/site-shell";
import { Arrow } from "@/landing/icons";
import { getBlogPost } from "@/lib/content.functions";
import { formatPostDate } from "@/lib/post-date";
import { buildPageSeo } from "@/lib/seo";
import { blog } from "../../../source.generated";

export const Route = createFileRoute("/blogs/$")({
  loader: async ({ params }: { params: { _splat?: string } }) => {
    const slugs = params._splat?.split("/") ?? [];
    const data = await getBlogPost({ data: slugs });
    await clientMdxLoader.preload(data.path);
    return data;
  },
  head: ({ loaderData }: { loaderData?: unknown }) => {
    const data = loaderData as
      | { title?: string; description?: string; url?: string }
      | undefined;
    const title = data?.title ?? "EchoSEO Blog";
    const description = data?.description;
    return buildPageSeo({
      title,
      description,
      path: data?.url ?? "/blogs",
      titleSuffix: "EchoSEO Blog",
      ogType: "article",
    });
  },
  component: BlogPost,
});

const clientMdxLoader = createClientLoader(blog, {
  id: "blog",
  component({ default: MDX }) {
    return <MDX components={mdxComponents} />;
  },
});

function BlogPost() {
  const data = Route.useLoaderData() as {
    path: string;
    title: string;
    description?: string;
    author: string;
    date: string;
  };
  const Content = clientMdxLoader.getComponent(data.path);

  return (
    <SiteShell>
      <article className="mx-auto max-w-[56rem] px-5 pt-8 pb-24 sm:px-8 sm:pt-14 sm:pb-32">
        <a
          href="/blogs"
          className="land-focus mb-3 inline-flex min-h-11 items-center gap-2 rounded-lg text-[15px] text-ink-2 transition-colors hover:text-ink"
        >
          <Arrow className="rotate-180" />
          All posts
        </a>
        <h1 className="font-display text-[clamp(2.2rem,1.5rem+3vw,3.9rem)] leading-[1.08] font-semibold tracking-[-0.025em] text-balance">
          {data.title}
        </h1>
        {data.description ? (
          <p className="land-lead text-ink-2">{data.description}</p>
        ) : null}
        <p className="mt-6 border-b border-line-strong pb-8 text-[15px] text-ink-2">
          {data.author},{" "}
          <time dateTime={data.date}>{formatPostDate(data.date)}</time>
        </p>
        <Suspense>
          <DocsBody className="site-prose mt-10 min-w-0">
            <Content />
          </DocsBody>
        </Suspense>
      </article>
      <ClosingCta
        links={[
          { label: "All features", href: "/features" },
          { label: "Set up MCP", href: "/docs/mcp" },
          { label: "More posts", href: "/blogs" },
        ]}
      />
    </SiteShell>
  );
}
