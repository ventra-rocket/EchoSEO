// Which service asks the AI engines, what it costs, and how to connect one.
// Shared by Prompt Tracking and Prompt Explorer.
export const aiSource = {
  "aiSource.label.cloro": "cloro.dev: what the app shows",
  "aiSource.label.openrouter": "OpenRouter: the model's API",
  "aiSource.label.dataforseo": "DataForSEO: the model's API",
  "aiSource.label.none": "Not connected",
  "aiSource.cost.cloro":
    "cloro.dev: {answers, plural, one {# answer} other {# answers}}, {credits, number} credits.",
  "aiSource.cost.openrouter":
    "OpenRouter: {answers, plural, one {# answer} other {# answers}}, usually {low} to {high}.",
  "aiSource.cost.dataforseo":
    "DataForSEO: {answers, plural, one {# answer} other {# answers}}. The price depends on the model and the answer's length.",
  "aiSource.missing.title": "Connect a service that asks the AI engines",
  "aiSource.missing.body":
    "EchoSEO has no free way to read AI answers. Set one of these keys on the server and restart it. You pay the service directly.",
  "aiSource.missing.openrouter":
    "OPENROUTER_API_KEY: ChatGPT, Claude, Gemini and Perplexity through their APIs. No subscription, usually {low} to {high} per answer.",
  "aiSource.missing.cloro":
    "CLORO_API_KEY: ChatGPT, Gemini, Google AI Overview and Google AI Mode as visitors see them. The free plan has a small monthly credit.",
  "aiSource.missing.dataforseo": "You can also use a DataForSEO key.",
  "aiSource.missing.docs": "Setup guide",
} as const;
