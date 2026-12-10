# Two features that spend the user's money

**Date:** 2026-12-11
**Component:** prompt tracking · local rank grid · rank-tracking schedules and pins · audit result paging · better-auth 1.7 · DataForSEO fetch client
**Status:** On branch `feat/adopt-upstream-2026-12-phase2`, stacked on the phase-1 PR. Not deployed. Per-slice records in the PR description.

Phase 1 ported upstream's fixes. Phase 2 took the two roadmap features upstream
had built and we had not — AI visibility and local rank tracking — plus the
items phase 1 had deferred. Both new features bill the user's own DataForSEO
key per call, which turned out to be the whole design problem.

## The same bug in three places

Each of the three paid pipelines shipped with a version of one defect: a
Workflow step buys something, and nothing checks first whether the purchase is
still wanted. Cloudflare's own rules say a restarted step "will start over from
the beginning", so a step that pays before it reads is a step that can pay
twice.

- Prompt tracking: a re-executed collect step re-bought every answer it had
  already saved, then threw the new answer away.
- Local rank grid: the search steps kept buying after a stale-run cleanup had
  closed the run, or after the tracker was deleted. Closing the run also freed
  the one-active-run index, so two runs could spend at once.
- Both: `fetchLlmResponse` had no `maxServerErrorRetries: 0`, so a 503 replayed
  a paid call up to three times, while the code comments promised it never
  retried.

All three now re-read what is still pending, under a run that is still live,
before spending anything. **A paid step must read its own state first; the
step's retry config does not protect it.**

## What the reviews caught

Every slice reported its own tests green. Three reviewers then found 11 real
defects, including:

- an ad for the tracked business hiding its own organic Maps rank, because ads
  and organic rows shared one dedupe key — the exact bug upstream #1437 exists
  to prevent, reintroduced by the fix for it;
- `include_subdomains` added to the ranked_keywords request body, which the SDK
  had silently dropped and the endpoint rejects, so every `get_ranked_keywords`
  call would have failed;
- keyword row selection built from the current page only, so ticking a row on
  page 2 silently dropped page 1 and select-all;
- a D1 blip after a successful Google token refresh being reported as a revoked
  grant, which made the caller unlink a working Search Console connection.

## Measured

- Worker bundle: 11.5 MB → 8.2 MB, from dropping the DataForSEO SDK.
- `pnpm audit`: 0 critical, 0 high, and the three better-auth advisories we had
  to ignore on 1.6 are gone rather than suppressed.
- Keyword auto mode now makes 2 paid calls instead of 1, about +$0.01 a search.
  That is a real cost increase, recorded rather than hidden.

## Before deploying

1. Apply migrations `0050`, `0051`, `0052` (columns plus new tables; nothing is
   dropped).
2. `wrangler deploy` creates two Workflows: `ai-visibility-workflow` and
   `local-rank-workflow`.
3. Phase 1's prerequisites still apply: migration `0049`, and the Google OAuth
   client needs `/api/gsc/oauth/callback`.
