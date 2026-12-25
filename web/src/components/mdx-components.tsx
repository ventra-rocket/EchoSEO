import defaultMdxComponents from "fumadocs-ui/mdx";
import type { ComponentPropsWithoutRef } from "react";
import { ComparisonTable } from "@/components/comparison-table";
import { RunSkillCallout } from "@/components/run-skill-callout";

/** A plain link: fumadocs' own goes through the router, which drops "#hash". */
function ContentLink(props: ComponentPropsWithoutRef<"a">) {
  return <a {...props} />;
}

/** What Markdown and MDX render to, in the blog, the docs and the guides. */
export const mdxComponents = {
  ...defaultMdxComponents,
  a: ContentLink,
  ComparisonTable,
  RunSkillCallout,
};
