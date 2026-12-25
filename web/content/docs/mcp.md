---
title: "Set up EchoSEO MCP"
description: "Connect your own EchoSEO to Claude, Codex, Cursor and other AI clients."
---

EchoSEO has an MCP server built in. It runs wherever your copy of EchoSEO runs, so there is nothing else to install and no shared address to connect to.

If you do not have EchoSEO yet, [install it first](/#install).

## Find your address

The MCP address is the address you open in the browser, with `/mcp` at the end.

For a local install or Docker with the default port:

```txt
http://localhost:3001/mcp
```

For your own Cloudflare deployment:

```txt
https://YOUR_WORKER_HOSTNAME/mcp
```

The examples below use the local address. Replace it if yours is different, and keep EchoSEO running while you use it.

## Sign-in

- **Local install and Docker** run with `AUTH_MODE=local_noauth`. There is no login and no token. The client connects as the local admin. Do not put this address on the internet without your own login in front of it, because anyone who reaches it has full access.
- **Cloudflare** runs with `AUTH_MODE=cloudflare_access`. Turn on Managed OAuth for your Access application first, as described in the [Cloudflare guide](https://github.com/ventra-rocket/EchoSEO/blob/main/docs/SELF_HOSTING_CLOUDFLARE.md#connect-the-mcp-server-through-cloudflare-access). Your client then opens a sign-in page the first time.

## Claude Code

User scope makes EchoSEO available in all your projects. Use `--scope local` for the current one only.

```bash
claude mcp add --transport http --scope user echoseo http://localhost:3001/mcp
```

Check it with `claude mcp list`.

## Codex

```bash
codex mcp add echoseo --url http://localhost:3001/mcp
```

In the Codex app, open Settings, then Integrations & MCP, add your own server and paste the same address.

## Cursor

Open Cursor's MCP settings, add a new server, and put this in `mcp.json`:

```json
{
  "mcpServers": {
    "echoseo": {
      "url": "http://localhost:3001/mcp"
    }
  }
}
```

## Claude Desktop and Claude on the web

Custom connectors [connect from Anthropic's servers](https://support.claude.com/en/articles/11176164-use-connectors-to-extend-claude-s-capabilities), not from your computer, so they cannot reach `localhost`. They work with a Cloudflare deployment:

1. Open Settings, then Connectors.
2. Click Add custom connector.
3. Paste `https://YOUR_WORKER_HOSTNAME/mcp` and sign in when asked.

For a copy on your own machine, use Claude Code instead.

## Other clients

Any client that supports remote MCP servers over streamable HTTP can connect with the same address. The server answers POST requests and does not offer an SSE stream.

## Available tools

There are 35 tools. What you can use depends on what you have connected.

**No key needed**

- Run a site audit, follow its progress, and read its issues and pages.
- Get keyword ideas from Google's suggestions.
- See which domains link to a site, with its authority and popularity.
- List, save, tag and remove saved keywords.
- List and archive projects, and list or delete audits.

**With Search Console connected**

- Read clicks, impressions, CTR and position.
- Inspect the index status of up to 10 URLs at a time.
- Find pages and queries that lost traffic.
- Get a brief of what a page is missing for a search.
- Compare a page before and after a change.

**From checks you ran in the app**

- Read rank tracking positions and their history.
- Read mentions in AI answers and Google Maps rank grids.

**With DataForSEO**

- Get search volume, difficulty and related keywords.
- Get a domain's traffic estimate, ranking keywords and competitors.
- Get backlink URLs, anchors and spam signals.
- Look up local businesses, local results and their questions.

Live Google results work with a cloro.dev or a DataForSEO key. The [MCP feature page](/features/mcp) lists every tool by name.

Some tools change data in EchoSEO: they start a crawl, save or remove keywords, delete an audit or archive a project. None of them can change your website.

## After you connect

Ask your agent to list your EchoSEO projects. If you see them, it works.

Then [add the EchoSEO skills](/docs/skills/setup). MCP gives your agent the data. Skills are separate `SKILL.md` files that tell it how to do one SEO job well. If you are not sure where to start, use [SEO coach](/docs/skills/seo-coach).

## Troubleshooting

**The client cannot connect.** Open the address without `/mcp` in your browser. If the page does not load, EchoSEO is not running or uses another port. The address must end in `/mcp`.

**The browser says 405 when you open `/mcp`.** That is normal. The address answers MCP clients, not browsers.

**Cloudflare signs you in but shows no tools.** Managed OAuth is off, or your client's redirect address is not allowed. See the [Cloudflare guide](https://github.com/ventra-rocket/EchoSEO/blob/main/docs/SELF_HOSTING_CLOUDFLARE.md#connect-the-mcp-server-through-cloudflare-access).

**The agent cannot find a project.** Ask it to list EchoSEO projects first and use the ID it gets back. Projects are created in the app, not over MCP.

**A tool asks for a key.** That tool needs a paid source. The [pricing page](/pricing) shows which service adds what.
