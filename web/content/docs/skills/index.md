---
title: "EchoSEO Agent Skills"
description: "Add EchoSEO Agent Skills to Claude Code, Codex, or another AI agent so it can run repeatable SEO workflows on your EchoSEO data."
---

EchoSEO Agent Skills let you hand repeatable SEO workflows to your AI agent.

Run a slash command when you need a site audit, keyword research, clustering, competitor analysis, link prospecting, or project setup. The skill gives your agent the workflow instructions.

You stay in charge of strategy. Your agent uses EchoSEO data and the skill instructions to return a recommendation, plan, or shortlist.

## Set up EchoSEO Agent Skills

1. [Set up EchoSEO MCP](/docs/mcp).
2. [Set up EchoSEO Agent Skills](/docs/skills/setup).

MCP connects your agent to your own copy of EchoSEO. Skills tell your agent which SEO workflow to run.

The skills start with free data: Google's suggestions, linking domains, site audits and, once you connect it, Search Console. When a step needs search volume, backlink URLs or competitor keywords, the agent uses your DataForSEO key if you have one.

## Start here

- [SEO Project Setup](/docs/skills/seo-project-setup): set up a durable project workspace so your agent can reuse goals, context, exports, and preferences across sessions.
- [SEO Coach](/docs/skills/seo-coach): choose the next workflow when you are new to SEO or unsure what to run first.

## Research workflows

- [Keyword Research](/docs/skills/keyword-research): find keywords worth targeting and explain why they fit.
- [Keyword Clustering](/docs/skills/keyword-clustering): turn keyword lists into page groups, content priorities, and cannibalization checks.
- [Competitive Landscape](/docs/skills/competitive-landscape): map who is winning across a market and where your openings are.
- [Competitor Analysis](/docs/skills/competitor-analysis): analyze one competitor and turn the research into strategic takeaways.

## Technical workflows

- [SEO Audit](https://github.com/ventra-rocket/EchoSEO/tree/main/.agents/skills/seo-audit): crawl a site and turn the findings into a short, ordered list of fixes.

## Promotion workflows

- [Link Prospecting](/docs/skills/link-prospecting): find qualified outreach prospects and the angle that makes each one relevant.

## Learn more about skills

EchoSEO uses the same `SKILL.md` pattern supported by modern AI agents. To learn how skills work in your agent, read:

- [Claude Code skills documentation](https://docs.claude.com/en/docs/claude-code/skills)
- [OpenAI Skills documentation](https://help.openai.com/en/articles/20001066-skills-in-chatgpt)

## Read the actual skills

These pages explain what each skill is for. The source instructions live in GitHub:

- [EchoSEO Agent Skills on GitHub](https://github.com/ventra-rocket/EchoSEO/tree/main/.agents/skills)
