import { expect, it, vi } from "vitest";
import { throttleAuthRequest } from "./auth-rate-limit";

vi.mock("@/server/services/seo-check/rate-limit-do", () => ({
  checkIpRateLimit: vi.fn(),
}));

const post = (path: string, body: unknown) =>
  new Request(`https://app.echoseo.ventrarocket.vn${path}`, {
    method: "POST",
    headers: { "cf-connecting-ip": "203.0.113.1" },
    body: JSON.stringify(body),
  });

/** A limiter that refuses the keys it is given and allows the rest. */
const refusing = (...refused: string[]) =>
  vi.fn((key: string) => Promise.resolve(!refused.includes(key)));

it.each([
  "/api/auth/sign-in/email",
  "/api/auth/request-password-reset",
  "/api/auth/send-verification-email",
])(
  "refuses %s for an address over its limit, whatever IP asks",
  async (path) => {
    const limiter = refusing("auth-email:victim@example.com");
    const request = post(path, { email: " Victim@Example.com" });

    const response = await throttleAuthRequest(request, limiter);

    expect(response?.status).toBe(429);
    expect(response?.headers.get("Retry-After")).toBe("60");
    // Better Auth must still be able to read the body afterwards.
    expect(await request.json()).toEqual({ email: " Victim@Example.com" });
  },
);

it("refuses an IP over its limit", async () => {
  const response = await throttleAuthRequest(
    post("/api/auth/sign-in/email", { email: "a@example.com" }),
    refusing("auth-ip:203.0.113.1"),
  );

  expect(response?.status).toBe(429);
});

it("counts a token-only reset against the IP alone", async () => {
  const limiter = refusing();

  const response = await throttleAuthRequest(
    post("/api/auth/reset-password", { token: "t", newPassword: "x" }),
    limiter,
  );

  expect(response).toBeNull();
  expect(limiter.mock.calls).toEqual([["auth-ip:203.0.113.1"]]);
});

it("leaves other auth routes and methods uncounted", async () => {
  const limiter = refusing("auth-ip:203.0.113.1");

  expect(
    await throttleAuthRequest(post("/api/auth/get-session", {}), limiter),
  ).toBeNull();
  expect(
    await throttleAuthRequest(
      new Request("https://app.echoseo.ventrarocket.vn/api/auth/sign-in/email"),
      limiter,
    ),
  ).toBeNull();
  expect(limiter).not.toHaveBeenCalled();
});
