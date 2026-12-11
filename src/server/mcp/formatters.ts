import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";

// Caps the combined human/model-readable text of one tool result — not the
// structured data, the serialized response, or model tokens. Clients cap tool
// results too (Claude Code rejects an MCP result past its token limit), and a
// rejected result reads to the agent as "no data" even though every row was
// there, so oversized text is cut here with an explicit notice instead.
export const MCP_TEXT_CHAR_BUDGET = 40_000;

type McpResponseMeta = {
  url?: string;
  organizationId?: string;
  projectId?: string;
  runId?: string;
  creditsCharged?: number;
  creditsRemaining?: number;
};

function fitTextBudget(text: string, hasStructuredContent: boolean) {
  if (text.length <= MCP_TEXT_CHAR_BUDGET) return text;
  const notice =
    `\n\n[Text truncated at ${MCP_TEXT_CHAR_BUDGET.toLocaleString("en-US")} characters; this is partial text output. ` +
    (hasStructuredContent
      ? "The structuredContent payload is unchanged. "
      : "") +
    "Use pagination or a narrower request where supported; another call may charge credits.]";
  return text.slice(0, MCP_TEXT_CHAR_BUDGET - notice.length) + notice;
}

export function mcpResponse(opts: {
  text: string;
  meta?: McpResponseMeta;
  structuredContent?: Record<string, unknown>;
}): CallToolResult {
  const result: CallToolResult = {
    content: [
      {
        type: "text",
        text: fitTextBudget(opts.text, !!opts.structuredContent),
      },
    ],
  };
  let meta: Record<string, unknown> | undefined;
  if (opts.meta) {
    meta = {};
    for (const [key, value] of Object.entries(opts.meta)) {
      if (value !== undefined) meta[key] = value;
    }
  }
  const hasMeta = meta != null && Object.keys(meta).length > 0;
  if (opts.structuredContent) {
    result.structuredContent = hasMeta
      ? { ...opts.structuredContent, meta }
      : opts.structuredContent;
  } else if (hasMeta) {
    result.structuredContent = { meta };
  }
  if (hasMeta) {
    result._meta = meta;
  }
  return result;
}
