# Deployment

How VentraRocket runs its own instance. To deploy yours, follow
[`SELF_HOSTING_CLOUDFLARE.md`](SELF_HOSTING_CLOUDFLARE.md).

## Paused since 2026-10-25

The `open-seo` Worker is kept
dormant so its secrets and Durable Object storage survive: the
`app.echoseo.ventrarocket.vn` custom domain and all cron triggers were
removed, and the single weekly report subscription
(`b0ff5e4c-3f28-446f-880e-d0c0d427b4e2`) was set to `enabled = 0` so its
Durable Object alarm disarms itself on the next wake. The marketing
site is live again since 2026-12-25 as the `echoseo-landing` Worker; only the
app is paused. D1, R2, and both KV namespaces are untouched.

To resume, re-upgrade the account to Workers Paid FIRST. A
[D1 database is capped at 500 MB on Workers Free](https://developers.cloudflare.com/d1/platform/limits/)
and this one is 655 MB, so every write is rejected with `Exceeded maximum DB
size [code: 7500]`: the resume attempt on 2026-12-11 died on the first
migration, before any schema change was applied. That rejection is also how
the plan was determined — a deploy token cannot read billing (the
subscriptions API answers `9106 Authentication failed`), but only a Free
account enforces 500 MB.

Deleting rows is not a way back under the cap: D1 exposes no `VACUUM` or any
other compaction command, so there is no supported way to make the file
smaller.

The other bindings are not what blocks a Free deploy, contrary to what this
note claimed before. Durable Objects do run on Free, and all four classes
here are SQLite-backed (`new_sqlite_classes`, the only backend Free allows).
Workflows run on Free too — but with
[10 ms of compute per step](https://developers.cloudflare.com/workflows/reference/limits/)
against 30 s on Paid, which the audit, rank-check, AI-visibility and
local-rank workflows would blow through on real work. Free also shortens D1
Time Travel from 30 days to 7.

Then: run `pnpm run deploy` (migrates D1, restores the custom domain and
crons from `wrangler.jsonc`, and creates the `ai-visibility-workflow` and
`local-rank-workflow` Workflows), point the old app links in
`web/public/_redirects` back at the app and deploy `web/`, then turn the
weekly report back on from the report
settings UI so its alarm is re-armed.

## Platform

Cloudflare Workers, deployed as the `open-seo` Worker on the
`app.echoseo.ventrarocket.vn` custom domain.

The apex, `echoseo.ventrarocket.vn`, belongs to a **separate** Worker
(`echoseo-landing`, built from `web/`) that serves the marketing site. Keep the
apex out of this Worker's `routes`: a deploy that lists it takes the hostname
away from the landing Worker, and the marketing site disappears until someone
notices. Old apex links to app paths are redirected in `web/public/_redirects`.

The marketing site is deployed by hand from `main`, with `pnpm run deploy` in
`web/`. While the app is paused, a third Worker, `echoseo-redirect` in the
Ventra-Rocket-Landing repository, holds `app.echoseo.ventrarocket.vn` and sends
visitors to the explainer post. It must not list the apex either.

## Production deploy

```bash
AUTH_MODE=hosted pnpm run deploy
```

The command applies pending D1 migrations, builds the client and Worker, then
deploys through Wrangler.

## Public SaaS authentication

`AUTH_MODE=hosted` is the production mode. The public hostname must not be
protected by Cloudflare Access because visitors need EchoSEO's native signup
and sign-in routes.

Required Worker secrets:

- `BETTER_AUTH_SECRET`
- `BETTER_AUTH_URL`
- `RESEND_API_KEY`
- `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` when Google sign-in is enabled

Required public Worker variables:

- `AUTH_EMAIL_FROM`
- `GOOGLE_AUTH_ENABLED=true` when Google sign-in is enabled

## Public Free SEO Checker

The checker needs both sides of the Cloudflare Turnstile pair:

- Worker secret: `TURNSTILE_SECRET_KEY`
- Public Worker variable: `TURNSTILE_SITE_KEY`

The site key is safe to include in the client bundle. Never put the secret key
in `wrangler.jsonc`, a frontend environment variable, or source control.
EchoSEO reads the public key from the running Worker, so changing the Worker
variable does not require a separate frontend build-time variable.

## Verification

After deploying, check `/sign-up` and `/sign-in` over HTTPS. For Google OAuth,
the registered redirect URI must exactly match:

```text
https://app.echoseo.ventrarocket.vn/api/auth/callback/google
```

Connecting Search Console uses EchoSEO's own OAuth flow (the same one
self-hosted deployments use), so its callback has to be registered on the same
OAuth client as well:

```text
https://app.echoseo.ventrarocket.vn/api/gsc/oauth/callback
```

The older Better Auth callback
(`/api/auth/oauth2/callback/google-search-console`) is no longer served; it can
stay registered in Google Cloud but nothing uses it. Add the new URI **before**
deploying a build that includes this change, or every Search Console connect
fails with `redirect_uri_mismatch`. Existing connections keep working: stored
grants are refreshed the same way as before.

Both must sit on the same host as `BETTER_AUTH_URL`, which is the origin Better
Auth trusts and builds its callbacks from. Move the app to another hostname and
these change together, or sign-in fails with `Invalid origin` and Search
Console with `redirect_uri_mismatch`.

The Google button on the sign-in page is a separate matter: it is compiled in
from `GOOGLE_AUTH_ENABLED` at **build** time, so it must be set in the build
environment (for example `.env.local`), not only in `wrangler.jsonc`.

## Rollback

Use the Cloudflare Workers dashboard's Deployments view to roll traffic back to
the prior healthy Worker version, then investigate before redeploying.
