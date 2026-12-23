import {
  getOptionalEnvValue,
  isHostedServerAuthMode,
} from "@/server/lib/runtime-env";
import type { SerpSource } from "@/shared/serp-source";

/**
 * Which service answers Google organic lookups on this deployment.
 *
 * Self-hosted deployments with a CLORO_API_KEY use Cloro. Hosted mode never
 * does: the key belongs to the operator, and a Cloro plan stops when its
 * credits run out, so one workspace could spend every other workspace's checks.
 */
export async function resolveSerpSource(): Promise<SerpSource> {
  if (!(await getOptionalEnvValue("CLORO_API_KEY"))) return "dataforseo";
  return (await isHostedServerAuthMode()) ? "dataforseo" : "cloro";
}
