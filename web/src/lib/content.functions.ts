import { notFound } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import type { PageTree } from "fumadocs-core/server";
import { blogSource, docsSource } from "@/lib/source";

export const getBlogPost = createServerFn({ method: "GET" })
  .inputValidator((slugs: string[]) => slugs)
  .handler(async ({ data: slugs }) => {
    const page = blogSource.getPage(slugs);
    if (!page) throw notFound();

    return {
      path: page.path,
      title: page.data.title,
      description: page.data.description,
      author: page.data.author,
      date: page.data.date,
      url: page.url,
    };
  });

export const getBlogPosts = createServerFn({ method: "GET" }).handler(
  async () => {
    const pages = blogSource.getPages();
    return pages
      .map((page: (typeof pages)[number]) => ({
        title: page.data.title,
        description: page.data.description,
        date: page.data.date,
        url: page.url,
        slugs: page.slugs,
      }))
      .sort((a, b) => b.date.localeCompare(a.date));
  },
);

function getContentPost(slugs: string[]) {
  const page = docsSource.getPage(slugs);
  if (!page) throw notFound();

  return {
    path: page.path,
    title: page.data.title,
    description: page.data.description,
    url: page.url,
  };
}

/** Every page URL in the order of the docs menu. */
function menuUrls(nodes: PageTree.Node[]): string[] {
  return nodes.flatMap((node) => {
    if (node.type === "page") return [node.url];
    return node.type === "folder" ? menuUrls(node.children) : [];
  });
}

function getContentPosts() {
  const order = menuUrls(docsSource.getPageTree().children);
  const pages = docsSource.getPages();

  return pages
    .map((page: (typeof pages)[number]) => ({
      title: page.data.title,
      description: page.data.description,
      url: page.url,
      slugs: page.slugs,
    }))
    .sort((a, b) => order.indexOf(a.url) - order.indexOf(b.url));
}

export const getDocsPost = createServerFn({ method: "GET" })
  .inputValidator((slugs: string[]) => slugs)
  .handler(async ({ data: slugs }) => getContentPost(slugs));

export const getDocsPosts = createServerFn({ method: "GET" }).handler(
  async () => getContentPosts(),
);

export const getDocsPageTree = createServerFn({ method: "GET" }).handler(
  async () => docsSource.getPageTree() as any,
);
