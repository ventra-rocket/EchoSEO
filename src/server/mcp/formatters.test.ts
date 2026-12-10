import { describe, expect, it } from "vitest";
import { MCP_TEXT_CHAR_BUDGET, mcpResponse } from "./formatters";

describe("mcpResponse", () => {
  it("returns content as a text block", () => {
    const result = mcpResponse({ text: "hi" });
    expect(result.content).toEqual([{ type: "text", text: "hi" }]);
  });

  it("includes _meta only when meta is provided", () => {
    const bare = mcpResponse({ text: "hi" });
    expect(bare._meta).toBeUndefined();

    const withMeta = mcpResponse({
      text: "hi",
      meta: { url: "https://app.openseo.so/p/1", projectId: "1" },
    });
    expect(withMeta._meta).toEqual({
      url: "https://app.openseo.so/p/1",
      projectId: "1",
    });
  });

  it("drops undefined meta keys", () => {
    const result = mcpResponse({
      text: "hi",
      meta: {
        url: "https://app.openseo.so",
        organizationId: undefined,
        creditsCharged: 0,
      },
    });
    expect(result._meta).toEqual({
      url: "https://app.openseo.so",
      creditsCharged: 0,
    });
    expect(result._meta).not.toHaveProperty("organizationId");
  });

  it("attaches structuredContent when provided", () => {
    const result = mcpResponse({
      text: "hi",
      structuredContent: { foo: "bar" },
    });
    expect(result.structuredContent).toEqual({ foo: "bar" });
  });

  it("mirrors metadata into structuredContent for clients that hide _meta", () => {
    const result = mcpResponse({
      text: "hi",
      meta: {
        url: "https://app.openseo.so/p/1",
        projectId: "1",
        creditsRemaining: 100,
      },
      structuredContent: { foo: "bar" },
    });

    expect(result.structuredContent).toEqual({
      foo: "bar",
      meta: {
        url: "https://app.openseo.so/p/1",
        projectId: "1",
        creditsRemaining: 100,
      },
    });
    expect(result._meta).toEqual({
      url: "https://app.openseo.so/p/1",
      projectId: "1",
      creditsRemaining: 100,
    });
  });

  it("uses metadata as structuredContent when no data payload is provided", () => {
    const result = mcpResponse({
      text: "hi",
      meta: { url: "https://app.openseo.so" },
    });

    expect(result.structuredContent).toEqual({
      meta: { url: "https://app.openseo.so" },
    });
  });

  it("caps oversized text with a notice and leaves structuredContent whole", () => {
    const rows = Array.from({ length: 3 }, (_, index) => ({ index }));
    const result = mcpResponse({
      text: "x".repeat(MCP_TEXT_CHAR_BUDGET * 2),
      structuredContent: { rows },
    });
    const [block] = result.content;
    if (block?.type !== "text") throw new Error("expected a text block");
    expect(block.text).toHaveLength(MCP_TEXT_CHAR_BUDGET);
    expect(block.text).toMatch(
      /\[Text truncated at 40,000 characters; .*structuredContent payload is unchanged/,
    );
    expect(result.structuredContent).toEqual({ rows });
  });
});
