# Docker Self-Hosting

Run EchoSEO locally with Docker.

In Docker mode, EchoSEO uses `AUTH_MODE=local_noauth` (no auth checks, local admin user `admin@localhost`). Only expose it behind your own auth-protected reverse proxy, tunnel, or private network.

The default `compose.yaml` uses this repo's published GHCR image:

- `ghcr.io/ventra-rocket/echoseo:latest`

> **Important:** that image is published by
> [`.github/workflows/docker-image.yml`](../.github/workflows/docker-image.yml)
> on every push to `main` and every `v*` tag of `ventra-rocket/EchoSEO`. If no
> such build has run yet, `docker compose pull` will 404 — use the [Build your
> own image locally](#build-your-own-image-locally) path until it has. The
> recommended production path is Cloudflare — see
> [`SELF_HOSTING_CLOUDFLARE.md`](SELF_HOSTING_CLOUDFLARE.md).

## Prerequisites

- Docker Desktop (or Docker Engine + Docker Compose)

## Quickstart

```bash
cp .env.example .env
docker compose up -d
```

Then open `http://localhost:<PORT>` (default `3001`). Site audits, keyword ideas and linking domains need no key; add the optional values below when you want more. The first start builds the app and may take 1-2 minutes; follow progress with `docker compose logs -f`. Later restarts reuse that build unless the image or a build-time env value changed — see [Why the container builds at start](#why-the-container-builds-at-start).

Docker Compose passes `.env` values into the container, and `compose.yaml` enables `CLOUDFLARE_INCLUDE_PROCESS_ENV=true` so the Cloudflare Vite runtime can read them as Worker bindings during local self-hosting.

Optional env values:

- `CLORO_API_KEY`: rank tracking and Google results from cloro.dev instead of DataForSEO, down to position 30; also ChatGPT, Gemini and Google's AI results in Prompt Tracking and Prompt Explorer
- `BRIGHTDATA_API_KEY` and `BRIGHTDATA_SERP_ZONE`: the Local Rank Grid without DataForSEO; it needs both, see [Local Rank Grid without DataForSEO](#local-rank-grid-without-dataforseo)
- `GOOGLE_PSI_API_KEY`: free Google key that site audits need to run Lighthouse. Enable both the PageSpeed Insights API and the [Chrome UX Report API](https://developer.chrome.com/docs/crux/api) in its Google Cloud project, and if the key has API restrictions, allow both. Without the second, the Deep checker still finishes: it uses the real-user Core Web Vitals inside PageSpeed Insights responses while Google still sends them, then lab measurements
- `LINK_INDEX_URL`: your own copy of the free backlink data instead of the project's; see [Free link index](LINK_INDEX.md)
- `PORT` (defaults to `3001`)
- `ALLOWED_HOST` (single reverse-proxy hostname to allow in Vite preview)
- `AUTH_MODE=local_noauth` (already set in compose)
- `OPENROUTER_API_KEY` (required for the in-app AI features — onboarding chat, assistant workspace, audit issue explainer; see [OpenRouter](https://openrouter.ai/settings/keys)). Also ChatGPT, Claude, Gemini and Perplexity in Prompt Tracking and Prompt Explorer; see [AI visibility sources](AI_VISIBILITY.md)
- `OPENROUTER_MODEL`, `OPENROUTER_EXPLAINER_MODEL` (model slug overrides; sensible defaults otherwise)
- `ECHOSEO_IMAGE` (defaults to `ghcr.io/ventra-rocket/echoseo:latest`)

If you are putting Docker behind a reverse proxy or a temporary tunnel, remember that Docker self-hosting runs with app auth disabled. Only expose it behind your own auth-protected reverse proxy, tunnel, or private network, and add the public hostname before restarting:

```bash
ALLOWED_HOST=yourdomain.com docker compose up -d
```

You can also persist it in `.env`.

## Local Rank Grid without DataForSEO

The grid searches Google Maps once per keyword at every point. With a Bright Data
key and zone set, new runs use Bright Data's SERP API instead of DataForSEO.

1. Sign in at [brightdata.com/cp](https://brightdata.com/cp/start).
2. Under **Web Access API**, open [Create an API](https://brightdata.com/cp/web_access/new), choose **SERP API**, and name it. That name is the zone. It cannot be changed later, and there is no default one.
3. Copy the API key from the zone's **Overview** tab.
4. Set both values in `.env` and recreate the container:

```bash
BRIGHTDATA_API_KEY=your-api-key
BRIGHTDATA_SERP_ZONE=your-zone-name
```

- **Cost.** In December 2026 every account had [5,000 free requests a month](https://docs.brightdata.com/general/account/billing-and-pricing/free-tier), shared by all Bright Data products, then paid [$1.50 per 1,000](https://brightdata.com/pricing/serp). A 5×5 grid with 4 keywords makes 100 requests. Bright Data does not stop by itself when the free requests run out: an account without funds goes negative and is suspended.
- **Depth.** Bright Data does not say how many places a search returns, and there is no setting for it. DataForSEO runs ask for 20. Every run shows how many results came back, and a business below the last one reads as not found, so compare averages only between runs of the same service.
- **Device.** DataForSEO runs search as a phone. Bright Data documents no device setting for Maps, so its default is used.
- **Hosted mode** (`AUTH_MODE=hosted`) ignores both values, so one workspace cannot spend the operator's balance.

## Check the data source keys

This sends real requests through the app's own code and reports which sources
work. Run it from a checkout with Node 24 and the dependencies installed, not
inside the container. It reads keys from the environment, then `.dev.vars`, then
`.env`, and never prints them.

```bash
corepack pnpm verify:free-sources
corepack pnpm verify:free-sources --only cloro,crux --yes
```

It first lists what each source will cost and which variables are missing. It
asks before spending on Cloro, Bright Data or OpenRouter; `--yes` skips the
question. For Cloro it prints the websites found for 20 Vietnamese keywords, read
twice, so you can compare them with your own Chrome.

The exit code is 0 when every check that ran passed, 1 when one failed, and 2
when nothing ran. A passing `autocomplete` check only covers your own network:
Google can still block Cloudflare's addresses.

## Pin to a specific image tag

Set `ECHOSEO_IMAGE` in `.env` and restart:

```bash
ECHOSEO_IMAGE=ghcr.io/ventra-rocket/echoseo:v0.2.0
docker compose up -d
```

## Build your own image locally

If you are testing local code changes, build and run a local tag:

```bash
docker build -f Dockerfile.selfhost -t echoseo:local .
ECHOSEO_IMAGE=echoseo:local docker compose up -d
```

## Why the container builds at start

`vite build` inlines the build-time client env values — `AUTH_MODE`,
`GOOGLE_AUTH_ENABLED`, `TURNSTILE_SITE_KEY`, anything `VITE_`-prefixed — into
the public client bundle. A self-hoster only chooses those at runtime, through
`.env` and Compose, so baking them at image-build time would ship a bundle that
disagrees with the server (see
[`self-host-auth-mode-spec.md`](self-host-auth-mode-spec.md)).

[`docker-entrypoint.sh`](../docker-entrypoint.sh) therefore builds at container
start, but writes a fingerprint of exactly those values next to the output. A
restart whose build-time env is unchanged reuses the previous build and starts
in seconds; a changed value, or a new image (whose writable layer has no
build output), rebuilds. Logs say which happened:

```
Reusing existing build (build-relevant env unchanged).
Building client + server (first start, changed build env, or new image)...
```

`docker compose down` removes the container and therefore the build output, so
the next `up` rebuilds. Use `docker compose restart` or `docker compose up -d`
to keep it.

## Common commands

- Restart service after env changes:

```bash
docker compose up -d open-seo
```

- Pull latest published image and restart:

```bash
docker compose pull && docker compose up -d
```

- Stop:

```bash
docker compose down
```

- Stop and remove volumes:

```bash
docker compose down -v
```

## Troubleshooting environment variables

To confirm Docker Compose is using the expected environment variables:

```bash
docker compose config
```

Check that `AUTH_MODE=local_noauth`, and that `DATAFORSEO_API_KEY` is the base64
encoded value of your DataForSEO email and API password in this format:
`email:password`.

If you changed `.env`, recreate the container so Compose reapplies it:

```bash
docker compose up -d --force-recreate open-seo
```
