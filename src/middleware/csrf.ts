import {
  createCsrfMiddleware,
  type CsrfMiddlewareOptions,
} from "@tanstack/react-start";
import { getPublicOrigin } from "@/server/mcp/public-origin";

/**
 * Origin check for server functions — our CSRF defense.
 *
 * Server functions are cookie-authenticated (`ensureUserMiddleware` resolves
 * the session straight from request headers), so without this a third-party
 * page could drive any of them with the visitor's session attached. Better
 * Auth's `SameSite=Lax` cookie already blocks the classic cross-site form POST;
 * this is the second lock, so a future cookie-policy change (or a browser that
 * relaxes Lax) cannot silently reopen the hole.
 *
 * TanStack Start's own request middleware, scoped to server functions by
 * `handlerType` so page requests and the cross-origin MCP endpoints never pass
 * through it, and so it turns a forged call away before the server function is
 * even looked up. The rule, in the order the framework checks:
 *
 * - `Sec-Fetch-Site` present -> must be `same-origin`. The browser computes it
 *   against the page's own (public) origin, so it is right behind a proxy too.
 * - else `Origin` present -> must equal our public origin. `Origin: null`
 *   (sandboxed iframe, cross-origin redirect chain) is not ours and is refused.
 * - else `Referer` present -> must be on our public origin.
 * - none of the three -> allow. Browsers always send at least one of them on a
 *   fetch, and no cross-site page can make a request that omits them all; a
 *   non-browser caller (curl with a stolen cookie) is credential theft, not
 *   CSRF, and is not what this gate is for.
 *
 * Compared against `getPublicOrigin`, not `new URL(request.url).origin`, so a
 * self-hosted deployment behind a TLS-terminating proxy (`Dockerfile.selfhost`)
 * compares the browser's `https://host` against the same public origin instead
 * of the proxy's internal `http://` one.
 */
export const csrfOptions = {
  filter: (ctx) => ctx.handlerType === "serverFn",
  origin: (origin, ctx) => origin === getPublicOrigin(ctx.request),
  allowRequestsWithoutOriginCheck: true,
} satisfies CsrfMiddlewareOptions;

export const csrfMiddleware = createCsrfMiddleware(csrfOptions);
