<h1 align="center">
  <img src="web/public/echoseo-mark.svg" alt="" width="56" height="56"><br>
  EchoSEO
</h1>

<p align="center">
  <strong>The open-source SEO tool you run yourself.</strong><br>
  See which pages dropped, learn what to fix, and check whether the fix worked.
</p>

<p align="center">
  <a href="https://github.com/ventra-rocket/EchoSEO/actions/workflows/ci.yml"><img src="https://github.com/ventra-rocket/EchoSEO/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI status"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-0a7a5c" alt="MIT license"></a>
  <a href="docs/CONTRIBUTING.md"><img src="https://img.shields.io/badge/PRs-welcome-0a7a5c" alt="Pull requests welcome"></a>
</p>

<p align="center">
  <a href="https://echoseo.ventrarocket.vn">Website</a> ·
  <a href="https://echoseo.ventrarocket.vn/vi">Tiếng Việt</a> ·
  <a href="#quick-start">Quick start</a> ·
  <a href="docs/README.md">Docs</a> ·
  <a href="https://github.com/ventra-rocket/EchoSEO/discussions">Discussions</a>
</p>

<img src="web/public/features/site-audit.webp" alt="A finished site audit: a health score of 90, the issues to fix first, and crawl statistics" width="100%">

EchoSEO audits your site, finds keyword ideas, shows who links to you and follows your Google Search Console data. It runs on your computer or your own Cloudflare account. The core features need no API key, and AI agents can use the same data through MCP. The app is in English and Vietnamese.

> **Status: alpha.** EchoSEO works and is under active development, but features and settings can still change. There is no hosted version right now, so you run it yourself.

## Quick start

You need [Node.js](https://nodejs.org) 22 or newer and Git.

```bash
git clone https://github.com/ventra-rocket/EchoSEO.git && cd EchoSEO
corepack enable && pnpm install
echo "AUTH_MODE=local_noauth" > .env.local
pnpm db:migrate:local && pnpm dev
```

Open <http://localhost:3001>. `local_noauth` means there is no sign-in, so use it only on your own machine. On Node.js 25 or newer, run `npm install -g corepack` first.

<details>
<summary><strong>Run it with Docker</strong></summary>

```bash
git clone https://github.com/ventra-rocket/EchoSEO.git && cd EchoSEO
docker build -f Dockerfile.selfhost -t echoseo:local .
ECHOSEO_IMAGE=echoseo:local docker compose up -d
```

The first start builds the app and takes one or two minutes. See the [Docker guide](docs/SELF_HOSTING_DOCKER.md) for settings, updates and reverse proxies.

</details>

<details>
<summary><strong>Put it online for your team</strong></summary>

Deploy it to your own Cloudflare account behind Cloudflare Access. Audits need more compute than the free Workers plan allows, so plan for the paid one. Follow the [Cloudflare guide](docs/SELF_HOSTING_CLOUDFLARE.md).

</details>

## What you can do

- **Audit a site.** Crawl it, see the issues that matter first, then crawl again to check that each fix worked. Export the results as a PDF, a document or a ZIP.
- **Find keywords.** Get ideas from Google suggestions and your own Search Console data, then save and tag them.
- **See who links to you.** Look up linking domains, compare two sites and find sites that link to a competitor but not to you. The data comes from Common Crawl.
- **Catch traffic drops.** Search Console shows which pages lost clicks and why. Note what you changed and compare before and after.
- **Track rankings.** Follow Google positions by country, language and device, or on a map grid around a business.
- **Check AI answers.** See whether ChatGPT, Claude, Gemini, Perplexity and Google's AI results mention you.
- **Connect an AI agent.** The MCP server gives Claude Code, Codex and other clients 35 tools over your data.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="web/public/landing/rank-tracking-en-dark.webp">
  <img src="web/public/landing/rank-tracking-en-light.webp" alt="Rank tracking for a demo site: visibility, keywords in the top 3 and top 10, and positions over time" width="100%">
</picture>

## Which keys you need

Everything in the first row works right after you install. The rest is optional. Each service bills you directly, and EchoSEO takes no cut.

| Key                                                                           | Cost                  | What it adds                                                                                                                   |
| ----------------------------------------------------------------------------- | --------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| **None**                                                                      | Free                  | Site audit and re-crawl, keyword ideas, linking domains, link gap, domain comparison, MCP server                               |
| [Search Console](docs/SELF_HOSTING_GOOGLE_SEARCH_CONSOLE.md)                  | Free                  | Search performance, traffic drops, page briefs, before and after a change                                                      |
| [Google PageSpeed Insights](docs/SELF_HOSTING_DOCKER.md)                      | Free                  | Lighthouse scores in audits                                                                                                    |
| [cloro.dev](https://cloro.dev/pricing)                                        | Free plan, then paid  | Rank tracking down to position 30, and answers from ChatGPT, Gemini and Google's AI results                                    |
| [Bright Data](docs/SELF_HOSTING_DOCKER.md#local-rank-grid-without-dataforseo) | Free quota, then paid | The Google Maps rank grid                                                                                                      |
| [OpenRouter](docs/AI_VISIBILITY.md)                                           | Paid per answer       | Answers from ChatGPT, Claude, Gemini and Perplexity, AI explanations and the in-app assistant                                  |
| [DataForSEO](https://dataforseo.com)                                          | Paid per request      | Search volume, backlink URLs, competitor keywords and Brand Lookup. It can also run rank tracking, the map grid and AI answers |

[`.env.example`](.env.example) lists every setting. A feature without its key tells you which one is missing instead of failing.

The cloro.dev, Bright Data and OpenRouter connections are new, and we have not run them against live accounts yet. If one misbehaves with your account, please [open an issue](https://github.com/ventra-rocket/EchoSEO/issues/new/choose).

## Connect an AI agent

With EchoSEO running, add its MCP server to your agent:

```bash
# Claude Code
claude mcp add --transport http --scope user echoseo http://localhost:3001/mcp

# Codex
codex mcp add echoseo --url http://localhost:3001/mcp
```

Then ask something like "Which pages lost the most traffic last week?". The [MCP guide](https://echoseo.ventrarocket.vn/docs/mcp) covers other clients, and [`.agents/skills`](.agents/skills) has ready-made workflows such as keyword research and competitor analysis.

## How it is built

One Cloudflare Worker, which also runs locally and in Docker. The app uses TanStack Start, React 19 and Tailwind CSS 4, with D1 through Drizzle, R2, KV, Durable Objects and Workflows for storage and long jobs. The [product overview](docs/project-overview-pdr.md) explains the design, and the [roadmap](docs/project-roadmap.md) shows what is built and what is next.

In both self-hosted modes, EchoSEO sends no usage data to us.

## Contributing

Bug reports, translations, docs and code are all welcome. Start with the [contributing guide](docs/CONTRIBUTING.md) and the [local development guide](docs/LOCAL_DEVELOPMENT.md).

- **Questions and ideas:** [GitHub Discussions](https://github.com/ventra-rocket/EchoSEO/discussions)
- **Bugs and feature requests:** [GitHub Issues](https://github.com/ventra-rocket/EchoSEO/issues/new/choose)
- **Security problems:** report them privately, as described in the [security policy](SECURITY.md)

Everyone taking part follows the [code of conduct](CODE_OF_CONDUCT.md).

## Credits and license

EchoSEO is made by [VentraRocket](https://ventrarocket.vn) and built on [open-seo](https://github.com/every-app/open-seo) by Ben Senescu and its contributors. The interface uses [some-uiux](https://github.com/QuocHuannn/some-uiux), and link data comes from [Common Crawl](https://commoncrawl.org).

[MIT license](LICENSE). The notices for the bundled interface components are in [`src/client/ui/LICENSE`](src/client/ui/LICENSE).
