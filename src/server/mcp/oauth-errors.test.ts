import { describe, expect, it, vi } from "vitest";
import { handleOAuthError, REAUTHORIZE_DESCRIPTION } from "./oauth-errors";

describe("handleOAuthError", () => {
  it.each([
    "Grant not found",
    "Invalid refresh token",
    "Refresh token has expired",
  ])(
    "tells the agent to reconnect when refresh fails with %j, keeping invalid_grant",
    async (description) => {
      vi.spyOn(console, "warn").mockImplementation(() => {});
      const response = handleOAuthError({
        code: "invalid_grant",
        description,
        status: 400,
        headers: {},
      });

      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({
        error: "invalid_grant",
        error_description: REAUTHORIZE_DESCRIPTION,
      });
    },
  );

  it("passes other provider errors through unchanged", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const response = handleOAuthError({
      code: "invalid_grant",
      description: "Invalid PKCE code_verifier",
      status: 400,
      headers: {},
    });

    expect(await response.json()).toEqual({
      error: "invalid_grant",
      error_description: "Invalid PKCE code_verifier",
    });
  });

  it("keeps the bearer challenge readable and logs the discovery 401 at debug", () => {
    const debug = vi.spyOn(console, "debug").mockImplementation(() => {});
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const response = handleOAuthError({
      code: "invalid_token",
      description: "Missing or invalid access token",
      status: 401,
      headers: { "WWW-Authenticate": 'Bearer error="invalid_token"' },
    });

    expect(response.headers.get("WWW-Authenticate")).toBe(
      'Bearer error="invalid_token"',
    );
    expect(response.headers.get("Access-Control-Expose-Headers")).toBe(
      "WWW-Authenticate",
    );
    expect(debug).toHaveBeenCalledOnce();
    expect(warn).not.toHaveBeenCalled();
  });
});
