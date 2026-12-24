// Local SEO: the Google Maps rank grid — trackers, the run heatmap, history,
// competitors and the setup form.
export const localSeo = {
  "nav.localSeo": "Local Rank Grid",
  "localSeo.page.subtitle":
    "See where a business ranks on Google Maps across the area around it",

  "localSeo.action.addBusiness": "Add business",
  "localSeo.action.back": "Back to businesses",
  "localSeo.action.cancel": "Cancel",
  "localSeo.action.create": "Create tracker",
  "localSeo.action.save": "Save changes",
  "localSeo.action.delete": "Delete",
  "localSeo.action.edit": "Edit",
  "localSeo.action.runNow": "Run now",

  "localSeo.list.heading": "Tracked businesses",
  "localSeo.list.empty.title": "No businesses tracked yet",
  "localSeo.list.empty.body":
    "Add a business to see its Google Maps rank at every point of a grid around it, for the keywords customers search.",
  "localSeo.list.keywordCount":
    "{count, plural, one {# keyword} other {# keywords}}",
  "localSeo.list.neverRun": "Not run yet",

  "localSeo.area.summary": "{size}×{size} grid · {span} across",
  "localSeo.unit.km": "Kilometers",
  "localSeo.unit.mi": "Miles",
  "localSeo.unit.kmValue": "{value} km",
  "localSeo.unit.miValue": "{value} mi",

  "localSeo.schedule.manual": "Manual runs only",
  "localSeo.schedule.weekly": "Weekly",
  "localSeo.schedule.monthly": "Monthly",
  "localSeo.skip.plan_required":
    "The last scheduled run was skipped: this workspace's plan does not include it.",
  "localSeo.skip.key_missing":
    "The last scheduled run was skipped: no DataForSEO key is connected.",
  "localSeo.skip.source_missing":
    "The last scheduled run was skipped: no service that searches Google Maps is connected. Set BRIGHTDATA_API_KEY and BRIGHTDATA_SERP_ZONE on the server, or add a DataForSEO key.",
  "localSeo.skip.no_keywords":
    "The last scheduled run was skipped: the tracker has no keywords.",

  "localSeo.run.status.queued": "Queued",
  "localSeo.run.status.running": "Running",
  "localSeo.run.status.completed": "Completed",
  "localSeo.run.status.partial": "Partial",
  "localSeo.run.status.failed": "Failed",
  "localSeo.run.inProgress": "Run in progress",
  "localSeo.run.startedToast":
    "Run started. Points fill in as their searches return.",
  "localSeo.run.startError": "The run could not be started.",
  "localSeo.run.confirmTitle": "Run the grid now?",
  "localSeo.run.confirmBody":
    "This makes {searches} Google Maps searches ({points} points × {keywords} keywords).",
  "localSeo.run.confirmNote":
    "A search that fails is not retried, so nothing is bought twice. Points that fail show as failed in the grid.",
  "localSeo.run.confirmAction": "Run searches",
  "localSeo.run.center": "Center {lat}, {lng}",
  "localSeo.run.depthSame":
    "Each search returned {max, plural, one {# result} other {# results}}. Where the business ranks below the last one, it counts as not found and is left out of the average rank.",
  "localSeo.run.depthRange":
    "Searches returned {min} to {max} results. Where the business ranks below the last one, it counts as not found and is left out of the average rank.",
  "localSeo.error.runActive":
    "A run is in progress for this business. Wait for it to finish.",

  "localSeo.estimate.perRun":
    "Each run: {points} points × {keywords} keywords = {searches} searches.",
  "localSeo.estimate.scheduled":
    "Scheduled runs make the same searches automatically each time they are due.",
  "localSeo.cost.dataforseo": "About {cost} on your DataForSEO account.",
  "localSeo.cost.brightdata":
    "Each search is one request on your Bright Data account. The first {free, number} requests each month are free, then {price} per 1,000.",

  "localSeo.source.brightdata": "Data from Bright Data",
  "localSeo.source.dataforseo": "Data from DataForSEO",
  "localSeo.source.missing.title":
    "Connect a service that searches Google Maps",
  "localSeo.source.missing.body":
    "Running the grid needs one of these. You pay the service directly.",
  "localSeo.source.missing.brightdata":
    "BRIGHTDATA_API_KEY and BRIGHTDATA_SERP_ZONE on the server: {free, number} free requests a month, then {price} per 1,000. Restart the server after setting them.",
  "localSeo.source.missing.dataforseo":
    "A DataForSEO key, added in Settings or set as DATAFORSEO_API_KEY on the server: about {price} per search.",
  "localSeo.source.missing.docs": "Setup guide",

  "localSeo.pointError.provider_error":
    "The search provider could not complete this search.",
  "localSeo.pointError.key_missing":
    "No DataForSEO key is connected, so the run stopped.",
  "localSeo.pointError.auth_failed":
    "DataForSEO refused the key, so the run stopped. Check the key in settings.",
  "localSeo.pointError.insufficient_credits":
    "Out of credits, so the run stopped.",
  "localSeo.pointError.brightdata.key_missing":
    "BRIGHTDATA_API_KEY or BRIGHTDATA_SERP_ZONE is no longer set on the server, so the run stopped.",
  "localSeo.pointError.brightdata.auth_failed":
    "Bright Data refused the key or the zone, so the run stopped. Check BRIGHTDATA_API_KEY and BRIGHTDATA_SERP_ZONE on the server.",
  "localSeo.pointError.brightdata.insufficient_credits":
    "The Bright Data account is suspended or out of funds, so the run stopped. Check its billing page.",
  "localSeo.pointError.cid_missing":
    "Some listings came back without a CID, so it is unknown whether this business is among them.",
  "localSeo.pointError.run_stopped":
    "The run stopped before this search was made.",

  "localSeo.detail.notFound": "This business is not tracked in this project.",
  "localSeo.detail.nextRun": "Next scheduled run: {date}",
  "localSeo.detail.noRuns":
    "Run the grid to see where the business ranks at each of these points.",

  "localSeo.setup.heading": "What each run searches",
  "localSeo.setup.keywords": "Keywords",
  "localSeo.setup.cid": "Google CID",

  "localSeo.stat.averageRank": "Average rank",
  "localSeo.stat.top3": "Top-3 share",
  "localSeo.stat.found": "Points found at",
  "localSeo.stat.foundValue": "{found}/{total}",
  "localSeo.stat.failed": "Failed searches",

  "localSeo.heatmap.heading": "Rank grid",
  "localSeo.heatmap.north": "N",
  "localSeo.heatmap.label": "Rank at each grid point, north at the top",
  "localSeo.legend.top3": "Rank 1–3",
  "localSeo.legend.top10": "Rank 4–10",
  "localSeo.legend.below10": "Rank 11 and below",
  "localSeo.legend.none": "Not found",
  "localSeo.legend.failed": "Search failed",
  "localSeo.legend.center": "Center",
  "localSeo.point.heading": "Selected point",
  "localSeo.cell.position": "Row {row}, column {col}",
  "localSeo.cell.rank": "Rank #{rank}",
  "localSeo.cell.notFound":
    "{count, plural, =0 {No places were returned here} one {Not found: only # result was returned here} other {Not found among the # results returned here}}",
  "localSeo.cell.failed": "search failed",
  "localSeo.cell.pending": "Waiting for the search",
  "localSeo.cell.pickHint":
    "Pick a point in the grid to see its rank and the businesses listed there.",
  "localSeo.cell.offset": "{vertical} {ns}, {horizontal} {ew} of center",
  "localSeo.dir.north": "north",
  "localSeo.dir.south": "south",
  "localSeo.dir.east": "east",
  "localSeo.dir.west": "west",
  "localSeo.listing.sponsored": "Ad",

  "localSeo.competitors.heading": "Competitors listed most often",
  "localSeo.competitors.empty": "No other businesses were listed.",
  "localSeo.competitors.business": "Business",
  "localSeo.competitors.points": "Points",
  "localSeo.competitors.top3": "In top 3",
  "localSeo.competitors.averageRank": "Avg. rank",
  "localSeo.competitors.rating": "Rating",
  "localSeo.competitors.ratingValue": "{rating, number} ★ ({reviews, number})",

  "localSeo.history.heading": "Run history",
  "localSeo.history.empty": "No runs yet",
  "localSeo.history.manual": "Manual",
  "localSeo.history.scheduled": "Scheduled",
  "localSeo.history.progress": "{done}/{total} searches",
  "localSeo.history.average": "avg {rank}",
  "localSeo.history.top3": "top 3: {percent}%",

  "localSeo.delete.title": "Delete this tracker?",
  "localSeo.delete.body":
    "{name} and all of its run history will be deleted. This cannot be undone.",
  "localSeo.delete.doneToast": "Tracker deleted.",
  "localSeo.delete.error": "The tracker could not be deleted.",

  "localSeo.form.createTitle": "Track a business on Google Maps",
  "localSeo.form.editTitle": "Edit tracker",
  "localSeo.form.createdToast": "Tracker created.",
  "localSeo.form.updatedToast": "Tracker updated.",
  "localSeo.form.saveError": "The tracker could not be saved.",
  "localSeo.form.mapsLink": "Google Maps link",
  "localSeo.form.mapsLinkRead": "Fill in",
  "localSeo.form.mapsLinkHint":
    "Paste the business's full Google Maps link to fill in its name, CID and location. Short maps.app.goo.gl links do not carry these.",
  "localSeo.form.mapsLinkRead.done":
    "Filled in what the link contains. Check the fields below.",
  "localSeo.form.mapsLinkUnreadable":
    "That link has no place details. Open the business in Google Maps and copy the full address bar link.",
  "localSeo.form.business.heading": "Business",
  "localSeo.form.businessName": "Business name",
  "localSeo.form.cid": "Google CID (recommended)",
  "localSeo.form.domain": "Website domain",
  "localSeo.form.domainPlaceholder": "example.com",
  "localSeo.form.matchHint":
    "With a CID only that exact listing counts, never a business with a similar name. Without one, the name must match exactly, and the website too when given.",
  "localSeo.form.address": "Address",
  "localSeo.form.area.heading": "Area",
  "localSeo.form.latitude": "Center latitude",
  "localSeo.form.longitude": "Center longitude",
  "localSeo.form.move.label": "Move center by {step}:",
  "localSeo.form.move.north": "North",
  "localSeo.form.move.south": "South",
  "localSeo.form.move.east": "East",
  "localSeo.form.move.west": "West",
  "localSeo.form.gridSize": "Grid",
  "localSeo.form.gridSizeOption": "{size}×{size} ({points} points)",
  "localSeo.form.unit": "Distance unit",
  "localSeo.form.spacing": "Distance between points",
  "localSeo.form.spacingBoth": "points {primary} apart ({secondary})",
  "localSeo.form.country": "Country",
  "localSeo.form.language": "Search language",
  "localSeo.form.keywords": "Keywords, one per line (up to {max})",
  "localSeo.form.tooManyKeywords":
    "A {size}×{size} grid can track up to {max} keywords per run. Remove some keywords or choose a smaller grid.",
  "localSeo.form.schedule": "Schedule",
} as const;
