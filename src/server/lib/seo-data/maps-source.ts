import { isBrightDataConfigured } from "@/server/lib/brightdata/maps";
import { resolveDataforseoCredentialAccess } from "@/server/lib/dataforseo/credential-access-policy";
import { resolveDataforseoCredentials } from "@/server/lib/dataforseo/resolve-credentials";
import { isHostedServerAuthMode } from "@/server/lib/runtime-env";
import type { LocalRankSource } from "@/shared/local-seo";

/**
 * Which service searches Google Maps for this organization, or null when none
 * is connected. The Bright Data key belongs to the operator, so hosted mode
 * never spends it on a workspace's grid.
 */
export async function resolveMapsSource(
  organizationId: string,
): Promise<LocalRankSource | null> {
  if (!(await isHostedServerAuthMode()) && (await isBrightDataConfigured())) {
    return "brightdata";
  }
  const access = await resolveDataforseoCredentialAccess(
    await resolveDataforseoCredentials(organizationId),
  );
  return access === "unavailable" ? null : "dataforseo";
}
