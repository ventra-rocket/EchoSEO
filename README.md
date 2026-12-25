# EchoSEO

> The open, agent-native SEO platform — SEO tooling that _does the work_ and **proves it** against your own data, at bring-your-own-key cost.

EchoSEO is a self-hostable, open-core alternative to Semrush/Ahrefs, built by **[VentraRocket](https://ventrarocket.vn)**. It stands on the excellent MIT-licensed [every-app/open-seo](https://github.com/every-app/open-seo) base and extends it with a free public SEO checker, a professional site audit that verifies its own fixes, first-party Google Search Console data fusion, and bilingual (🇻🇳/🇬🇧) support — all Cloudflare-native and self-hostable.

**Status:** Alpha, actively developed. The free SEO checker and the professional site audit are built. See what it does at [echoseo.ventrarocket.vn](https://echoseo.ventrarocket.vn) ([Tiếng Việt](https://echoseo.ventrarocket.vn/vi)). The hosted app has been paused since 2026-10-25; the [EchoSEO explainer post](https://ventrarocket.vn/en/blogs/echoseo-open-source-seo-platform) ([Tiếng Việt](https://ventrarocket.vn/vi/blogs/echoseo-open-source-seo-platform)) says why. To run it yourself, follow the [Cloudflare self-hosting guide](docs/SELF_HOSTING_CLOUDFLARE.md). The inherited keyword/rank/backlink/competitor surfaces come from the open-seo base and work with your own DataForSEO key. Not a 1.0 release yet — see [Roadmap](docs/project-roadmap.md) for what is shipped vs. planned.

## Why EchoSEO

- **An audit that proves the fix.** Not just a list of issues: EchoSEO re-crawls the site to verify each fix actually landed (resolved / still-present / regressed), cites the relevant Google guidance per issue, and scores GEO / AI-search readiness separately.
- **A free SEO checker that is a real product.** A public instant on-page check plus an email-gated deep check (Google PageSpeed Insights + our own bounded crawl) — $0 marginal cost per check, delivered as an emailed report and a shareable link. It doubles as a live demo of the audit engine.
- **BYO-key economics.** Paid competitive data (DataForSEO) runs at your own cost behind a thin provider seam — undercutting $99–$500/mo suites by 1–2 orders of magnitude for targeted usage.
- **Agent-native.** A 23-tool MCP server + portable agent skills let Claude Code (or any MCP client) run **assisted** SEO workflows against your data. (The fully autonomous read-write loop is the V1 goal, not shipped yet — see roadmap.)
- **Open + self-hostable.** MIT core, Cloudflare-native, no lock-in. Free to self-host with your own keys; a managed cloud tier is planned.
- **Bilingual.** Vietnamese and English (the public checker surfaces are fully localized; the dashboard is being localized incrementally).

## What's shipped vs. planned

Legend: ✅ built by EchoSEO · ◐ inherited from the open-seo base (present; bring your own DataForSEO key; not yet independently hardened as EchoSEO) · ○ planned

| Area                                                                                    |       Status        |
| --------------------------------------------------------------------------------------- | :-----------------: |
| Free SEO Checker — public Lite + email-gated Deep, shareable report                     |         ✅          |
| Professional Site Audit — crawl snapshots, All Issues, per-URL AI remediation           |         ✅          |
| Audit history + GSC search-signal fusion, async ZIP export, evidence screenshots        |         ✅          |
| Verified indexation — IndexNow submit, GSC index-status, re-crawl verification          |         ✅          |
| Bilingual VN + EN — public checker surfaces                                             |         ✅          |
| Free keyword ideas — Google suggestions + your Search Console, no API key               |         ✅          |
| Free linking domains, link gap + domain comparison, no API key                          |         ✅          |
| Keyword search volume (DataForSEO, optional)                                            |          ◐          |
| Rank tracking (global, scheduled)                                                       |          ◐          |
| Backlink URLs + anchors · Competitor keywords (DataForSEO, optional)                    |          ◐          |
| GSC integration (search performance, traffic drops, page briefs, before/after results)  |          ◐          |
| MCP server (35 tools) + agent skills — assisted                                         |          ◐          |
| AI visibility — Prompt Tracking + Prompt Explorer (cloro.dev, OpenRouter or DataForSEO) |          ◐          |
| Managed cloud (hosted, PAYG credits, team seats)                                        | built, not launched |
| Keyword clustering                                                                      |          ○          |
| Content optimization engine (briefs, entities, score, AI writing)                       |        ○ V1         |
| Autonomous read-write agent loop                                                        |        ○ V1         |
| GA4 + Bing Webmaster integrations                                                       |        ○ V1         |
| Local Rank Grid (Bright Data or DataForSEO)                                             |          ◐          |
| SERP-feature rank tracking · White-label reporting                                      |        ○ V1         |
| Dashboard VN localization · Programmatic SEO · Autonomous pipelines                     |       ○ Later       |

See [`docs/project-roadmap.md`](docs/project-roadmap.md) for the full plan.

## Tech stack

- **App:** TanStack Start (React 19), Vite, Tailwind 4 + daisyUI 5, TypeScript
- **Runtime:** Cloudflare Workers + D1 (SQLite) + Durable Objects + Workflows + KV + R2
- **ORM:** Drizzle · **Auth:** Better Auth (+ Cloudflare Access / local modes)
- **AI:** Vercel AI SDK 6 + OpenRouter · **MCP:** `@modelcontextprotocol/sdk`
- **SEO data:** GSC (first-party) + Google PageSpeed Insights + Common Crawl + Chrome UX Report; DataForSEO optional (BYO-key)

## Self-hosting

EchoSEO deploys as a single Cloudflare Worker.

- **Cloudflare (recommended):** [`docs/SELF_HOSTING_CLOUDFLARE.md`](docs/SELF_HOSTING_CLOUDFLARE.md)
- **Docker:** [`docs/SELF_HOSTING_DOCKER.md`](docs/SELF_HOSTING_DOCKER.md)

Quick local start:

```bash
corepack enable
pnpm install
echo "AUTH_MODE=local_noauth" > .env.local   # no sign-in, for your own machine only
pnpm db:migrate:local
pnpm dev
```

Then open `http://localhost:3001`.

The audit crawler, keyword ideas, linking domains and domain comparison work
without any key. Other features need your own: a free Google PageSpeed Insights
key for audit Lighthouse, cloro.dev or DataForSEO for rank tracking, DataForSEO
for search volume, backlink URLs and competitor keywords, OpenRouter for AI
assistance, OpenRouter or cloro.dev for Prompt Tracking and Prompt Explorer, and
Turnstile + Google PageSpeed Insights + Resend for the public checker’s full Deep/email flow. See
the self-hosting guides for the full environment setup and safe degradation
when a feature is not configured.

## Documentation

- [`docs/CONTRIBUTING.md`](docs/CONTRIBUTING.md) — how to run the checks CI runs, and what this project rejects
- [`docs/AI_VISIBILITY.md`](docs/AI_VISIBILITY.md) — which keys ask which AI engines, and what they cost
- [`docs/LINK_INDEX.md`](docs/LINK_INDEX.md) — where the free backlink data comes from, and hosting your own copy
- [`docs/LOCAL_DEVELOPMENT.md`](docs/LOCAL_DEVELOPMENT.md) — running the app locally
- [`docs/self-host-auth-mode-spec.md`](docs/self-host-auth-mode-spec.md) — the three auth modes and the build-time/runtime `AUTH_MODE` contract
- [`docs/project-overview-pdr.md`](docs/project-overview-pdr.md) — product definition, personas, scope, architecture
- [`docs/project-roadmap.md`](docs/project-roadmap.md) — phased roadmap and milestones
- [`docs/marketing-overview.md`](docs/marketing-overview.md) — positioning, GTM, pricing

## Relationship to open-seo

EchoSEO is a friendly fork of [every-app/open-seo](https://github.com/every-app/open-seo) (MIT). We track it as a git remote and pull security/feature updates upstream where they fit. Net-new EchoSEO work — the free public checker, the professional site audit and its verification loop, bilingual support, and the hosted collaboration layer — is layered on top. Credit for the base platform goes to its authors.

## License

MIT. See [`LICENSE`](LICENSE). EchoSEO is © VentraRocket; the upstream open-seo copyright is retained alongside it, both preserved per the MIT terms. The interface uses components from [some-uiux](https://github.com/QuocHuannn/some-uiux) (MIT, notices in [`src/client/ui/LICENSE`](src/client/ui/LICENSE)).
