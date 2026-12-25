import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createIntl, RawIntlProvider } from "react-intl";
import { describe, expect, it, vi } from "vitest";

import { ProjectSwitcherPanel } from "./ProjectSwitcherPanel";
import { en } from "@/client/i18n/messages/en";
import { vi as viMessages } from "@/client/i18n/messages/vi";
import type { ProjectSummary } from "./types";

// The router itself is not under test; `Link` only has to render its children so
// the "Manage projects" footer is observable.
vi.mock("@tanstack/react-router", () => ({
  Link: ({ children }: { children: ReactNode }) =>
    createElement("a", { href: "/projects" }, children),
}));

const CATALOGS = { en, vi: viMessages } as const;

function projects(count: number): ProjectSummary[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `p${index}`,
    name: `Project ${index}`,
    domain: `site${index}.test`,
    createdAt: "2024-03-15T00:00:00.000Z",
  }));
}

function renderPanel(
  locale: keyof typeof CATALOGS,
  data: ProjectSummary[],
): { markup: string; errors: string[] } {
  const errors: string[] = [];
  const intl = createIntl({
    locale,
    messages: CATALOGS[locale],
    onError: (error) => errors.push(error.message),
  });

  const markup = renderToStaticMarkup(
    createElement(
      RawIntlProvider,
      { value: intl },
      createElement(ProjectSwitcherPanel, {
        projects: data,
        activeProjectId: "p2",
        ready: false,
        onSelect: () => {},
        onManage: () => {},
      }),
    ),
  );
  return { markup, errors };
}

describe("ProjectSwitcherPanel", () => {
  it("caps the project list height so the footer stays reachable", () => {
    const { markup, errors } = renderPanel("en", projects(30));

    // The list scrolls inside a bounded region instead of growing the panel
    // past the viewport.
    expect(markup).toContain("max-h-[min(60vh,21rem)]");
    expect(markup).toContain("overflow-y-auto");
    // Footer lives outside the scrolled listbox.
    expect(markup).toContain("Manage projects");
    expect(errors).toEqual([]);
  });

  it("shows the search box only once the list is hard to scan", () => {
    expect(renderPanel("en", projects(7)).markup).not.toContain(
      "Find project…",
    );
    expect(renderPanel("en", projects(8)).markup).toContain("Find project…");
  });

  it("starts the keyboard highlight on the current project", () => {
    const { markup } = renderPanel("en", projects(12));

    const active = /aria-activedescendant="([^"]+)"/.exec(markup)?.[1];
    expect(active).toMatch(/-p2$/);
    expect(markup).toContain(
      `id="${active}" role="option" aria-selected="true" data-highlighted="true"`,
    );
  });

  it("renders switcher chrome in Vietnamese without a missing id", () => {
    const { markup, errors } = renderPanel("vi", projects(12));

    expect(markup).toContain("Tìm dự án…");
    expect(markup).toContain("Quản lý dự án");
    expect(markup).not.toContain("Find project");
    expect(markup).not.toContain("Manage projects");
    expect(errors).toEqual([]);
  });

  it("renders no listbox when the workspace has no projects", () => {
    const { markup, errors } = renderPanel("en", []);

    expect(markup).not.toContain('role="listbox"');
    expect(markup).toContain("Manage projects");
    expect(errors).toEqual([]);
  });
});
