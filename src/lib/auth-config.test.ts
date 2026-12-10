import { betterAuth } from "better-auth";
import { memoryAdapter } from "better-auth/adapters/memory";
import { expect, it, vi } from "vitest";
import { createBaseAuthConfig } from "./auth-config";

vi.mock("cloudflare:workers", () => ({ env: {}, DurableObject: vi.fn() }));
vi.mock("@/db", () => ({ db: {} }));

const auth = betterAuth({
  ...createBaseAuthConfig(),
  baseURL: "http://localhost",
  secret: "x".repeat(32),
  database: memoryAdapter({}),
});

const get = (path: string) =>
  auth.handler(new Request(`http://localhost/api/auth${path}`));

it("hides the routes that list invitations and the ids that accept them", async () => {
  for (const path of [
    "/organization/get-full-organization",
    "/organization/list-invitations",
    "/organization/list-user-invitations",
  ]) {
    expect((await get(path)).status, path).toBe(404);
  }
  // A route that stays on refuses an unauthenticated caller instead.
  expect((await get("/organization/list-members")).status).not.toBe(404);
});
it("does not expose Better Auth generic OAuth routes for Search Console grants", async () => {
  for (const path of [
    "/sign-in/oauth2",
    "/oauth2/link",
    "/oauth2/callback/google-search-console",
  ]) {
    expect((await get(path)).status, path).toBe(404);
  }
});
