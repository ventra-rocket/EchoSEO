import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createIntl, RawIntlProvider } from "react-intl";
import { expect, it } from "vitest";
import { en } from "@/client/i18n/messages/en";
import { vi } from "@/client/i18n/messages/vi";
import { parsePositionRange, PositionRangeSelect } from "./PositionRangeSelect";

it("reads a custom band, open when the maximum is empty", () => {
  expect(parsePositionRange("8", "12.5")).toEqual({
    minPosition: 8,
    maxPosition: 12.5,
  });
  expect(parsePositionRange("30", "")).toEqual({
    minPosition: 30,
    maxPosition: null,
  });
  expect(parsePositionRange("", "3")).toEqual({
    minPosition: 1,
    maxPosition: 3,
  });
  expect(parsePositionRange("0", "3")).toBeNull();
  expect(parsePositionRange("9", "3")).toBeNull();
});

it.each([
  ["en", en, "Position 5–20", "or lower down"],
  ["vi", vi, "Vị trí 5–20", "trở xuống"],
] as const)(
  "offers the bands and describes them in %s",
  (locale, messages, preset, openEnded) => {
    const errors: string[] = [];
    const intl = createIntl({
      locale,
      messages,
      onError: (error) => errors.push(error.message),
    });
    const markup = renderToStaticMarkup(
      createElement(
        RawIntlProvider,
        { value: intl },
        createElement(PositionRangeSelect, {
          range: { minPosition: 7, maxPosition: 9 },
          onChange: () => {},
        }),
      ),
    );
    expect(markup).toContain(preset);
    // Not a preset, so the inputs show the applied band.
    expect(markup).toContain('value="7"');

    const explain = (min: string, max: string) =>
      intl.formatMessage(
        { id: "searchPerf.striking.explanation" },
        { min, max },
      );
    expect(explain("20", "none")).toContain(openEnded);
    expect(explain("5", "20")).toMatch(/5 (to|đến) 20/);
    expect(errors).toEqual([]);
  },
);
