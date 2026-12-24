/**
 * Google Maps searches through Bright Data's SERP API.
 * Request: https://docs.brightdata.com/products/serp-api/query-parameters/google#maps
 * Response: https://docs.brightdata.com/products/serp-api/fast-serp/maps-search
 */
import { z } from "zod";
import { AppError } from "@/server/lib/errors";
import {
  getOptionalEnvValue,
  getRequiredEnvValue,
} from "@/server/lib/runtime-env";
import {
  rankListings,
  type LocalListing,
  type MapsSearchInput,
} from "@/server/lib/seo-data/local-listings";
import { cidFromFeatureId } from "@/shared/local-seo-maps-link";

const REQUEST_URL = "https://ub.api.brightdata.com/request";
// Shorter than the 3-minute workflow step that waits for it, so one slow search
// fails its own point instead of the whole batch.
const SEARCH_TIMEOUT_MS = 120_000;

/** The API needs the name of a SERP zone, and Bright Data defines no default. */
export async function isBrightDataConfigured(): Promise<boolean> {
  return Boolean(
    (await getOptionalEnvValue("BRIGHTDATA_API_KEY")) &&
    (await getOptionalEnvValue("BRIGHTDATA_SERP_ZONE")),
  );
}

function mapsSearchUrl(input: MapsSearchInput) {
  const params = new URLSearchParams({
    hl: input.languageCode,
    // The app labels the United Kingdom "UK"; its ISO code is GB.
    gl: (input.countryCode === "UK" ? "GB" : input.countryCode).toLowerCase(),
    brd_json: "1",
  });
  // Bright Data documents no device setting for Maps, so none is sent.
  return `https://www.google.com/maps/search/${encodeURIComponent(input.keyword)}/@${input.coordinate}?${params.toString()}`;
}

/**
 * The failure a response reports, or null. A request refused up front (bad key,
 * unknown zone) has a real error status. Once accepted, the outer status is 200
 * and the `x-brd-*` headers carry the search's own outcome.
 */
function searchFailure(response: Response, body: string): AppError | null {
  const { headers } = response;
  const code = headers.get("x-brd-error-code") ?? headers.get("x-brd-err-code");
  const message = headers.get("x-brd-error") ?? headers.get("x-brd-err-msg");
  const status = response.ok
    ? Number(headers.get("x-brd-status-code")) || response.status
    : response.status;
  if (status < 400 && !code && !message) return null;

  const reason = message || body.trim().slice(0, 200) || "no reason given";
  const text = `Bright Data HTTP ${status}${code ? ` (${code})` : ""}: ${reason}`;
  const details = { provider: "brightdata", httpStatus: String(status) };
  // An account whose balance went negative is suspended.
  if (
    status === 402 ||
    code === "client_10020" ||
    /account is suspended/i.test(reason)
  ) {
    return new AppError("INSUFFICIENT_CREDITS", text, details);
  }
  // A 401 or 403 inside an accepted request is Google's answer to one search,
  // while 407 and a zone of another product fail every search.
  if (
    response.status === 401 ||
    response.status === 403 ||
    status === 407 ||
    code === "client_10090"
  ) {
    return new AppError("DATA_SOURCE_REJECTED", text, details);
  }
  return new AppError(
    status === 429 ? "RATE_LIMITED" : "UPSTREAM_UNAVAILABLE",
    text,
    details,
  );
}

const optionalText = z.string().nullish().catch(null);
const optionalNumber = z.number().nullish().catch(null);

const placeSchema = z.object({
  title: optionalText,
  address: optionalText,
  link: optionalText,
  map_link: optionalText,
  map_id: optionalText,
  map_id_encoded: optionalText,
  rating: optionalNumber,
  reviews_cnt: optionalNumber,
  // Documented on local pack rows. The Maps schema lists no ad marker.
  sponsored: z.boolean().nullish().catch(null),
});

const responseSchema = z.object({ organic: z.array(placeSchema) });

/** Google can wrap a website in its own redirect, which names no domain. */
function websiteOf(link: string | null | undefined) {
  if (!link || /^https?:\/\/(www\.)?google\.[a-z.]+\/(goto|url)\b/i.test(link))
    return null;
  return link;
}

function toListing(place: z.infer<typeof placeSchema>) {
  const title = place.title || place.address || place.map_id;
  // Skipping the row would move every place below it up one rank.
  if (!title) throw unusableResponse("a place without a name or an ID");
  return {
    title,
    // `map_id` is Google's feature ID, and `map_link` repeats it.
    cid: cidFromFeatureId(`${place.map_id ?? ""} ${place.map_link ?? ""}`),
    placeId: place.map_id_encoded || null,
    domain: websiteOf(place.link),
    address: place.address || null,
    rating: place.rating ?? null,
    reviews: place.reviews_cnt ?? null,
    sponsored: place.sponsored === true,
  };
}

function unusableResponse(what: string) {
  return new AppError(
    "UPSTREAM_UNAVAILABLE",
    `Bright Data returned ${what} for a Maps search`,
    { provider: "brightdata" },
  );
}

/**
 * Searches once. A failed request may already be charged, so it is not
 * repeated. The number of places is whatever Google returned: the API has no
 * depth setting for Maps.
 */
export async function fetchBrightDataMapsListings(
  input: MapsSearchInput,
): Promise<LocalListing[]> {
  const apiKey = await getRequiredEnvValue("BRIGHTDATA_API_KEY");
  const zone = await getRequiredEnvValue("BRIGHTDATA_SERP_ZONE");
  let response: Response;
  let body: string;
  try {
    response = await fetch(REQUEST_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        zone,
        url: mapsSearchUrl(input),
        format: "raw",
        data_format: "parsed_light",
      }),
      signal: AbortSignal.timeout(SEARCH_TIMEOUT_MS),
    });
    body = await response.text();
  } catch (error) {
    throw new AppError(
      "UPSTREAM_UNAVAILABLE",
      `Bright Data request failed: ${error instanceof Error ? error.message : String(error)}`,
      { provider: "brightdata" },
    );
  }

  const failure = searchFailure(response, body);
  if (failure) throw failure;

  let json: unknown;
  try {
    json = JSON.parse(body);
  } catch {
    throw unusableResponse("a page instead of parsed results");
  }
  const parsed = responseSchema.safeParse(json);
  if (!parsed.success) throw unusableResponse("no list of places");
  return rankListings(parsed.data.organic.map(toListing));
}
