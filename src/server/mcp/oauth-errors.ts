const WWW_AUTHENTICATE_HEADER = "WWW-Authenticate";

// The refresh-token failures only a new sign-in can fix: the grant expired or
// was disconnected ("Grant not found"), the refresh token was rotated past or
// replaced by a newer authorization ("Invalid refresh token"), or it aged out
// ("Refresh token has expired"). The provider's wording is matched exactly; it
// tells neither the agent nor the user what to do next.
const DEAD_GRANT_DESCRIPTIONS: Record<string, true> = {
  "Grant not found": true,
  "Invalid refresh token": true,
  "Refresh token has expired": true,
};

export const REAUTHORIZE_DESCRIPTION =
  "Your EchoSEO sign-in has expired or was disconnected. Reconnect EchoSEO in your agent and approve the sign-in again.";

type OAuthProviderError = {
  code: string;
  description: string;
  status: number;
  headers: Record<string, string>;
};

/**
 * Renders every error response workers-oauth-provider produces.
 *
 * 401s are the normal OAuth discovery handshake rather than failures — an
 * unauthenticated /mcp call answers `invalid_token`, which is what starts a
 * client's .well-known discovery, and a stale client registration draws
 * `invalid_client` until the client registers again — so they log at debug.
 * 5xx logs at error and everything else at warn.
 */
export function handleOAuthError(error: OAuthProviderError): Response {
  const line = `[oauth] ${error.status} ${error.code}: ${error.description}`;
  if (error.status === 401) {
    console.debug(line);
  } else if (error.status >= 500) {
    console.error(line);
  } else {
    console.warn(line);
  }

  const headers = new Headers(error.headers);
  headers.set("Content-Type", "application/json");
  if (headers.has(WWW_AUTHENTICATE_HEADER)) {
    headers.set("Access-Control-Expose-Headers", WWW_AUTHENTICATE_HEADER);
  }

  // Keep the invalid_grant code: it is what makes a client start a new
  // authorization. Only the description changes.
  const description =
    error.code === "invalid_grant" &&
    Object.hasOwn(DEAD_GRANT_DESCRIPTIONS, error.description)
      ? REAUTHORIZE_DESCRIPTION
      : error.description;

  return new Response(
    JSON.stringify({ error: error.code, error_description: description }),
    { status: error.status, headers },
  );
}
