import { env } from "cloudflare:workers";
import { createServerFn } from "@tanstack/react-start";
import { getAuthMode } from "@/lib/auth-mode";
import { OrganizationSeoCredentialRepository } from "@/server/features/seo-credentials/OrganizationSeoCredentialRepository";
import { hasUsableDataforseoCredentials } from "@/server/lib/dataforseo/credential-access-policy";
import { getAuditPsiApiKey } from "@/server/lib/psi/lighthouse";
import { isHostedAccessOpen } from "@/server/lib/runtime-env";
import { resolveSerpSource } from "@/server/lib/seo-data/serp-source";
import { requireAuthenticatedContext } from "@/serverFunctions/middleware";

export const getSeoApiKeyStatus = createServerFn({ method: "GET" })
  .middleware(requireAuthenticatedContext)
  .handler(async ({ context }) => {
    // The encrypted org key is never decrypted or returned here. A raw global
    // key counts only where the same runtime policy would authorize its spend.
    const [orgKey, hostedAccessOpen] = await Promise.all([
      OrganizationSeoCredentialRepository.getEncrypted(context.organizationId),
      isHostedAccessOpen(),
    ]);
    // The browser tests answer these pages from fixtures, so they need no key.
    const usesFixtures =
      import.meta.env.VITE_E2E_DOMAIN_FIXTURES === "1" ||
      import.meta.env.VITE_E2E_KEYWORD_FIXTURES === "1";
    const usableKey = await hasUsableDataforseoCredentials({
      hasOrganizationKey: orgKey != null,
      globalApiKey: env.DATAFORSEO_API_KEY,
      runtime: {
        hosted: getAuthMode(env.AUTH_MODE) === "hosted",
        openAccess: hostedAccessOpen,
      },
    });
    const configured = usesFixtures || usableKey;
    const serpSource = await resolveSerpSource();
    return {
      configured,
      /** Null when no source can answer a Google organic lookup. */
      serpSource: serpSource === "cloro" || configured ? serpSource : null,
    };
  });

/** Whether this deployment can run Lighthouse in site audits. */
export const getLighthouseStatus = createServerFn({ method: "GET" })
  .middleware(requireAuthenticatedContext)
  .handler(async () => ({ available: Boolean(await getAuditPsiApiKey()) }));
