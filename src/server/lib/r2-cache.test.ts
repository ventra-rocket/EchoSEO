import { beforeEach, expect, it, vi } from "vitest";
import { getCached } from "./r2-cache";

const r2Get = vi.hoisted(() => vi.fn());

vi.mock("cloudflare:workers", () => ({ env: { R2: { get: r2Get } } }));

beforeEach(() => {
  r2Get.mockReset();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

it("reads an R2 outage as a cache miss instead of failing the caller", async () => {
  r2Get.mockRejectedValue(
    new Error("get: We encountered an internal error. (10001)"),
  );

  await expect(getCached("backlinks:key")).resolves.toBeNull();
});

const entry = (body: string, expiresAt: string) => ({
  customMetadata: { expiresAt },
  text: async () => body,
});

it("still serves a live entry and drops an expired or unreadable one", async () => {
  const future = new Date(Date.now() + 60_000).toISOString();
  const past = new Date(Date.now() - 60_000).toISOString();

  r2Get.mockResolvedValueOnce(entry('{"rows":[1]}', future));
  await expect(getCached("k")).resolves.toEqual({ rows: [1] });

  r2Get.mockResolvedValueOnce(entry('{"rows":[1]}', past));
  await expect(getCached("k")).resolves.toBeNull();

  r2Get.mockResolvedValueOnce(entry("not json", future));
  await expect(getCached("k")).resolves.toBeNull();
});
