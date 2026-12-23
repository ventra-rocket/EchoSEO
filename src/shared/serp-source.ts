/** The service that supplies Google organic results. */
export type SerpSource = "dataforseo" | "cloro";

/**
 * How deep each source reads. Google asks signed-out visitors to sign in from
 * page 4, and Cloro refuses requests past it.
 */
const MAX_SERP_DEPTH: Record<SerpSource, number> = {
  dataforseo: 100,
  cloro: 30,
};

export function maxSerpDepth(source: SerpSource): number {
  return MAX_SERP_DEPTH[source];
}

/** The depth a check really reads: the chosen depth, capped by the source. */
export function limitSerpDepth(depth: number, source: SerpSource): number {
  return Math.min(depth, MAX_SERP_DEPTH[source]);
}
