import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteShell } from "@/components/site-shell";
import { getBlogPosts } from "@/lib/content.functions";
import { formatPostDate } from "@/lib/post-date";
import { buildPageSeo } from "@/lib/seo";

const blogIndexDescription =
  "Guides to SEO for founders and small teams, and to the open-source tools that help.";

export const Route = createFileRoute("/blogs/")({
  head: () =>
    buildPageSeo({
      title: "EchoSEO Blog",
      description: blogIndexDescription,
      path: "/blogs",
    }),
  component: BlogIndex,
  loader: async () => await getBlogPosts(),
});

function BlogIndex() {
  const posts = Route.useLoaderData();

  return (
    <SiteShell>
      <div className="land-wrap pt-12 pb-24 sm:pt-20 sm:pb-32">
        <h1 className="land-title">Blog</h1>
        <p className="land-lead text-ink-2">{blogIndexDescription}</p>
        <ul className="mt-12 sm:mt-16">
          {posts.map((post) => (
            <li
              key={post.url}
              className="border-t border-line-strong last:border-b"
            >
              <Link
                to="/blogs/$"
                params={{ _splat: post.slugs.join("/") }}
                className="land-focus group grid gap-x-16 gap-y-3 rounded-lg py-9 md:grid-cols-[7fr_5fr]"
              >
                <h2 className="font-display text-[clamp(1.6rem,1.3rem+1.4vw,2.4rem)] leading-[1.15] font-semibold tracking-[-0.02em] text-balance transition-colors group-hover:text-brand">
                  {post.title}
                </h2>
                <div>
                  <p className="text-[17px] leading-relaxed text-ink-2">
                    {post.description}
                  </p>
                  <time
                    dateTime={post.date}
                    className="mt-3 block text-[15px] text-ink-2"
                  >
                    {formatPostDate(post.date)}
                  </time>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </SiteShell>
  );
}
