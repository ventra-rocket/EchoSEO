# EchoSEO — Roadmap

**Version:** 1.1 · **Date:** 2026-08-23 · **Status:** M0 complete. Free SEO Checker and the Professional Site Audit are deployed in production, and the Google-First Parity Sprint (13–31/08) delivered all 12 committed days. **The app is fully bilingual VN + EN with no remaining exceptions: 2,026 react-intl ids per catalog, every shipped surface verified in a browser in both locales, every rule catalogue translated, and both chat agents now answering in the reader's language** (#97, #98, #112, #114, #116, #118, #119, #123). Since 19/08: Search Console actuals overlay tracked keywords, and the last hosted-vendor dependency (`@every-app/sdk`) is gone. Billing remains unlaunched. Remaining MVP work is dogfooding the inherited surfaces and the public OSS release; the content engine and read-write agent loop are unbuilt V1 goals. Open issues: #108 (weekly email needs a human to open it in three mail clients), #109 (one unreproduced `test:ci` exit code), #121 (production has no `OPENROUTER_API_KEY`, latent until open access closes).

**Known gaps that the checkboxes below do not show:**

- **Rank tracking cannot run a SERP check without a DataForSEO key**, and the company account still cannot serve one — but not for the reason recorded here until 23/08. Measured that day against the live credential: the account holds **$1.00**, and `/v3/appendix/user_data` answers `20000 Ok`, yet every billable endpoint returns `40104 "Please verify your account"` — SERP live, `keywords_data` search volume, Labs ranked keywords, backlinks summary, `on_page` instant pages, and even the free `serp/google/locations` reference call. The blocker is account verification in DataForSEO's user panel, not money, and it is the same `40104` first recorded on 12/08 in `plans/260812-1320-gsc-first-rank-tracking/`. Upstream offers no way around it: `every-app/open-seo` hard-requires `DATAFORSEO_API_KEY` (`src/server/lib/dataforseo/core.ts:74`), its `rank_snapshots` has no source discriminator, and it has no Search Console rank path at all. What a keyless workspace _does_ get, as of 21/08: Search Console actuals (clicks, impressions, 28-day average position) overlaid on the tracked keywords it already has, read straight from the connected property (`RankTrackingSearchActualsService`). That is Google's own measurement, not a substitute for a point-in-time SERP rank, and the UI says so — the two are never blended. Two limits are stated in the UI rather than hidden: a truncated read renders `?` instead of `0`, and even a complete read is only "Google reported nothing for this query", because Search Console omits anonymized queries entirely no matter how far you paginate. `plans/260812-1320-gsc-first-rank-tracking/` stays parked (its premise was refuted on 12/08); the `rank_snapshots.source` column it designed is still unbuilt because nothing writes a GSC row into snapshots.
- **One sprint acceptance box is still unverified on production**: the weekly email's rendering on real mail clients (Gmail, Outlook, Apple Mail). Both Search Console boxes closed on 19/08 against a real grant — multi-site import created exactly +2 projects/connections/targets from two ticked properties and refused the already-bound ones, and the GSC numbers matched the Search Console UI exactly over an identical window (3 clicks / 244 impressions / position 17.0). A `report_subscriptions` row is now live, so the first real email goes out Monday 24/08 and is the sample for the remaining box.
- **i18n now covers the app shell, Command Center, Site Audit, Rank Tracking, Search Performance, Keyword Research, Saved Keywords, shared table/auth/error components, and the GSC/DataForSEO first-run states** — 1,215 ids per catalog as of 21/08 (was 182), split per namespace under `src/client/i18n/messages/{en,vi}/`, with key parity enforced by types and pinned by `messages.test.ts`. The converted-surface gate scans JSX text, user-visible attributes (including `data-tip` and templates), visible prop defaults, and `.ts` toast/error sinks; `<code>` exempts only configuration identifiers such as `AUTH_MODE`, not prose. Verification used real EN/VI browser states rather than directory greps: Site Audit's hidden history/comparison/export states; Rank Tracking and Search Performance including GSC actuals; Keyword Research's real no-key gate; and Saved Keywords with 61 rows, filters, tags, selection and bulk-tag modal. Dates, numbers, compact values and currency use the active `IntlShape`; date-only values pin UTC while real timestamps remain viewer-local. Root errors and not-found pages own an `I18nProvider`, so a public error cannot replace the provider it needs; `/vi/...` 404s now keep Vietnamese copy and `<html lang="vi">` before and after hydration. Already-bilingual outside react-intl: the free-check report, weekly report email, and audit PDF/DOC report, each with its own copy dictionary. **Still English:** domain overview, backlinks, brand lookup, prompt explorer, the AI workspace — and the server rule catalogue (`src/server/lib/seo-rules/`), whose prose is disclosed as English wherever it surfaces. The "Bilingual VN + EN across all shipped surfaces" box therefore stays unticked.
- **A URL-prefix Search Console property only covers its own path**, and until 21/08 the code claimed otherwise: `propertyCoversOrigin` compared protocol and host and documented "a path is ignored". Three surfaces trusted that. The audit's search signals and index status showed `/shop/`-only numbers as whole-site numbers; the rank overlay would have reported a confident zero for keywords whose traffic lands on another path; and GSC site import mapped such a property to a whole-origin project while telling the user "scoped to /shop/, crawls the whole site" — a promise Search Console never keeps. The gate now requires a root prefix, all three refuse instead of guessing, and site import gives the real reason on the row. `propertyProvesOwnership` is unchanged: ownership legitimately follows the host tree, which is why the two questions are separate functions.
- **Crawl throughput is now bounded by the target site, not by our control law.** The crawler controls an offered rate in req/s and spaces requests inside a batch (#85, #86, #87): a 5,000-page production crawl records 0 × 429 and the site answers 3.4× faster (341 ms vs 1,181 ms), but wall time is unchanged at ~46 min because the measured per-IP tolerance for that site's deep pages is ~2.8 req/s, not the 3-4 req/s #76 assumed from a probe of one cached URL. #76's "~24 min" acceptance box is therefore contested with evidence rather than ticked, and the follow-up (#88) is that refusal pressure is no longer visible in the workflow trace.
- **Prompt Tracking and the Local Rank Grid exist only on a branch, and neither has ever spent a real credit.** Both were built on 11/12 on `feat/adopt-upstream-2026-12-phase2` (PR #132, stacked on #131); neither is merged or deployed. Their gates are green — `ci:check`, 2,908 tests, `vite build`, migrations 0049–0052 applied to a local D1 — and a local browser pass in both locales covered tracker creation, the stated cost of a run, pinning, audit paging and filter escaping. But every paid path in them is still unexercised: no prompt-tracking run and no grid run has been made against a live DataForSEO key, because the same `40104` verification blocker above denies every billable endpoint. Until a staging run proves otherwise, treat the run-now path, the opt-in schedules, the mention and rank matching against real provider payloads, and the two new Workflows as unverified. They also need their migrations applied and `wrangler deploy` to create `ai-visibility-workflow` and `local-rank-workflow`.

- **Running without DataForSEO is started, not finished.** Since 23/12, on branch `feat/adopt-upstream-2026-12-phase3` (not merged or deployed), site-audit Lighthouse uses PageSpeed Insights and self-hosted rank tracking can use cloro.dev down to position 30. Neither has made a live call yet. Keyword research opens on free ideas (Google suggestions joined with the site's own Search Console numbers) and was run live from a local server, not yet from Cloudflare. DataForSEO is optional: search volume, backlinks, domain overview and AI visibility still need it, and the app no longer prompts for a key at startup; the draft plan is `plans/261223-1105-echoseo-without-dataforseo/plan.md`.

**Grounded in:** `plans/reports/research-summary-260703-1047-ventra-seo.md` · Companion: `docs/project-overview-pdr.md`

Phases are scope-ordered, not date-locked. Durations are rough estimates for a small team and should be re-baselined after Phase 0.

---

## Phase 0 — Fork & Foundation (~1–3 weeks)

**Goal:** a rebranded, self-hostable EchoSEO running on Cloudflare, with the seams in place for later features.

- [x] Fork `every-app/open-seo`; import into this repo; add `upstream` remote for security/feature pulls.
- [x] Provision Cloudflare infra: D1, KV ×2, R2, Durable Objects, Workflows, cron.
- [x] Deploy a private self-host mode (`cloudflare_access`) end-to-end.
- [x] Convert `echoseo.ventrarocket.vn` to public hosted SaaS mode with customer email/password signup and verification.
- [x] **Rebrand** OpenSEO → EchoSEO: UI, MCP tool descriptions, agent skills, `wrangler` names, fact sheet. _(→ `web/` marketing site rebrand deferred — separate un-deployed surface; see M0 follow-ups.)_
- [x] Strip/gate hosted-only couplings behind hosted flag: PostHog, Reddit-attribution, Loops, Autumn billing, Svix (upstream already gated all network-firing paths behind the `hosted` auth mode; added reddit lib/client guards + self-host no-op tests). _(→ `@every-app/sdk` dropped 21/08: its only use was `getLocalD1Url` in `drizzle.config.ts`, now `scripts/local-d1.ts` — which also fixes the inherited bug of resolving whichever `.wrangler/**.sqlite` the directory listing returned first, in practice the Cache object's rather than D1's.)_
- [x] **i18n scaffolding (VN + EN):** react-intl wired into TanStack Start, shell strings extracted, Vietnamese seed catalog (machine-translated, flagged for review). _(Net-new vs OpenSEO.)_
- [x] Introduce a thin **DataForSEO provider-abstraction** seam (`src/server/lib/seo-data`, no behavior change).
- [ ] Verify: DataForSEO ToS on multi-tenant resale; team Cloudflare fluency. _(Business/legal — logged as tracked open decisions.)_

**Exit:** ✅ **M0 met (2026-07-07)** — EchoSEO-branded app deploys self-host on Cloudflare (Access-enforced), bilingual shell live, upstream tracked. Open follow-ups: `web/` marketing-site rebrand, DataForSEO resale-ToS answer, team CF fluency sign-off.

## Phase 1 — MVP: "AI-native self-hosted SEO core" (~4–8 weeks)

**Goal:** launch a coherent, differentiated open-core product. ~80% is inherited; effort is polish, i18n, agent panel, and borrowed quick-wins.

**Net-new EchoSEO surfaces — DONE, verified + deployed:**

- [x] **Free SEO Checker:** public Lite + email-gated bounded Deep check; noindex `/r/{id}` bearer report for the free tier only. _(Live.)_
- [x] **Professional Site Audit:** private workspace/domain crawl snapshots, All Issues, URL evidence, AI-guided remediation, snapshot history + GSC/DataForSEO fusion, async ZIP export, selective screenshots, IndexNow submit, GSC index-status, re-crawl verification. _(Built + deployed; hosted team-collaboration layer built but not launched.)_

**Inherited features — present from the open-seo base, still to dogfood & harden as EchoSEO:**

- [~] Keyword research _(free ideas built 23/12 on branch `feat/adopt-upstream-2026-12-phase3`; paid volume inherited and optional; **clustering not built**)_
- [~] Global rank tracking (scheduled cron + Workflow)
- [~] Backlink analysis + prospecting _(free linking domains, comparison with the previous crawl and link gap from Common Crawl built 23/12 on branch `feat/adopt-upstream-2026-12-phase3`; the first index edition is not published yet; paid URL-level data inherited and optional)_
- [~] Competitor analysis + domain overview _(free authority, linking domains and Chrome popularity comparison built 23/12 on the same branch; competitor keywords stay paid and optional)_
- [~] GSC integration (search performance, striking-distance)
- [~] MCP server (32 tools) + agent skills — **assisted** workflows
- [~] AI-search visibility (Brand Lookup + Prompt Explorer) — basic; Prompt Tracking built on a branch 11/12, unmerged and never run live (see Phase 2 and the gaps above)

**EchoSEO additions in MVP:**

- [~] **Balanced UX:** Command Center and private, read-only assisted AI workspace are built; production verification pending. Autonomous or write-capable workflows remain V1+.
- [x] **Bilingual VN + EN across all shipped surfaces** — 2,026 react-intl ids per catalog, key parity enforced by types and pinned by `messages.test.ts`. Completed 22/08 over six waves: Site Audit and the shell earlier, then Rank Tracking / Search Performance / Keyword Research / Saved Keywords (#97, #98), the pre-login path (#112), Domain Overview and Backlinks (#114), AI visibility / projects / billing / Lighthouse-help-support (#116), and finally the two paths no prose gate could see — the onboarding assistant's own replies, which had no locale in its system prompt (#118, verified against the production model), and the cross-page rule catalogue, whose four rules rendered English behind a "(guidance shown in English)" disclosure (#119). **A seventh wave on 23/08 (#123) proved that claim premature**: the assisted workspace agent had the identical #118 defect — `useAgentChat` sent no locale and its prompt carried no reply-language instruction — and was found only because a wrong claim in #121 about `getOnboardingModel()` having one consumer was checked. Copy inside a Cloudflare agent module cannot be imported by vitest, so it cannot be gated; both agents' copy now lives in plain sibling modules. Four of those waves found the same defect class: the English lived in code rather than copy, where a directory-shaped or hand-enumerated gate cannot reach it — `useAccessGate` resolving provider failures through an English-only map, `features/ai-mcp` rendering half the `/ai` page from an unlisted directory, `new Intl.NumberFormat("en-US")` and `toLocaleDateString()` following the OS instead of the reader, a `statusErrorFallback` passed as an object-literal property, and a rule catalogue in a directory the localization test never listed. 32 legacy-resolver callsites migrated; every shared directory a converted surface renders from is now gated, and the rule-locale test covers all five catalogues. Vietnamese remains a machine-translated seed pending human review (`src/client/i18n/messages/README.md`).
- [~] Borrowed quick-wins (★ stack-native, mostly zero API cost):
  - [ ] Scheduled SERP rank loop refinement + change alerts (SerpBear pattern) — _blocked with rank tracking itself on a DataForSEO key or a GSC rank source._
  - [x] GSC-actuals reconciliation (overlay real clicks/impressions on tracked keywords) — shipped 21/08: three source-labelled columns + a note naming the property and window; an absent keyword renders as a measured zero only when the whole query set was read, otherwise as unknown; CSV/Sheets export carries the window in its headers.
  - [ ] Traffic-light real-time content analysis (client-side heuristics)
  - [x] Severity-tiered audit issue taxonomy (critical/high/low) — shipped in the rules engine (`src/server/lib/audit/rules/`), read by the audit UI rather than redefined there.
  - [x] Private-by-default audit review; free public links never expose a workspace audit — `/r/{id}` reads the free-check report store only (`src/routes/r.$id.tsx`), and is `noindex` + robots-disallowed.

**Exit / launch:** public open-source release; a self-host path that actually
works (see below); docs; positioning = _the open, agent-native SEO platform_.

> **Dropped: "Deploy to Cloudflare" one-click.** Upstream shipped that button,
> spent months patching it (`3a94f02a` "unbreak the Deploy to Cloudflare
> button"), then **retired it** in favour of a declarative IaC deploy
> (`ffb5c9d9`, `625b76eb`), moving the button's docs to
> `SELF_HOSTING_CLOUDFLARE_LEGACY.md` and refusing to migrate existing
> button-created deployments at all. The button cannot provision D1/KV/R2 or an
> Access application, so it always left the operator hand-finishing the parts
> that break. We are not rebuilding something upstream measured as broken.
>
> Our self-host story is the two paths we already ship and can support:
> [`SELF_HOSTING_CLOUDFLARE.md`](SELF_HOSTING_CLOUDFLARE.md) (wrangler,
> `AUTH_MODE=cloudflare_access`) and
> [`SELF_HOSTING_DOCKER.md`](SELF_HOSTING_DOCKER.md) (`local_noauth`). Upstream's
> replacement is Alchemy IaC; adopting it is assessed in
> [`SELF_HOSTING_CLOUDFLARE.md`](SELF_HOSTING_CLOUDFLARE.md#why-not-alchemy) and
> is **not** a launch blocker.

## Phase 2 — V1: "Tool → Business" (~2–4 months)

**Goal:** convert a self-host tool into a sellable product; open the managed revenue tier and the read-write agent moat.

- [ ] **On-page content optimization engine** — briefs, target terms/entities (NLP), content score, AI writing, internal-linking suggestions. _(Top differentiator.)_
- [ ] **Professional Audit scale** — scheduled/large crawl, snapshot history, indexation/schema/robots/sitemap/broken-link depth, GSC + optional BYO DataForSEO deltas (traffic/Top-10/ref-domain), verified IndexNow/GSC/sitemap actions and re-crawl proof.
- [~] **Local + SERP-feature rank tracking** — Local Rank Grid **built on branch `feat/adopt-upstream-2026-12-phase2` 11/12, not merged, not deployed, and never run against a live DataForSEO key**: a business's Google Maps rank at every point of a 3×3–7×7 grid, per keyword, manual or scheduled, with an accessible heatmap and the read-only `get_local_rank_grid` MCP tool. Ads never count as a rank and a CID matches only that listing. _(Still open: a staging run that proves the paid path, SERP features incl. AI Overview presence, and a map view.)_
- [ ] **GA4 + Bing Webmaster integrations** — reuse GSC OAuth pattern (DRY).
- [ ] **White-label reporting + dashboards** — scheduled PDF/email, branded client portals (agency expansion).
- [~] **Deepen GEO / AI-search** — Prompt Tracking **built on branch `feat/adopt-upstream-2026-12-phase2` 11/12, not merged, not deployed, and never run against a live DataForSEO key**: tracked prompts per project, brand and competitor mention rate per engine (ChatGPT, Claude, Gemini, Perplexity) over the last 12 runs, cited domains, stored answers, opt-in weekly schedule, read-only `get_ai_visibility` MCP tool. Every answer is billed to the user's own DataForSEO key, stated before a run and never retried. _(Still open: a staging run that proves the paid path, Google AI Overview/AI Mode, GEO content recommendations.)_
- [ ] **Read-WRITE agent execution loop** — autonomous keyword → brief → draft → on-page fix → GSC-monitored → refresh, with guardrails + eval harness. _(The moat.)_
- [ ] **Managed Cloud (PAYG credits, 20–40% transparent markup)** — managed DataForSEO + first-party OAuth; open-source metering/billing layer. _(Gated on DataForSEO resale ToS.)_

**Exit:** managed cloud in beta; agencies can white-label; agents do end-to-end work.

## Phase 3 — Later: "High-ceiling automation"

- [ ] **Programmatic SEO engine** — template + dataset → publish at scale + indexation monitor + thin-content guardrails. _(Med–High build; save until core stable.)_
- [ ] **Fully autonomous agent pipelines** — research → publish → monitor → recover with minimal human input.
- [ ] **Multi-tenant agency scale + skill marketplace** — only if V1 agency demand validates.

**Explicitly out of scope (YAGNI):** PPC/paid-media data, social-media tracking, full-marketing-suite breadth, crawling the web for our own backlink index (we repackage Common Crawl's), proxy-fleet SERP scraping.

---

## Milestones

| Milestone                   | Phase | Definition of done                                                                                             |
| --------------------------- | ----- | -------------------------------------------------------------------------------------------------------------- |
| **M0 — EchoSEO runs** ✅    | 0     | ✅ Done 2026-07-07 — rebranded app self-host-deploys on Cloudflare (Access), bilingual shell, upstream tracked |
| **M1 — MVP launch**         | 1     | Inherited features hardened + agent panel + VN/EN + quick-wins; public OSS release                             |
| **M2 — Professional audit** | 1B→2  | Private All Issues + remediation + export, then history/data fusion and verified remediation actions shipped   |
| **M3 — Revenue on**         | 2     | Managed cloud PAYG beta + white-label reporting live                                                           |
| **M4 — Autonomous loop**    | 2→3   | Read-write agent loop GA with guardrails                                                                       |
| **M5 — Scale**              | 3     | pSEO engine or agency multi-tenant, demand-validated                                                           |

## Dependencies & gating checks

- **M3 (managed cloud)** gated on **DataForSEO multi-tenant resale ToS**.
- **Professional Site Audit** starts after the Free Checker P07 launch gate; it is an authenticated product surface, not an expansion of public `/r/{id}` reports.
- **Audit history claims** need at least two completed snapshots; traffic, ranking and referring-domain deltas additionally need GSC or an enabled provider snapshot.
- **Indexation actions** require verified domain ownership. IndexNow is separate from Google's manual URL Inspection recrawl flow.
- **Read-write loop** gated on scoping the **publishing surface** (WordPress/Webflow/CMS APIs).
- All phases: monitor **Google v. SerpApi** enforcement trajectory (aggregator risk).
- Re-baseline dates after **M0** once team Cloudflare velocity is known.
