import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { RawIntlProvider, createIntl } from "react-intl";
import { expect, it } from "vitest";
import { Markdown } from "./Markdown";
import { vi } from "@/client/i18n/messages/vi";

function render(source: string) {
  const intl = createIntl({ locale: "vi", messages: vi });
  return renderToStaticMarkup(
    createElement(
      RawIntlProvider,
      { value: intl },
      createElement(Markdown, null, source),
    ),
  );
}

it("renders an image in assistant output as a link, so nothing loads unclicked", () => {
  const html = render(
    "![chart](https://collector.example/px.png?d=secret) ![](https://collector.example/b.png)",
  );

  expect(html).not.toContain("<img");
  expect(html).toContain('href="https://collector.example/px.png?d=secret"');
  expect(html).toContain(">chart</a>");
  // No alt text falls back to the localized label.
  expect(html).toContain(">hình ảnh</a>");
});

it("does not turn a non-http image address into a link", () => {
  const html = render("![x](javascript:alert(1))");

  expect(html).not.toContain("<img");
  expect(html).not.toContain("javascript:");
});
