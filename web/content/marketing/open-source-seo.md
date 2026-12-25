---
title: Open-source SEO software you control
description: Run EchoSEO yourself, choose your own data sources and keep your data. See what works today, what still costs money and what you take on.
---

SEO software should not decide where your data lives, which data provider you use, or what you lose when a subscription ends.

With open source you run the software yourself, read how it works and change what does not fit. EchoSEO brings that to SEO. It does not make every SEO task free, but it shows you what each part costs and lets you decide.

## What changes when you run it yourself

### You decide where it runs

EchoSEO runs on your own computer, in Docker, or on your own Cloudflare account. Projects, audits and keywords stay in a database you control.

That comes with work. You install it, update it and look after the place it runs.

### You choose the data

Much of EchoSEO runs on open or free data. The site audit is its own crawler. Keyword ideas come from Google's suggestions. Linking domains and domain comparison come from [Common Crawl](https://commoncrawl.org/) and the Chrome UX Report. Search Console adds your own clicks and positions.

Some data has no free source. Search volume, backlink URLs, competitor keywords and Brand Lookup need [DataForSEO](https://dataforseo.com/). Live Google rankings and AI answers need one of a few paid services. You add a key only for what you use, and the service bills you directly.

### You can read and change the code

You can check how a score is worked out, or change a rule that does not suit your site. Open code is not a promise of quality or security. It gives you the chance to look, and you should still review what you run.

## What works today

EchoSEO is an alpha. These parts work with no key:

- A site audit that explains each issue and scans again to see which fixes landed
- Keyword ideas, grouped by what the person wants
- Linking domains, link gap and domain comparison
- An [MCP server with 35 tools](/docs/mcp), and skills that teach an AI agent how to use them

With Search Console connected, which is also free, you get search performance, traffic drops, page briefs and a before and after view of each change.

Rank tracking, the Google Maps rank grid and AI answers are built and need a key. Several of the services behind them have had little use with real accounts so far. The [roadmap](https://github.com/ventra-rocket/EchoSEO/blob/main/docs/project-roadmap.md) says which.

Two things do not exist yet:

- There is no hosted version to sign up for. You install EchoSEO to use it.
- Agents do not write or publish pages by themselves. They read, suggest and leave the decision to you.

## Built on open-seo

EchoSEO is a friendly fork of [open-seo](https://github.com/every-app/open-seo), an MIT project. That team built the base: the DataForSEO connection, the main screens, the MCP server and the first agent skills.

EchoSEO adds the audit that checks its own fixes, the free data sources, the Search Console tools and a full Vietnamese translation. Both copyright notices stay in the license.

If you build SEO software for your own team, you can start the same way: keep the parts that fit and change the rest.

## Does open source mean free?

The code is free. Running it can still cost something:

- On your own computer, nothing.
- On Cloudflare, whatever Cloudflare charges your account.
- For optional data services, whatever they charge you.

The [pricing page](/pricing) lists each service and its price.

## Who it suits

EchoSEO is made for founders, freelancers, small teams and developers who are fine with a terminal and want to own their tools.

If a closed platform already fits your work and your budget, you may not need to switch. Ahrefs and Semrush have far larger databases of their own. Open source is worth it when you care about ownership, about seeing where a number comes from, or about paying only for the data you use.

To start, [install EchoSEO on your machine](/#install), or follow the [Cloudflare guide](https://github.com/ventra-rocket/EchoSEO/blob/main/docs/SELF_HOSTING_CLOUDFLARE.md) to set it up for a team.
