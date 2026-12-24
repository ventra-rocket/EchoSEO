import { createFileRoute } from "@tanstack/react-router";
import { ContentIndex } from "@/components/content-index";
import { DocsShell } from "@/components/docs-shell";
import { getDocsPageTree, getDocsPosts } from "@/lib/content.functions";
import { buildPageSeo } from "@/lib/seo";

const docsDescription =
  "Connect EchoSEO to your AI agent over MCP, then give the agent skills for keyword research, audits and competitor work.";

export const Route = createFileRoute("/docs/")({
  head: () =>
    buildPageSeo({
      title: "EchoSEO Docs",
      description: docsDescription,
      path: "/docs",
    }),
  component: DocsIndex,
  loader: async () => ({
    pages: await getDocsPosts(),
    pageTree: await getDocsPageTree(),
  }),
});

function DocsIndex() {
  const { pages, pageTree } = Route.useLoaderData();

  return (
    <DocsShell tree={pageTree}>
      <ContentIndex
        title="EchoSEO docs"
        description={docsDescription}
        items={pages}
      />
    </DocsShell>
  );
}
