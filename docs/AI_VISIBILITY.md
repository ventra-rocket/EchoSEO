# AI visibility sources

Prompt Tracking and Prompt Explorer ask AI engines real questions. No engine
offers that for free, so a self-hosted server needs at least one of these keys.
You pay the service directly, and nothing is asked until you run a prompt or turn
on the weekly check.

| Engine             | `CLORO_API_KEY` | `OPENROUTER_API_KEY` | DataForSEO key |
| ------------------ | :-------------: | :------------------: | :------------: |
| ChatGPT            |       ✅        |          ✅          |       ✅       |
| Gemini             |       ✅        |          ✅          |       ✅       |
| Google AI Overview |       ✅        |          ❌          |       ❌       |
| Google AI Mode     |       ✅        |          ❌          |       ❌       |
| Claude             |       ❌        |          ✅          |       ✅       |
| Perplexity         |       ❌        |          ✅          |       ✅       |

With several keys, each engine uses the first service from left to right that
supports it. Connecting another key can therefore change who is asked, and who
bills you, from the next check on, weekly checks included. Every stored answer
names its service and model.

Hosted mode (`AUTH_MODE=hosted`) ignores `CLORO_API_KEY` and
`OPENROUTER_API_KEY` here, so one workspace cannot spend the operator's balance.

## Which one to choose

**[cloro.dev](https://cloro.dev/pricing)** reads what a signed-out visitor sees
in the app. Use it to know what customers see, and for Google's AI results. One
prompt costs 5 credits on ChatGPT and AI Overview, 4 on Gemini and AI Mode. The
free plan had 500 credits a month in December 2026: five prompts on all four
engines every week. The same key also serves [rank tracking](SELF_HOSTING_DOCKER.md).

**[OpenRouter](https://openrouter.ai/settings/keys)** calls each model's API with
web search. There is no subscription, and an answer usually costs $0.01 to $0.03
(estimated from December 2026 prices). The API's answer can differ from the
app's. To keep it cheap, EchoSEO asks the small model of each family. Gemini
searches with Exa, not Google.

## Reading the numbers

- AI answers vary from one run to the next. Compare several checks before you
  read a change as a trend.
- Google shows an AI Overview only for some searches. When there is none, the
  prompt is marked so and left out of the mention rate.
- A brand counts as mentioned when the answer's words name it. A source link to
  its site counts as cited, not mentioned.
- cloro.dev needs a country and uses the United States when none is chosen. The
  country has no effect on Gemini and Perplexity through OpenRouter. Claude gets
  Vietnam as a time zone, and DataForSEO asks Claude and Perplexity without it.
- Failed answers are not retried, because the service may already have charged
  for them.

Brand Lookup needs DataForSEO: no other service we found has its data about which
prompts mention a brand. Without a DataForSEO key it is not listed in the menu.
