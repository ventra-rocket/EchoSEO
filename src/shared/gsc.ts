/** Better Auth providerId for the incremental Google Search Console connection.
 *  Kept in `shared` so both server (auth config, GSC client) and client (connect
 *  button) can reference it without importing the server-only auth config. */
export const GSC_OAUTH_PROVIDER_ID = "google-search-console";

/** The data permission the Search Console integration can't work without. */
export const GSC_DATA_SCOPE =
  "https://www.googleapis.com/auth/webmasters.readonly";

export const GSC_OAUTH_SCOPES = [
  "openid",
  "email",
  "profile",
  GSC_DATA_SCOPE,
] as const;

/** Values of the `brandedClassification` dimension, as Google returns them. */
export const GSC_BRANDED_CLASSIFICATIONS = ["BRANDED", "NON_BRANDED"] as const;
export type GscBrandedClassification =
  (typeof GSC_BRANDED_CLASSIFICATIONS)[number];
/** The performance scope selector supported by Search Analytics. */
export const GSC_SEARCH_SCOPES = ["overall", "generativeAi"] as const;
export type GscSearchScope = (typeof GSC_SEARCH_SCOPES)[number];

/** Why a Search Console property listing came back with nothing to pick. Each
 *  value maps to a different user action, so the picker can stop telling people
 *  to reconnect when a fresh grant cannot fix their problem. Lives in `shared`
 *  so the server-side classifier (GscService) and the client-side copy table
 *  (SitePicker) cannot drift apart. */
export type GscGrantFailureReason =
  /** No google-search-console grant exists for this user at all. */
  | "not_connected"
  /** Google authenticated the grant and still refused Search Console: the OAuth
   *  app's publishing status, a Workspace admin policy, or a declined scope. */
  | "consent_blocked"
  /** The grant is spent — revoked, or its refresh token expired. */
  | "grant_expired"
  /** Search Console itself was unavailable or rate-limiting. Retryable. */
  | "provider_error"
  /** The Search Console API isn't enabled in the Google Cloud project that
   *  owns this deployment's OAuth client. Only the operator can fix it. */
  | "api_disabled";

/** Query param the Search Console OAuth callback adds to the page it returns
 *  to when the connect failed; its value is a GscLinkErrorCode. */
export const GSC_LINK_ERROR_PARAM = "gsc_link_error";

export const GSC_LINK_ERROR_CODES = [
  /** The consent screen was closed or declined. */
  "access_denied",
  /** The Search Console box on Google's consent screen was left unchecked. */
  "scope_not_granted",
  /** The attempt expired, was replayed, or belongs to another session. */
  "state_mismatch",
  /** Google answered, but the grant could not be stored. */
  "connection_save_failed",
  /** Anything else Google or the code exchange failed on. */
  "oauth_failed",
] as const;
export type GscLinkErrorCode = (typeof GSC_LINK_ERROR_CODES)[number];

export const GSC_SELF_HOSTED_SETUP_DOCS_URL =
  "https://github.com/ventra-rocket/EchoSEO/blob/main/docs/SELF_HOSTING_GOOGLE_SEARCH_CONSOLE.md";
