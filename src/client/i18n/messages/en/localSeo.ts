// Local SEO: the Google Maps rank grid — trackers, the run heatmap, history,
// competitors and the setup form.
export const localSeo = {
  "nav.localSeo": "Local Rank Grid",
  "localSeo.page.subtitle":
    "See where a business ranks on Google Maps across the area around it",

  "localSeo.action.addBusiness": "Add business",
  "localSeo.action.back": "Back to businesses",
  "localSeo.action.cancel": "Cancel",
  "localSeo.action.close": "Close",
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
    "This makes {searches} Google Maps searches ({points} points × {keywords} keywords), about {cost} on your DataForSEO account.",
  "localSeo.run.confirmNote":
    "A search that fails is not retried, so nothing is bought twice. Points that fail show as failed in the grid.",
  "localSeo.run.confirmAction": "Run searches",
  "localSeo.run.center": "Center {lat}, {lng}",
  "localSeo.error.runActive":
    "A run is in progress for this business. Wait for it to finish.",

  "localSeo.estimate.perRun":
    "Each run: {points} points × {keywords} keywords = {searches} searches, about {cost} on your DataForSEO account.",
  "localSeo.estimate.scheduled":
    "Scheduled runs make the same searches automatically each time they are due.",

  "localSeo.pointError.provider_error":
    "The search provider could not complete this search.",
  "localSeo.pointError.key_missing":
    "No DataForSEO key is connected, so the run stopped.",
  "localSeo.pointError.auth_failed":
    "DataForSEO refused the key, so the run stopped. Check the key in settings.",
  "localSeo.pointError.insufficient_credits":
    "Out of credits, so the run stopped.",
  "localSeo.pointError.run_stopped":
    "The run stopped before this search was made.",

  "localSeo.detail.notFound": "This business is not tracked in this project.",
  "localSeo.detail.cid": "CID {cid}",
  "localSeo.detail.nextRun": "Next scheduled run: {date}",
  "localSeo.detail.noRuns":
    "No runs yet. Run the grid to see where the business ranks.",

  "localSeo.stat.averageRank": "Average rank",
  "localSeo.stat.top3": "Top-3 share",
  "localSeo.stat.found": "Found at",
  "localSeo.stat.foundValue": "{found} / {total} points",
  "localSeo.stat.failed": "Failed searches",

  "localSeo.heatmap.label": "Rank at each grid point, north at the top",
  "localSeo.legend.top3": "Rank 1–3",
  "localSeo.legend.top10": "Rank 4–10",
  "localSeo.legend.top20": "Rank 11–20",
  "localSeo.legend.none": "Not found",
  "localSeo.legend.failed": "Search failed",
  "localSeo.legend.center": "Center",
  "localSeo.cell.position": "Row {row}, column {col}",
  "localSeo.cell.rank": "Rank #{rank}",
  "localSeo.cell.notFound": "not in the results",
  "localSeo.cell.notFoundDetail":
    "Not among the {count} listings returned here",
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
  "localSeo.competitors.ratingValue": "{rating} ★ ({reviews})",

  "localSeo.history.heading": "Run history",
  "localSeo.history.empty": "No runs yet.",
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
  "localSeo.form.mapsLink": "Google Maps link (optional)",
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
  "localSeo.form.domain": "Website domain (optional)",
  "localSeo.form.domainPlaceholder": "example.com",
  "localSeo.form.matchHint":
    "With a CID only that exact listing counts, never a business with a similar name. Without one, the name must match exactly, and the website too when given.",
  "localSeo.form.address": "Address (optional)",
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
