import { resolveDataforseoCredentialAccess } from "@/server/lib/dataforseo/credential-access-policy";
import { resolveDataforseoCredentials } from "@/server/lib/dataforseo/resolve-credentials";
import {
  getOptionalEnvValue,
  isHostedServerAuthMode,
} from "@/server/lib/runtime-env";
import {
  assignAiEngineSources,
  type AiAnswerSource,
  type AiEngineSources,
} from "@/shared/ai-answer-source";

/**
 * Which service answers each AI engine for this organization. The Cloro and
 * OpenRouter keys belong to the operator, so hosted mode never spends them on
 * a workspace's prompts: there only the workspace's DataForSEO access counts.
 */
export async function resolveAiEngineSources(
  organizationId: string,
): Promise<AiEngineSources> {
  const available = new Set<AiAnswerSource>();
  const access = await resolveDataforseoCredentialAccess(
    await resolveDataforseoCredentials(organizationId),
  );
  if (access !== "unavailable") available.add("dataforseo");
  if (!(await isHostedServerAuthMode())) {
    if (await getOptionalEnvValue("CLORO_API_KEY")) available.add("cloro");
    if (await getOptionalEnvValue("OPENROUTER_API_KEY")) {
      available.add("openrouter");
    }
  }
  return assignAiEngineSources(available);
}
