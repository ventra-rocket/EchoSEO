// Pages being improved for a search: list, brief, result, and the traffic drop banner.
export const searchImprovement = {
  "improve.subtitle":
    "Pick a page and a search, see what the page is missing, then check whether the change helped.",
  "improve.start": "Improve",
  "improve.start.aria": "Improve the page for {query}",
  "improve.add.title": "Add a page",
  "improve.add.submit": "Add page",
  "improve.add.error": "Could not add the page",
  "improve.field.page": "Page URL",
  "improve.field.pageExample": "https://example.com/page",
  "improve.field.query": "Search query",
  "improve.field.queryExample": "The search this page should win",
  "improve.list.empty.title": "No pages being improved yet",
  "improve.list.empty.body":
    "Open Search Performance and choose Improve on a query that is close to the top or lost clicks. You can also add a page here.",
  "improve.list.open": "To do",
  "improve.list.changed": "Changed, being measured",
  "improve.status.open": "To do",
  "improve.status.changed": "Changed {date}",
  "improve.back": "All pages",
  "improve.delete": "Remove this page from the list",
  "improve.delete.title": "Remove from the list?",
  "improve.delete.confirm":
    "The brief, note and change date are removed. The page on your site is not touched.",
  "improve.delete.action": "Remove",
  "improve.save.error": "Could not save the change",
  "improve.step.brief": "Read the brief",
  "improve.step.change": "Change the page",
  "improve.step.measure": "Measure",
  "improve.brief.title": "What the page is missing",
  "improve.brief.refresh": "Check again",
  "improve.brief.loading":
    "Reading the page, Search Console and Google suggestions…",
  "improve.brief.unreachable":
    "The page could not be read. It may block automated visits or be down.",
  "improve.brief.passed": "{passed} of {total} checks pass",
  "improve.brief.scoreLabel": "{passed} of {total} checks pass",
  "improve.brief.words":
    "{count, plural, one {# word of text} other {# words of text}}",
  "improve.brief.preview": "How the page may look in Google",
  "improve.brief.noTitle": "No title",
  "improve.brief.noDescription":
    "No description. Google will pick a line from the page.",
  "improve.brief.gscNotConnected":
    "Connect Search Console to also see which searches the page misses.",
  "improve.brief.gscUnavailable":
    "Search Console did not answer, so the lists of searches and competing pages are missing.",
  "improve.brief.missing.title": "Searches the text does not cover",
  "improve.brief.missing.body":
    "Google already shows the page for these, but its text does not contain their words.",
  "improve.brief.competing.title": "Other pages of yours for this search",
  "improve.brief.competing.body":
    "Google also shows these. Consider merging them or linking them to this page.",
  "improve.brief.questions.title": "Questions people search",
  "improve.brief.questions.body":
    "From Google suggestions. Answer the ones that fit the page.",
  "improve.brief.seen":
    "{impressions, plural, one {# impression} other {# impressions}}, position {position, number, ::.0}",
  "improve.check.status": "Page loads",
  "improve.check.status.fail":
    "Google can only rank a page that answers with status 200.",
  "improve.check.redirect": "No redirect",
  "improve.check.redirect.fail":
    "The address redirects. Improve the final page, or link to it directly.",
  "improve.check.noindex": "Indexing allowed",
  "improve.check.noindex.fail":
    "The page tells Google not to index it. Remove that first.",
  "improve.check.canonical": "Canonical points here",
  "improve.check.canonical.fail":
    "The page names another address as the main one, so Google may rank that instead.",
  "improve.check.title": "Title covers the search",
  "improve.check.title.fail":
    "Put the words of the search in the title, near the start.",
  "improve.check.h1": "H1 covers the search",
  "improve.check.h1.fail":
    "Say the topic in the main heading, in the words people search.",
  "improve.check.description": "Description covers the search",
  "improve.check.description.fail":
    "This does not change the ranking, but matching words stand out in the result and win clicks.",
  "improve.check.body": "Text covers the search",
  "improve.check.body.fail":
    "The words of the search are missing from the page text. Add a section that answers it.",
  "improve.check.body.unknown":
    "Too little text in the HTML to tell. The page may build its content with JavaScript.",
  "improve.check.none": "Missing",
  "improve.result.title": "Did it help?",
  "improve.result.intro":
    "When the change is live, enter the date. EchoSEO compares Search Console before and after it.",
  "improve.result.dateLabel": "Date the change went live",
  "improve.result.done": "Mark as changed",
  "improve.result.saveDate": "Save date",
  "improve.result.reopen": "Back to to do",
  "improve.result.notConnected":
    "Search Console is not connected, so the result can't be measured.",
  "improve.result.expired":
    "Search Console no longer has the weeks before this change. It keeps 16 months.",
  "improve.result.waiting":
    "Google needs a full week of data first. Come back on {date}.",
  "improve.result.before": "Before",
  "improve.result.after": "After",
  "improve.result.notShown": "Not shown",
  "improve.result.row.queryPosition": "Position for the search",
  "improve.result.row.queryImpressions": "Impressions for the search",
  "improve.result.row.queryClicks": "Clicks from the search",
  "improve.result.row.pageClicks": "Clicks to the page, all searches",
  "improve.result.row.restClicks": "Clicks to the rest of the site",
  "improve.result.caveat":
    "This compares the same number of weeks before and after. It does not prove the change caused the difference: seasons and Google updates also move the numbers.",
  "improve.verdict.better": "Better than before the change.",
  "improve.verdict.worse": "Worse than before the change.",
  "improve.verdict.mixed":
    "Mixed: one of position and clicks went up, the other down.",
  "improve.verdict.unclear": "No clear difference yet.",
  "improve.verdict.early":
    "{days} days of data so far. A result needs {needed}.",
  "improve.note.label": "Note",
  "improve.note.placeholder": "What you changed, or plan to change",
  "improve.note.save": "Save note",
  "improve.banner.title": "Search clicks dropped",
  "improve.banner":
    "{clicks, number} clicks from Google between {start} and {end}. A usual week has about {usual, number}.",
  "improve.banner.action": "See what dropped",
} as const;
