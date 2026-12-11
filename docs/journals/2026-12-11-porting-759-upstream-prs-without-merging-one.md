# Porting 759 upstream PRs without merging one

**Date:** 2026-12-11
**Component:** dependencies · security headers and CSRF · team access · MCP auth and tools · Search Console · site audit · DataForSEO · rank tracking
**Status:** On branch `feat/adopt-upstream-2026-12`, PR open, not deployed. The per-PR decision record is in the PR description (local copy: `plans/reports/upstream-sync-261211-open-seo-v0.1.35.md`, gitignored like every plan). The next sync starts from upstream `e00d5d6a`.

Upstream `every-app/open-seo` merged 759 PRs between our August port and
v0.1.35. It also moved to shadcn and then "Optic", Postgres, Every App and
Autumn billing, so none of it cherry-picks. We triaged every PR title, kept
about 190 that touch code we share, and re-derived each one against our tree.
Same method as August, just ten times the volume.

## What was worth the trip

- **Dependencies were the largest single risk.** `pnpm audit` showed 13
  critical and 86 high advisories, including TanStack Start CVE-2026-102989
  and the MCP SDK. After the refresh: none that aren't ignored. better-auth
  stays on 1.6, because 1.7 removes the generic OAuth client the Search
  Console flow used. Its three 1.7-only advisories need plugins we don't
  enable, and are ignored with that reason written down.
- **Two security holes we already had and didn't know about.** The
  Search Console link through Better Auth's generic OAuth plugin made the
  linked Google account a login method for the EchoSEO user. A path starting
  with `//` replaced the public host. Upstream found both; we confirmed each
  against our code before fixing it.
- **Per-project member limits.** Enforced with one visibility filter in
  `ProjectRepository`, not with checks at each call site. That made "can a
  limited member reach another project?" answerable: the reviewer walked
  every path and found none.

## What the review caught that the gates did not

All gates were green before review: `ci:check`, 2,687 tests, `vite build`.
The two reviewers still found:

- an excluded path typed in Vietnamese (`/tin-tức/`) never matched, because
  it was compared against the percent-encoded pathname;
- a duplicate invite could delete the project limit of an invitation already
  pending, so the limited invitee would get every project on accept;
- an open redirect (`//evil.com`) on the success path of the new Search
  Console flow;
- a report claiming #1064 was ported when the edit had failed on a stale
  snapshot and never landed.

The last one is the lesson. With eight agents editing one tree, an edit can
fail silently on a stale snapshot, and the agent's own report still says
"ported". **A report about a change only counts once someone has read the
diff behind it.** Reviewing against the reports, not instead of the diff,
found it.

## Before deploying

1. Apply migration `0049_workspace_member_project_scopes` (it only creates
   tables). Every project query reads it.
2. Add `/api/gsc/oauth/callback` to the Google OAuth client's authorized
   redirect URIs. Without it every new Search Console connect fails.
3. `@cloudflare/workers-oauth-provider` 1.x is still needed (#1013): MCP
   refresh tokens expire 30 days after issue even for active clients.
