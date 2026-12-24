// AI visibility (prompt tracking): brand/competitor setup, tracked prompts,
// runs and the schedule, results views and the answer drawer.
export const aiVisibility = {
  "nav.aiVisibility": "Prompt Tracking",

  // Page (AiVisibilityPage.tsx)
  "aiVisibility.page.subtitle":
    "Track how often AI engines like ChatGPT, Gemini and Perplexity mention your brand when asked the prompts your customers ask.",
  "aiVisibility.page.loadError": "Could not load prompt tracking.",
  "aiVisibility.page.paidGate.description":
    "Track a list of prompts across four AI engines every week and see how often each one names your brand, which competitors it names instead, and which sites it cites.",
  "aiVisibility.page.paidGate.prompts.title": "Your prompts, every week",
  "aiVisibility.page.paidGate.prompts.body":
    "Ask the same questions on a schedule and see the mention rate move.",
  "aiVisibility.page.paidGate.competitors.title": "Competitor share",
  "aiVisibility.page.paidGate.competitors.body":
    "See which brands the answers name and how your share compares.",
  "aiVisibility.page.paidGate.citations.title": "Cited sources",
  "aiVisibility.page.paidGate.citations.body":
    "Find the domains AI engines cite most, including your own pages.",

  // Run controls and status (RunControls.tsx)
  "aiVisibility.run.button": "Run check",
  "aiVisibility.run.running": "Checking…",
  "aiVisibility.run.started": "Check started. Answers appear as they arrive.",
  "aiVisibility.run.alreadyRunning": "A check is already running.",
  "aiVisibility.run.errorDefault": "Could not start the check.",
  "aiVisibility.run.status.queued": "Queued",
  "aiVisibility.run.status.running": "Running",
  "aiVisibility.run.status.completed": "Completed",
  "aiVisibility.run.status.partial": "Some answers failed",
  "aiVisibility.run.status.failed": "Failed",
  "aiVisibility.run.latest": "Latest check",
  "aiVisibility.run.never": "No checks yet",
  "aiVisibility.run.trigger.scheduled": "On schedule, {date}",
  "aiVisibility.run.trigger.manual": "Run by hand, {date}",
  "aiVisibility.run.schedule": "Weekly check",
  "aiVisibility.run.schedule.on": "On",
  "aiVisibility.run.schedule.off": "Off",
  "aiVisibility.run.schedule.next": "Next on {date}",
  "aiVisibility.run.skip.no_prompts":
    "The last scheduled check was skipped: no prompts.",
  "aiVisibility.run.skip.plan_required":
    "The last scheduled check was skipped: a paid plan is required.",
  "aiVisibility.run.skip.key_missing":
    "The last scheduled check was skipped: no connected service can ask the chosen engines.",

  // Credit warning (RunControls.tsx)
  "aiVisibility.confirm.title": "Run a check now?",
  "aiVisibility.confirm.body":
    "This asks {answers, plural, one {# answer} other {# answers}} ({prompts, plural, one {# prompt} other {# prompts}} × {engines, plural, one {# engine} other {# engines}}).",
  "aiVisibility.confirm.credits":
    "You pay the services below. Failed answers are not retried automatically.",
  "aiVisibility.confirm.run": "Run check",
  "aiVisibility.confirm.cancel": "Cancel",

  // Settings (TrackerSettingsForm.tsx)
  "aiVisibility.settings.title": "Brand and engines",
  "aiVisibility.settings.setupTitle": "Set up prompt tracking",
  "aiVisibility.settings.setupBody":
    "Tell us the brand to look for and the competitors to compare with. Nothing is charged until you run a check or turn on the weekly schedule.",
  "aiVisibility.settings.brandName": "Brand name",
  "aiVisibility.settings.brandDomain": "Brand domain",
  "aiVisibility.settings.aliases": "Other names (comma-separated)",
  "aiVisibility.settings.aliasesHint":
    "Spellings the answers may use, e.g. a short name or the Vietnamese name.",
  "aiVisibility.settings.competitors": "Competitors",
  "aiVisibility.settings.competitorName": "Name",
  "aiVisibility.settings.competitorDomain": "Domain",
  "aiVisibility.settings.competitorAliases": "Other names",
  "aiVisibility.settings.addCompetitor": "Add competitor",
  "aiVisibility.settings.removeCompetitor": "Remove competitor",
  "aiVisibility.settings.competitorLimit": "Up to {max, number} competitors.",
  "aiVisibility.settings.engines": "Engines",
  "aiVisibility.settings.country": "Web search country",
  "aiVisibility.settings.countryAny": "Engine default",
  "aiVisibility.settings.countryHint":
    "cloro.dev always needs a country and uses the United States when none is chosen.",
  "aiVisibility.settings.schedule": "Run a check every week",
  "aiVisibility.settings.scheduleHint":
    "Each weekly check asks every prompt on every connected engine you selected: {answers, plural, one {# paid answer} other {# paid answers}} with the current prompts.",
  "aiVisibility.settings.save": "Save",
  "aiVisibility.settings.saved": "Settings saved.",
  "aiVisibility.settings.saveError": "Could not save the settings.",
  "aiVisibility.settings.validation":
    "Enter a brand name, a valid domain, at least one engine, and a name and valid domain for each competitor.",
  "aiVisibility.settings.edit": "Edit settings",

  // Prompts (PromptsCard.tsx, PromptDialogs.tsx)
  "aiVisibility.prompts.title": "Tracked prompts",
  "aiVisibility.prompts.count": "{count, number} of {max, number} prompts",
  "aiVisibility.prompts.remaining":
    "{count, plural, one {You can add # more prompt.} other {You can add # more prompts.}}",
  "aiVisibility.prompts.addLabel": "Prompts, one per line",
  "aiVisibility.prompts.addPlaceholder":
    "best CRM for small businesses\nwhich project management tool should I use",
  "aiVisibility.prompts.topic": "Topic (optional)",
  "aiVisibility.prompts.add": "Add prompts",
  "aiVisibility.prompts.added":
    "{added, plural, one {# prompt added} other {# prompts added}}{skipped, plural, =0 {} other {, # already tracked}}.",
  "aiVisibility.prompts.addError": "Could not add the prompts.",
  "aiVisibility.prompts.empty":
    "Add the questions your customers ask an AI assistant.",
  "aiVisibility.prompts.empty.title": "No prompts yet",
  "aiVisibility.prompts.filter.all": "All",
  "aiVisibility.prompts.filter.branded": "Branded",
  "aiVisibility.prompts.filter.nonBranded": "Non-branded",
  "aiVisibility.prompts.filter.none": "No tracked prompt matches this filter.",
  "aiVisibility.prompts.filter.label": "Filter prompts",
  "aiVisibility.prompts.col.prompt": "Prompt",
  "aiVisibility.prompts.col.overall": "Mention rate",
  "aiVisibility.prompts.col.competitors": "Competitors named",
  "aiVisibility.prompts.col.actions": "Actions",
  "aiVisibility.prompts.branded": "Branded",
  "aiVisibility.prompts.actionsFor": "Actions for {prompt}",
  "aiVisibility.prompts.edit": "Edit",
  "aiVisibility.prompts.remove": "Remove",
  "aiVisibility.prompts.removeConfirm":
    "Its past answers stay in earlier checks.",
  "aiVisibility.prompts.removed": "Prompt removed.",
  "aiVisibility.prompts.removeTitle": "Stop tracking this prompt?",
  "aiVisibility.prompts.updated": "Prompt updated.",
  "aiVisibility.prompts.updateError": "Could not update the prompt.",
  "aiVisibility.prompts.editTitle": "Edit prompt",
  "aiVisibility.prompts.editTextHint":
    "Changing the text starts a new prompt; past answers stay with the old text.",
  "aiVisibility.prompts.save": "Save",
  "aiVisibility.prompts.cancel": "Cancel",
  "aiVisibility.prompts.cell.mentioned": "Mentioned in the latest answer",
  "aiVisibility.prompts.cell.notMentioned":
    "Not mentioned in the latest answer",
  "aiVisibility.prompts.cell.failed": "The latest answer failed",
  "aiVisibility.prompts.cell.notShown": "Google showed no AI Overview",
  "aiVisibility.prompts.cell.pending": "Waiting for the answer",
  "aiVisibility.prompts.cell.none": "Not asked yet",
  "aiVisibility.prompts.openAnswers": "Show answers for {prompt}",

  // Results (ResultsPanels.tsx)
  "aiVisibility.results.overall": "Brand mention rate",
  "aiVisibility.results.overallHint":
    "{mentioned, number} of {completed, number} answers over the last {runs, plural, one {# check} other {# checks}}",
  "aiVisibility.results.noData": "No answers yet",
  "aiVisibility.results.trend": "Mention rate by check",
  "aiVisibility.results.trendEmpty":
    "The trend appears after the first check finishes.",
  "aiVisibility.results.trendAll": "All engines",
  "aiVisibility.results.share": "Share of mentions",
  "aiVisibility.results.shareHint":
    "Answers that name each brand, as a share of all brand mentions.",
  "aiVisibility.results.shareCompared":
    "{count, plural, =0 {No competitors to compare with} one {Against # competitor} other {Against # competitors}}",
  "aiVisibility.results.shareEmpty": "No brand has been mentioned yet.",
  "aiVisibility.results.shareYou": "You",
  "aiVisibility.results.shareAnswers":
    "{count, plural, one {# answer} other {# answers}}",
  "aiVisibility.results.cited": "Most cited domains",
  "aiVisibility.results.citedHint":
    "Sites the answers link to, by how many answers link to them.",
  "aiVisibility.results.citedEmpty": "No citations yet.",
  "aiVisibility.results.citedOwn": "Your site",
  "aiVisibility.results.citedCompetitor": "Competitor: {name}",

  // Answer drawer (AnswerDrawer.tsx)
  "aiVisibility.answers.title": "Answers",
  "aiVisibility.answers.loadError": "Could not load the answers.",
  "aiVisibility.answers.empty": "No answers for this prompt yet.",
  "aiVisibility.answers.checkedAt": "Check of {date}",
  "aiVisibility.answers.failed":
    "This engine did not return an answer for this check.",
  "aiVisibility.answers.notShown":
    "Google showed no AI Overview for this prompt. It does not count toward the mention rate.",
  "aiVisibility.answers.pending": "Waiting for this answer…",
  "aiVisibility.answers.emptyAnswer": "The engine returned an empty answer.",
  "aiVisibility.answers.brands": "Brands",
  "aiVisibility.answers.mentioned": "mentioned",
  "aiVisibility.answers.notMentioned": "not mentioned",
  "aiVisibility.answers.cited": "cited",
  "aiVisibility.answers.sources": "Cited sources",
} as const;
