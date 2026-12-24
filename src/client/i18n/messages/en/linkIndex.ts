// Free backlinks and domain overview (Common Crawl web graph + CrUX popularity).
export const linkIndex = {
  "linkIndex.view.label": "Data source",
  "linkIndex.view.free": "Free data",
  "linkIndex.view.paid": "DataForSEO",
  "linkIndex.backlinks.subtitle":
    "Which websites link to a domain, from an open crawl of the web. No API key needed.",
  "linkIndex.backlinks.emptyTitle": "See who links to your website",
  "linkIndex.backlinks.empty":
    "Enter your domain to see who links to it. Add a competitor to find websites that link to them but not to you.",
  "linkIndex.backlinks.submit": "Check links",
  "linkIndex.domain.subtitle":
    "How strong and how visited a domain is, side by side with its competitors. No API key needed.",
  "linkIndex.domain.emptyTitle": "Look up a domain or compare a few",
  "linkIndex.domain.empty":
    "Enter one domain, or several separated by commas, to compare their authority, linking domains and popularity.",
  "linkIndex.domain.submit": "Compare",
  "linkIndex.domain.compareTitle": "Comparison",
  "linkIndex.domain.notFound":
    "No links found in this crawl. New and small websites are often missing.",
  "linkIndex.domain.topLinks": "Strongest domains linking to {domain}",
  "linkIndex.domain.allLinks": "See all linking domains",
  "linkIndex.form.domain": "Your domain",
  "linkIndex.form.domainExample": "example.com",
  "linkIndex.form.competitor": "Competitor domain",
  "linkIndex.form.competitorExample": "competitor.com",
  "linkIndex.form.domains": "Up to {max, number} domains, separated by commas",
  "linkIndex.form.domainsExample": "example.com, competitor.com",
  "linkIndex.form.invalid": "Enter a valid domain such as example.com.",
  "linkIndex.form.tooMany": "Enter at most {max, number} domains.",
  "linkIndex.loading": "Reading the link index…",
  "linkIndex.error": "Couldn't read the link index.",
  "linkIndex.unavailable":
    "The free link index can't be reached right now. Try again later. If you run this server, check LINK_INDEX_URL.",
  "linkIndex.notFoundTitle": "No links to {domain} in this crawl",
  "linkIndex.notFoundBody":
    "The crawl is a sample of the web, so new and small websites are often missing.",
  "linkIndex.notFound":
    "No links to {domain} in this crawl. The crawl is a sample of the web, so new and small websites are often missing.",
  "linkIndex.source":
    "Links: <commoncrawl>Common Crawl</commoncrawl> {period}, {domains, number} domains. Popularity: <crux>Chrome UX Report</crux>. The crawl is a sample of the web, so real numbers are higher. It records which domain links to which, not the page, anchor text or nofollow.",
  "linkIndex.linkingDomains": "Linking domains",
  "linkIndex.authority": "Authority",
  "linkIndex.rank": "World rank by links",
  "linkIndex.previous": "Previous crawl",
  "linkIndex.changeNote":
    "Compared with the {period} crawl. Each crawl visits different pages, so about 1 in 5 linking domains differ for a typical website. Open a domain and check before you treat its link as new or lost.",
  "linkIndex.capped":
    "The list shows the {max, number} strongest linking domains. The total counts all of them.",
  "linkIndex.gapNote":
    "{competitor} has {count, plural, one {# linking domain} other {# linking domains}}. The gap list shows the ones that don't link to you.",
  "linkIndex.gapUnavailable":
    "Your domain has more linking domains than the index lists, so a gap can't be worked out reliably.",
  "linkIndex.list.linking": "Linking domains",
  "linkIndex.list.gained": "Only in latest crawl",
  "linkIndex.list.lost": "Only in previous crawl",
  "linkIndex.list.gap": "Link gap",
  "linkIndex.column.domain": "Domain",
  "linkIndex.filter": "Filter domains",
  "linkIndex.noRows": "No domains here.",
  "linkIndex.lookup": "Check links to {domain}",
  "linkIndex.open": "Open {domain}",
  "linkIndex.export": "Export CSV",
  "linkIndex.popularity.world": "Popularity worldwide",
  "linkIndex.popularity.countries": "Popularity by country",
  "linkIndex.popularity.top": "Top {bucket, number}",
  "linkIndex.popularity.topIn": "Top {bucket, number} in {country}",
  "linkIndex.popularity.more":
    "and {count, plural, one {# more country} other {# more countries}}",
  "linkIndex.popularity.note":
    "Popularity comes from real Chrome visits: Top 10,000 means the site is among the 10,000 most visited. A dash means it is outside the published lists.",
  "linkIndex.audit.free":
    "<link>See linking domains for free</link>, without DataForSEO.",
};
