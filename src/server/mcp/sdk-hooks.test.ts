import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { openJsonSchema } from "./sdk-hooks";
import { createOpenSeoMcpServer } from "./transport";

vi.mock("cloudflare:workers", () => ({
  env: {},
  waitUntil: (promise: Promise<unknown>) => void promise,
  DurableObject: class {
    readonly ctx = null;
  },
  WorkflowEntrypoint: class {
    readonly ctx = null;
  },
}));

vi.mock("cloudflare:workflows", () => ({
  NonRetryableError: class extends Error {},
}));

// Only the server factory is under test; the HTTP handler (and the agents
// package's own cloudflare: imports) stay out of it.
vi.mock("agents/mcp", () => ({ createMcpHandler: vi.fn() }));

// Every closed-object keyword left in a schema, walking schema keywords only
// (examples, defaults and property names can contain the same words).
function closedObjectPaths(schema: unknown, path: string): string[] {
  if (typeof schema !== "object" || schema === null) return [];
  const failures: string[] = [];
  const entries: [string, unknown][] = Object.entries(schema);
  for (const [key, value] of entries) {
    if (
      (key === "additionalProperties" || key === "unevaluatedProperties") &&
      value === false
    ) {
      failures.push(`${path}.${key}`);
    }
    if (
      ["properties", "patternProperties", "$defs", "definitions"].includes(
        key,
      ) &&
      typeof value === "object" &&
      value !== null
    ) {
      const named: [string, unknown][] = Object.entries(value);
      for (const [name, child] of named) {
        failures.push(...closedObjectPaths(child, `${path}.${key}.${name}`));
      }
    } else if (
      ["items", "prefixItems", "anyOf", "oneOf", "allOf", "not"].includes(key)
    ) {
      const children: unknown[] = Array.isArray(value) ? value : [value];
      children.forEach((child, index) => {
        failures.push(...closedObjectPaths(child, `${path}.${key}[${index}]`));
      });
    }
  }
  return failures;
}

async function connect() {
  const server = createOpenSeoMcpServer();
  const client = new Client({ name: "sdk-hooks-contract", version: "1" });
  const [clientTransport, serverTransport] =
    InMemoryTransport.createLinkedPair();
  await Promise.all([
    server.connect(serverTransport),
    client.connect(clientTransport),
  ]);
  return { client, server };
}

const opened: { close: () => Promise<void> }[] = [];
afterEach(async () => {
  await Promise.all(opened.splice(0).map((item) => item.close()));
});

describe("published tools/list", () => {
  it("lets every output object accept fields added after a client cached it", async () => {
    const { client, server } = await connect();
    opened.push(client, server);

    const { tools } = await client.listTools();

    expect(tools.length).toBeGreaterThan(0);
    const failures = tools.flatMap((tool) =>
      closedObjectPaths(tool.outputSchema, tool.name),
    );
    expect(failures).toEqual([]);
  });

  it("does not advertise tools/list_changed, which a stateless server never sends", async () => {
    const { client, server } = await connect();
    opened.push(client, server);

    expect(client.getServerCapabilities()?.tools?.listChanged).toBe(false);
  });
});

describe("tool input the SDK rejects", () => {
  it("logs the rejected fields by path, never the values sent", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { client, server } = await connect();
    opened.push(client, server);

    const result = await client.callTool({
      name: "research_keywords",
      arguments: {
        projectId: "project_1",
        keywords: [{ secret: "secret-value-a" }, { secret: "secret-value-b" }],
        unexpected: "secret-value-c",
      },
    });

    expect(result.isError).toBe(true);
    const rejection = warn.mock.calls.find(
      ([event]) => event === "mcp.tool-input-rejected",
    );
    const logged = z
      .object({ tool: z.string(), fields: z.array(z.string()) })
      .parse(rejection?.[1]);
    expect(logged.tool).toBe("research_keywords");
    expect(logged.fields.length).toBeGreaterThan(0);
    expect(JSON.stringify(warn.mock.calls)).not.toContain("secret-value");
  });
});

describe("openJsonSchema", () => {
  it("opens closed objects inside arrays, unions and definitions", () => {
    const schema = {
      type: "object",
      additionalProperties: false,
      properties: {
        rows: {
          type: "array",
          items: {
            anyOf: [
              { type: "object", additionalProperties: false },
              { type: "null" },
            ],
          },
        },
      },
      $defs: { row: { type: "object", unevaluatedProperties: false } },
      required: ["rows"],
    };

    expect(closedObjectPaths(openJsonSchema(schema), "tool")).toEqual([]);
    expect(openJsonSchema(schema)).toMatchObject({ required: ["rows"] });
  });

  it("leaves data that merely looks like a schema keyword alone", () => {
    const schema = {
      properties: {
        additionalProperties: { type: "boolean", const: false },
      },
      examples: [{ additionalProperties: false }],
      default: { unevaluatedProperties: false },
    };

    expect(openJsonSchema(schema)).toEqual(schema);
  });
});
