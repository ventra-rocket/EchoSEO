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
  database: memoryAdapter({
    user: [],
    session: [],
    account: [],
    verification: [],
    organization: [],
    member: [],
    invitation: [],
  }),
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

it("keeps the founder's workspace slug reserved across renames", async () => {
  const signup = await auth.api.signUpEmail({
    body: {
      email: "owner@example.test",
      name: "Owner",
      password: "test-password-123",
    },
    returnHeaders: true,
  });
  const headers = new Headers({
    cookie: signup.headers
      .getSetCookie()
      .map((value) => value.split(";")[0])
      .join("; "),
  });
  const input = {
    name: "First",
    slug: "workspace-stable",
    userId: signup.response.user.id,
  };
  const workspace = await auth.api.createOrganization({ body: input });
  if (!workspace) throw new Error("Missing organization");
  const update = (data: { name?: string; slug?: string }) =>
    auth.api.updateOrganization({
      headers,
      body: { organizationId: workspace.id, data },
    });

  await expect(update({ name: "Renamed" })).resolves.toMatchObject({
    name: "Renamed",
    slug: input.slug,
  });
  await expect(update({ slug: "another" })).rejects.toMatchObject({
    status: "BAD_REQUEST",
  });
  await expect(
    auth.api.createOrganization({ body: input }),
  ).rejects.toMatchObject({ status: "BAD_REQUEST" });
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
