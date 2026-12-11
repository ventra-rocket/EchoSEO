import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import {
  normalizeObjectSchema,
  safeParseAsync,
  type AnySchema,
} from "@modelcontextprotocol/sdk/server/zod-compat.js";
import { ListToolsResultSchema } from "@modelcontextprotocol/sdk/types.js";

// Two behaviours the pinned SDK (1.32) has no public hook for. Both reach into
// one SDK-internal member each; the contract tests in sdk-hooks.test.ts drive
// real tools/list and tools/call requests through them, so an SDK upgrade that
// moves either member fails there instead of silently dropping the behaviour.

type RequestHandler = (request: unknown, extra: unknown) => Promise<unknown>;
type ProtocolInternals = { _requestHandlers?: Map<string, RequestHandler> };
type ToolInputValidator = (
  tool: { inputSchema?: AnySchema },
  args: unknown,
  toolName: string,
) => Promise<unknown>;
type McpServerInternals = { validateToolInput?: ToolInputValidator };

// Keywords whose value maps names to subschemas, and keywords whose value is a
// subschema or a list of them. Anything else (required, enum, examples,
// default, ...) is data and is copied untouched, so a property that happens to
// be named "additionalProperties" or an example containing `false` is left
// alone.
const SCHEMA_MAP_KEYWORDS: Record<string, true> = {
  properties: true,
  patternProperties: true,
  $defs: true,
  definitions: true,
  dependentSchemas: true,
};
// A Set rather than a keyword record: a `then` key would make the record a
// thenable.
const SUBSCHEMA_KEYWORDS = new Set([
  "items",
  "prefixItems",
  "anyOf",
  "oneOf",
  "allOf",
  "contains",
  "additionalProperties",
  "unevaluatedProperties",
  "not",
  "if",
  "then",
  "else",
  "propertyNames",
]);

/**
 * A copy of a JSON Schema with every closed object opened up: drops
 * `additionalProperties: false` / `unevaluatedProperties: false` at any depth.
 *
 * Zod renders a plain `z.object` output as a closed object, and MCP clients
 * cache tools/list and validate structuredContent against it. A field added
 * to a tool's output in a later deploy would then fail validation in every
 * client still holding the old schema, so published output schemas promise
 * only the fields they name. Server-side validation is unaffected: zod's
 * default object mode already accepts (and strips) unknown keys.
 */
export function openJsonSchema(schema: unknown): unknown {
  if (typeof schema !== "object" || schema === null || Array.isArray(schema)) {
    return schema;
  }
  const opened: Record<string, unknown> = {};
  const entries: [string, unknown][] = Object.entries(schema);
  for (const [key, value] of entries) {
    if (
      (key === "additionalProperties" || key === "unevaluatedProperties") &&
      value === false
    ) {
      continue;
    }
    if (
      Object.hasOwn(SCHEMA_MAP_KEYWORDS, key) &&
      typeof value === "object" &&
      value !== null
    ) {
      const children: [string, unknown][] = Object.entries(value);
      opened[key] = Object.fromEntries(
        children.map(([name, child]) => [name, openJsonSchema(child)]),
      );
    } else if (SUBSCHEMA_KEYWORDS.has(key)) {
      opened[key] = Array.isArray(value)
        ? value.map(openJsonSchema)
        : openJsonSchema(value);
    } else {
      opened[key] = value;
    }
  }
  return opened;
}

// Built once per isolate, from the SDK's own tools/list result.
function publishedToolList(result: unknown) {
  const list = ListToolsResultSchema.parse(result);
  return {
    ...list,
    tools: list.tools.map((tool) =>
      tool.outputSchema
        ? { ...tool, outputSchema: openJsonSchema(tool.outputSchema) }
        : tool,
    ),
  };
}

// The tool set is fixed (registerOpenSeoMcpTools takes no per-request input)
// and the server is rebuilt for every request, so the SDK would otherwise
// convert all 46 input/output zod schemas to JSON Schema on every tools/list.
// One conversion per isolate is enough; the transport serializes the shared
// result without mutating it.
let cachedToolList: Promise<unknown> | undefined;

/**
 * Serves tools/list from an isolate-wide cache, with output schemas opened by
 * openJsonSchema. Install after every tool is registered.
 */
export function servePublishedToolList(server: McpServer) {
  // SDK-internal: the method → handler map every Protocol dispatches from.
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- private SDK member; the contract tests prove it still exists
  const protocol = server.server as unknown as ProtocolInternals;
  const handlers = protocol._requestHandlers;
  if (!handlers) {
    throw new Error("MCP SDK request handler map is unavailable");
  }
  const listTools = handlers.get("tools/list");
  // The SDK installs tools/list with the first registerTool; no tools, no list.
  if (!listTools) return;

  handlers.set("tools/list", (request, extra) => {
    cachedToolList ??= listTools(request, extra)
      .then(publishedToolList)
      .catch((error: unknown) => {
        // Never pin a failure for the life of the isolate.
        cachedToolList = undefined;
        throw error;
      });
    return cachedToolList;
  });
}

// Issue paths only, never messages: zod names unknown keys and quotes enum
// values in its messages, which would echo what the caller sent. Array
// indexes collapse to `*`, so a 700-keyword list with bad rows stays one
// entry per field.
async function invalidFieldPaths(
  schema: AnySchema | undefined,
  args: unknown,
): Promise<string[]> {
  if (!schema) return [];
  const parsed = await safeParseAsync(
    normalizeObjectSchema(schema) ?? schema,
    args ?? {},
  );
  if (parsed.success) return [];
  const { error } = parsed;
  const issues =
    typeof error === "object" &&
    error !== null &&
    "issues" in error &&
    Array.isArray(error.issues)
      ? error.issues
      : [];
  const paths = issues.map((issue: { path?: PropertyKey[] }) =>
    (issue.path ?? [])
      .map((segment) => (typeof segment === "number" ? "*" : String(segment)))
      .join("."),
  );
  return [...new Set(paths.map((path) => path || "root"))];
}

/**
 * Logs tools/call requests the SDK rejects on input validation. The SDK
 * validates arguments before the tool handler runs and turns a failure into
 * an isError result, so instrumentMcpToolHandler never sees these calls and
 * they would otherwise leave no trace at all.
 */
export function reportRejectedToolInput(server: McpServer) {
  // SDK-internal: the private method tools/call runs before any tool handler.
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- private SDK method; the contract tests prove it still exists
  const internals = server as unknown as McpServerInternals;
  const validateToolInput = internals.validateToolInput?.bind(server);
  if (!validateToolInput) {
    throw new Error("MCP SDK tool input validation is unavailable");
  }

  internals.validateToolInput = async (tool, args, toolName) => {
    try {
      return await validateToolInput(tool, args, toolName);
    } catch (error) {
      const fields = await invalidFieldPaths(tool.inputSchema, args).catch(
        () => [],
      );
      console.warn("mcp.tool-input-rejected", {
        event: "mcp.tool-input-rejected",
        tool: toolName,
        // Empty when the schema itself accepts the arguments, i.e. the SDK's
        // own element-count bound (maxToolInputElements) refused them.
        fields,
      });
      throw error;
    }
  };
}
