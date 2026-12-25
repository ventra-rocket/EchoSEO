import { useLocation } from "@tanstack/react-router";
import type { PageTree } from "fumadocs-core/server";
import type { ReactNode } from "react";
import { SiteShell } from "@/components/site-shell";
import { Plus } from "@/landing/icons";

/** The docs under the site's own header, with the page tree beside them. */
export function DocsShell({
  tree,
  children,
}: {
  tree: PageTree.Root;
  children: ReactNode;
}) {
  const { pathname } = useLocation();
  const menu = <DocsMenu nodes={tree.children} pathname={pathname} />;
  return (
    <SiteShell>
      <div className="land-wrap grid gap-x-16 lg:grid-cols-[14rem_minmax(0,1fr)]">
        <details
          key={pathname}
          className="land-details group -mx-5 border-b border-line px-5 sm:-mx-8 sm:px-8 lg:hidden"
        >
          <summary className="land-focus flex min-h-14 cursor-pointer list-none items-center justify-between rounded-lg font-medium [&::-webkit-details-marker]:hidden">
            Docs menu
            <Plus className="size-5 text-ink-2 transition-transform duration-200 group-open:rotate-45" />
          </summary>
          <nav aria-label="Docs" className="pb-5">
            {menu}
          </nav>
        </details>
        <aside className="hidden lg:block">
          <nav
            aria-label="Docs"
            className="sticky top-16 max-h-[calc(100dvh-4rem)] overflow-y-auto py-16"
          >
            {menu}
          </nav>
        </aside>
        <div className="min-w-0 pt-10 pb-24 lg:pt-16">{children}</div>
      </div>
    </SiteShell>
  );
}

function DocsMenu({
  nodes,
  pathname,
}: {
  nodes: PageTree.Node[];
  pathname: string;
}) {
  return (
    <ul>
      {nodes.map((node, index) => {
        if (node.type === "separator") return null;
        if (node.type === "folder") {
          return (
            <li key={index} className="mt-5">
              <p className="px-3 pb-1 font-semibold">{node.name}</p>
              <DocsMenu nodes={node.children} pathname={pathname} />
            </li>
          );
        }
        const current = pathname.replace(/\/$/, "") === node.url;
        return (
          <li key={node.url}>
            <a
              href={node.url}
              aria-current={current ? "page" : undefined}
              className={`land-focus flex min-h-11 items-center rounded-lg px-3 leading-snug transition-colors ${current ? "bg-brand/10 font-medium text-brand" : "text-ink-2 hover:bg-sunken hover:text-ink"}`}
            >
              {node.name}
            </a>
          </li>
        );
      })}
    </ul>
  );
}
