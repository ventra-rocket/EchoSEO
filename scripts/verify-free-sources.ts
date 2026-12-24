/**
 * Checks the data sources that replace DataForSEO against the real providers,
 * through the app's own adapters. `--help` prints the options.
 */
import process from "node:process";
import { parseArgs } from "node:util";
import { fetchSuggestions } from "@/server/features/keyword-ideas/autocomplete";
import { buildIdeaQueries } from "@/server/features/keyword-ideas/ideaQueries";
import {
  isSuspiciousSerp,
  MIN_DOMAINS_TO_COMPARE,
} from "@/server/features/rank-tracking/suspectSerp";
import { fetchBrightDataMapsListings } from "@/server/lib/brightdata/maps";
import { fetchCloroAnswer } from "@/server/lib/cloro/ai-answer";
import { fetchCloroRankCheck } from "@/server/lib/cloro/serp";
import { fetchOpenRouterAnswer } from "@/server/lib/openrouter-answer";
import { fetchCruxPageVitals } from "@/server/lib/psi/crux";
import { fetchPsiLighthouse } from "@/server/lib/psi/lighthouse";
import { getRequiredEnvValue } from "@/server/lib/runtime-env";
import * as aiSource from "@/shared/ai-answer-source";
import * as localSeo from "@/shared/local-seo";
import {
  CLORO_FIRST_PAGE_CREDITS,
  estimateRankCheckCredits,
} from "@/shared/rank-tracking";
import {
  PROMPT_EXPLORER_MODELS,
  type PromptExplorerModel,
} from "@/types/schemas/ai-search";
import {
  askEngines,
  type Check,
  confirmSpending,
  errorText,
  lastResponse,
  loadKeys,
  type Outcome,
  print,
  Sender,
  watchResponses,
  withRefusal,
} from "./verify-free-sources-runtime";

type Source = {
  name: string;
  /** Variables it needs. */
  keys: string[];
  paid: boolean;
  usage: string;
  run: () => Promise<Check[]>;
};

// Shopping, local and informational searches.
const KEYWORDS = [
  "mua điện thoại iphone, giày chạy bộ nam, máy lọc không khí, nồi chiên không dầu",
  "laptop sinh viên giá rẻ, tủ lạnh inverter, kem chống nắng cho da dầu",
  "nha khoa quận 1, quán cà phê đà lạt, sửa điện thoại hà nội, khách sạn đà nẵng",
  "phòng khám da liễu tphcm, thuê xe máy đà nẵng",
  "cách nấu phở bò, cách tính thuế thu nhập cá nhân, triệu chứng sốt xuất huyết",
  "seo là gì, lịch sử thành phố huế, cách trồng rau trong thùng xốp",
  "học tiếng anh cho người mới bắt đầu",
].flatMap((line) => line.split(", "));
const READS = KEYWORDS.length * 2;
const MIN_STABLE_SHARE = 0.9;

const MAPS_KEYWORDS =
  "quán cà phê, nha khoa, nhà thuốc, phòng gym, tiệm sửa xe máy".split(", ");
const HCMC_POINTS = [
  { area: "Bến Thành", latitude: 10.7725, longitude: 106.698 },
  { area: "Phú Mỹ Hưng", latitude: 10.7295, longitude: 106.7215 },
  { area: "Tân Bình", latitude: 10.8016, longitude: 106.6525 },
  { area: "Gò Vấp", latitude: 10.8387, longitude: 106.6653 },
  { area: "Thủ Đức", latitude: 10.8494, longitude: 106.7537 },
];
const MAPS_SEARCHES = MAPS_KEYWORDS.flatMap((keyword) =>
  HCMC_POINTS.map((point) => ({ keyword, point })),
);

const TEST_PAGE = "https://vnexpress.net/";
const PSI_KEY = "GOOGLE_PSI_API_KEY";
const SUGGEST_QUERIES = buildIdeaQueries("cà phê", "vi", "starters");

const cloroSources = aiSource.assignAiEngineSources(new Set(["cloro"]));
const cloroEngines = PROMPT_EXPLORER_MODELS.filter((e) => cloroSources[e]);
const openRouterSources = aiSource.assignAiEngineSources(
  new Set(["openrouter"]),
);
const openRouterEngines = PROMPT_EXPLORER_MODELS.filter(
  (engine) => openRouterSources[engine],
);

function cloroAnswerCredits(engines: PromptExplorerModel[]) {
  return aiSource
    .estimateAiSourceUsage(engines, cloroSources, 1)
    .reduce((sum, row) => sum + row.credits, 0);
}

function describeRead(outcome: Outcome<string[]> | null) {
  if (!outcome) return "not sent";
  if ("error" in outcome) return `failed: ${outcome.error}`;
  return outcome.value.join(", ") || "no organic results";
}

async function checkCloro(): Promise<Check[]> {
  const sender = new Sender(5);
  const readTopDomains = async (keyword: string) => {
    const result = await fetchCloroRankCheck({
      keyword,
      keywordId: keyword,
      locationCode: 2704, // Vietnam
      languageCode: "vi",
      device: "desktop",
      depth: 10,
      targetDomain: "example.com",
    });
    return result.topDomains;
  };
  const first = await sender.send(KEYWORDS, readTopDomains);
  const second = await sender.send(KEYWORDS, readTopDomains);

  let stable = 0;
  let filled = 0;
  KEYWORDS.forEach((keyword, index) => {
    const reads = [first[index], second[index]];
    if (!reads[0]) return;
    const [a, b] = reads.map((read) =>
      read && "value" in read ? read.value : [],
    );
    filled += [a, b].filter((domains) => domains.length > 0).length;
    // The app's rule never doubts a short list; here it proves nothing either.
    const comparable = Math.min(a.length, b.length) >= MIN_DOMAINS_TO_COMPARE;
    const same = comparable && !isSuspiciousSerp(b, [a]);
    if (same) stable++;
    const shared = a.filter((domain) => b.includes(domain)).length;
    const verdict = same ? "same page" : "DIFFERENT PAGE";
    print(
      `  ${keyword}: ${comparable ? `${shared} shared sites, ${verdict}` : "not enough sites to compare"}`,
    );
    print(`    read 1: ${describeRead(reads[0])}`);
    print(`    read 2: ${describeRead(reads[1])}`);
  });

  const answers = await askEngines(
    cloroEngines,
    sender,
    fetchCloroAnswer,
    (engine) => `${cloroAnswerCredits([engine])} credits at list price`,
  );
  const checks = [
    {
      name: "organic results",
      pass: filled === READS,
      detail: `${filled} of ${READS} reads returned them`,
    },
    {
      name: "stable results",
      pass: stable >= KEYWORDS.length * MIN_STABLE_SHARE,
      detail: `${stable} of ${KEYWORDS.length} keywords kept at least half of their sites (needs ${MIN_STABLE_SHARE * 100}%)`,
    },
    ...answers,
  ];
  return withRefusal(checks, sender);
}

async function checkBrightData(): Promise<Check[]> {
  // The zoom the app gives a 5x5 grid with 2 km between points.
  const grid = { gridSize: 5, spacingKm: 2 };
  const zoom = localSeo.localGridZoom(grid, HCMC_POINTS[0].latitude);
  const sender = new Sender(localSeo.LOCAL_SEARCH_CONCURRENCY);
  const outcomes = await sender.send(MAPS_SEARCHES, ({ keyword, point }) =>
    fetchBrightDataMapsListings({
      keyword,
      coordinate: localSeo.localPointCoordinate(point, zoom),
      languageCode: "vi",
      countryCode: "VN",
    }),
  );

  let full = 0;
  MAPS_SEARCHES.forEach(({ keyword, point }, index) => {
    const outcome = outcomes[index];
    if (!outcome) return;
    const label = `  ${keyword} @ ${point.area}`;
    if ("error" in outcome) return print(`${label}: failed: ${outcome.error}`);
    const places = outcome.value;
    if (places.length >= localSeo.LOCAL_RANK_DEPTH) full++;
    const withCid = places.filter((place) => place.cid).length;
    const withPlaceId = places.filter((place) => place.placeId).length;
    const sponsored = places.filter((place) => place.sponsored).length;
    print(
      `${label}: ${places.length} places, ${withCid} with CID, ${withPlaceId} with place ID, ${sponsored} sponsored`,
    );
  });
  const check = {
    name: `${localSeo.LOCAL_RANK_DEPTH} places per point`,
    pass: full === MAPS_SEARCHES.length,
    detail: `${full} of ${MAPS_SEARCHES.length} searches returned that many`,
  };
  return withRefusal([check], sender);
}

async function checkOpenRouter(): Promise<Check[]> {
  // One at a time, so each reported price belongs to the answer just read.
  const sender = new Sender(1);
  const checks = await askEngines(
    openRouterEngines,
    sender,
    fetchOpenRouterAnswer,
    () => {
      const cost = lastResponse.openRouterCost;
      return cost === undefined ? "cost not reported" : `$${cost.toFixed(4)}`;
    },
  );
  return withRefusal(checks, sender);
}

async function checkGoogle(
  name: string,
  read: (apiKey: string) => Promise<Omit<Check, "name">>,
): Promise<Check[]> {
  try {
    return [{ name, ...(await read(await getRequiredEnvValue(PSI_KEY))) }];
  } catch (error) {
    const { googleReason } = lastResponse;
    const reason = googleReason ? `. Google says: ${googleReason}` : "";
    return [{ name, pass: false, detail: `${errorText(error)}${reason}` }];
  }
}

const checkPsi = () =>
  checkGoogle("Lighthouse scores", async (apiKey) => {
    const page = { url: TEST_PAGE, strategy: "mobile" } as const;
    const scores = Object.entries(
      (await fetchPsiLighthouse(page, apiKey)).scores,
    );
    return {
      pass: scores.every(([, score]) => score !== null),
      detail: `${TEST_PAGE} ${scores.map(([key, score]) => `${key} ${score ?? "missing"}`).join(", ")}`,
    };
  });

const checkCrux = () =>
  checkGoogle("field vitals", async (apiKey) => {
    const vitals = await fetchCruxPageVitals(TEST_PAGE, apiKey);
    return {
      pass: vitals !== null,
      detail: vitals
        ? `${TEST_PAGE} LCP ${vitals.lcpMs} ms, CLS ${vitals.cls}, INP ${vitals.inpMs} ms, TTFB ${vitals.ttfbMs} ms`
        : `Chrome has no complete phone data for ${TEST_PAGE}`,
    };
  });

async function checkAutocomplete(): Promise<Check[]> {
  const market = { country: "VN", languageCode: "vi" };
  const { keywords, failed } = await fetchSuggestions(
    SUGGEST_QUERIES,
    market,
    async () => {},
  );
  print(`  ${keywords.slice(0, 8).join(", ")}`);
  print(
    "  This only proves that Google answers this network. Cloudflare's addresses can still be blocked.",
  );
  const detail = `${keywords.length} suggestions, ${failed} of ${SUGGEST_QUERIES.length} lookups failed`;
  const pass = failed === 0 && keywords.length > 0;
  return [{ name: "suggestions", pass, detail }];
}

function buildSources(): Source[] {
  const readCredits = READS * CLORO_FIRST_PAGE_CREDITS;
  const credits = readCredits + cloroAnswerCredits(cloroEngines);
  const reads = estimateRankCheckCredits(READS, "desktop", 10, "live", "cloro");
  const cloroUsd = (reads.costUsd * credits) / readCredits;
  const searches = MAPS_SEARCHES.length;
  const mapsUsd = (searches / 1000) * localSeo.BRIGHTDATA_USD_PER_1000_REQUESTS;
  const { low, high } = aiSource.OPENROUTER_ANSWER_USD;
  const answers = openRouterEngines.length;
  return [
    {
      name: "cloro",
      keys: ["CLORO_API_KEY"],
      paid: true,
      usage: `${READS + cloroEngines.length} requests, about ${credits} credits ($${cloroUsd.toFixed(2)} on the smallest plan)`,
      run: checkCloro,
    },
    {
      name: "brightdata",
      keys: ["BRIGHTDATA_API_KEY", "BRIGHTDATA_SERP_ZONE"],
      paid: true,
      usage: `${searches} requests, free within the ${localSeo.BRIGHTDATA_FREE_REQUESTS_PER_MONTH} a month, then about $${mapsUsd.toFixed(2)}`,
      run: checkBrightData,
    },
    {
      name: "openrouter",
      keys: ["OPENROUTER_API_KEY"],
      paid: true,
      usage: `${answers} requests, about $${(answers * low).toFixed(2)} to $${(answers * high).toFixed(2)}`,
      run: checkOpenRouter,
    },
    ...[
      { name: "psi", run: checkPsi },
      { name: "crux", run: checkCrux },
    ].map((source) => ({
      ...source,
      keys: [PSI_KEY],
      paid: false,
      usage: "1 request, free",
    })),
    {
      name: "autocomplete",
      keys: [],
      paid: false,
      usage: `${SUGGEST_QUERIES.length} requests, free`,
      run: checkAutocomplete,
    },
  ];
}

const HELP = `Checks the free and low-cost data sources against the real providers.

  corepack pnpm verify:free-sources [--only <sources>] [--yes]

  --only   Comma-separated: cloro, brightdata, openrouter, psi, crux, autocomplete
  --yes    Spend without asking
  --help   Show this text

Keys come from the environment, then .dev.vars, then .env. They are never printed.
Exit code: 0 when every check that ran passed, 1 when one failed, 2 when nothing ran.`;

async function main(): Promise<number> {
  const { values } = parseArgs({
    // pnpm passes a separating "--" on to the script.
    args: process.argv.slice(2).filter((arg) => arg !== "--"),
    options: {
      only: { type: "string" },
      yes: { type: "boolean" },
      help: { type: "boolean" },
    },
  });
  if (values.help) {
    print(HELP);
    return 0;
  }
  const sources = buildSources();
  const names =
    values.only?.split(",").map((name) => name.trim()) ??
    sources.map((source) => source.name);
  const unknown = names.filter((name) => !sources.some((s) => s.name === name));
  if (unknown.length > 0) {
    throw new Error(`Unknown source "${unknown.join(", ")}". See --help.`);
  }
  loadKeys([...new Set(sources.flatMap((source) => source.keys))]);

  const ready: Source[] = [];
  for (const source of sources.filter((s) => names.includes(s.name))) {
    const missing = source.keys.filter((name) => !process.env[name]);
    if (missing.length === 0) ready.push(source);
    print(
      `${source.name.padEnd(13)}${missing.length > 0 ? `skipped, set ${missing.join(" and ")}` : source.usage}`,
    );
  }
  if (ready.length === 0) return 2;
  const spends = ready.some((source) => source.paid);
  if (spends && !values.yes && !(await confirmSpending())) return 2;

  watchResponses();
  const results: string[] = [];
  let failed = false;
  for (const source of ready) {
    print(`\n${source.name}: checking`);
    const checks = await source
      .run()
      .catch((error: unknown): Check[] => [
        { name: "run", pass: false, detail: errorText(error) },
      ]);
    for (const { name, pass, detail } of checks) {
      if (!pass) failed = true;
      results.push(
        `${pass ? "PASS" : "FAIL"}  ${source.name} ${name}: ${detail}`,
      );
    }
  }
  print("\nResults");
  for (const line of results) print(line);
  return failed ? 1 : 0;
}

try {
  process.exitCode = await main();
} catch (error) {
  print(errorText(error));
  process.exitCode = 2;
}
