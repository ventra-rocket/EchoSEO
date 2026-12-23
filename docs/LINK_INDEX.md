# Free link index

Backlinks and Domain Overview work without any API key because EchoSEO reads a
prebuilt link index. This page explains where it comes from and how to host your
own copy.

## What it contains

For about 111 million domains: how many domains link to it, the 200 strongest of
them, its rank among all domains by links, and how popular it is in Chrome,
worldwide and per country.

It does **not** contain source URLs, anchor text, nofollow, dates, or estimated
traffic. Common Crawl visits a sample of the web, so totals are lower bounds, and
new or small websites are often missing. Subdomains count toward their domain:
`foo.github.io` is looked up as `github.io`.

| Data        | Source                                                                                                                           | Terms                                                             |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| Links, rank | [Common Crawl web graphs](https://commoncrawl.org/web-graphs), domain level                                                      | [Common Crawl terms of use](https://commoncrawl.org/terms-of-use) |
| Popularity  | [Chrome UX Report](https://developer.chrome.com/docs/crux) via [zakird/crux-top-lists](https://github.com/zakird/crux-top-lists) | CC BY-SA 4.0; keep the credit if you republish the index          |

Authority is a 0-100 score from the domain's rank on a log scale. It is not
Ahrefs DR or Moz DA and cannot be compared with them.

## How it is published

`.github/workflows/link-index.yml` runs every Monday in
`ventra-rocket/EchoSEO`. When Common Crawl has a new graph (about monthly) it
builds the index and uploads it to GitHub Releases:

- `link-index-<edition>`: the data of one edition, about 7.5 GB
- `link-index`: `editions.json`, the published editions, newest first

The app reads the two newest editions and lists the linking domains found in only
one of them. Between the first two editions built, about 20% of a typical
website's linking domains differed each way, most likely from sampling, so the app
does not call them new or lost. One lookup downloads about 120 KB, using HTTP range requests.

To publish the first edition, or an older one to compare with, run the workflow
by hand from the Actions tab and enter the edition's name.

## Host your own copy

You need Node.js 22, about 7 GB of memory and 25 GB of free disk. On a 12-core
Apple silicon Mac, a build took 27 minutes plus a 7 GB download and peaked at
5.9 GB of memory. The GitHub Actions workflow has not been run yet, so its time
and disk use on a hosted runner are unknown.

```bash
pnpm install
pnpm link-index:build --out ./link-index-cc-main-2026-oct-nov-dec \
  --edition cc-main-2026-oct-nov-dec
```

Put the files on any host that supports HTTP range requests, such as an R2
bucket with a public domain, in this layout:

```text
<base>/link-index/editions.json                       ["cc-main-2026-oct-nov-dec"]
<base>/link-index-cc-main-2026-oct-nov-dec/manifest.json
<base>/link-index-cc-main-2026-oct-nov-dec/index.bin
<base>/link-index-cc-main-2026-oct-nov-dec/links-0.bin  (and the other parts)
```

Then set `LINK_INDEX_URL` to `<base>`. The list of editions is cached for a day.
The file format is described in `src/shared/link-index-format.ts`.
