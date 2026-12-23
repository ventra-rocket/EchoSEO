/**
 * Lighthouse for site audits, run by Google PageSpeed Insights.
 *
 * PSI is free and returns the Lighthouse report itself, so an audit needs no
 * paid SEO-data key. The report is multi-megabyte; only the compact payload
 * built here is stored.
 */
import { z } from "zod";
import {
  buildStoredLighthouseIssues,
  buildStoredLighthouseMetrics,
  type RawLighthouseAudit,
  type RawLighthouseCategory,
  scoreToPercent,
  type StoredLighthousePayload,
  storedLighthousePayloadSchema,
} from "@/server/lib/lighthouseStoredPayload";
import { fetchPageSpeed, type PsiStrategy } from "@/server/lib/psi/pagespeed";
import { getOptionalEnvValue } from "@/server/lib/runtime-env";

// PSI may analyse a slow page for about two minutes. Three attempts of this
// length still fit the workflow step's 10-minute limit.
const PSI_LIGHTHOUSE_TIMEOUT_MS = 130_000;

/**
 * The key audits spend. A deployment that also runs the public Deep checker can
 * give audits their own Google project, so a large audit cannot use up the
 * checker's daily quota.
 */
export async function getAuditPsiApiKey(): Promise<string | undefined> {
  return (
    (await getOptionalEnvValue("GOOGLE_PSI_AUDIT_API_KEY")) ??
    (await getOptionalEnvValue("GOOGLE_PSI_API_KEY"))
  );
}

const psiLighthouseSchema = z.object({
  lighthouseResult: z.object({
    requestedUrl: z.string().optional(),
    finalUrl: z.string().optional(),
    lighthouseVersion: z.string().optional(),
    runtimeError: z
      .object({ code: z.string().optional(), message: z.string().optional() })
      .optional(),
    // Only the key maps are copied, so the multi-megabyte category and audit
    // bodies stay the provider's own objects; the compact payload built from
    // them is validated in full below.
    categories: z
      .record(z.string(), z.custom<RawLighthouseCategory>())
      .default({}),
    audits: z.record(z.string(), z.custom<RawLighthouseAudit>()).default({}),
  }),
});

function summarizeZodIssues(error: z.ZodError, maxIssues = 3): string {
  return error.issues
    .slice(0, maxIssues)
    .map((issue) => `${issue.path.join(".") || "<root>"}: ${issue.message}`)
    .join("; ");
}

/** Pure: raw PSI JSON to the compact stored report. Throws when unusable. */
export function parsePsiLighthousePayload(
  raw: unknown,
  input: { url: string; strategy: PsiStrategy },
): StoredLighthousePayload {
  const parsed = psiLighthouseSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error(
      `PageSpeed Insights returned an invalid response: ${summarizeZodIssues(parsed.error)}`,
    );
  }

  const { categories, audits, runtimeError, ...report } =
    parsed.data.lighthouseResult;
  const scores = {
    performance: scoreToPercent(categories.performance?.score),
    accessibility: scoreToPercent(categories.accessibility?.score),
    "best-practices": scoreToPercent(categories["best-practices"]?.score),
    seo: scoreToPercent(categories.seo?.score),
  };
  if (Object.values(scores).every((score) => score == null)) {
    throw new Error(
      runtimeError?.message ??
        `Lighthouse returned no category scores for ${report.finalUrl ?? input.url}`,
    );
  }

  const issueReport = buildStoredLighthouseIssues({ audits, categories });
  // The report was read without deep validation, so the compact payload is
  // checked instead: an off-spec field would otherwise be stored and then fail
  // to parse on read, silently blanking the page's Lighthouse view.
  const stored = storedLighthousePayloadSchema.safeParse({
    version: 2,
    source: "pagespeed-insights",
    hasIssueDetails: issueReport.hasIssueDetails,
    metadata: {
      requestedUrl: report.requestedUrl ?? input.url,
      finalUrl: report.finalUrl ?? input.url,
      strategy: input.strategy,
      fetchedAt: new Date().toISOString(),
      lighthouseVersion: report.lighthouseVersion ?? null,
      taskId: null,
      cost: null,
    },
    scores,
    metrics: buildStoredLighthouseMetrics({ audits }),
    issues: issueReport.issues,
  });
  if (!stored.success) {
    throw new Error(
      `PageSpeed Insights returned an invalid report: ${summarizeZodIssues(stored.error)}`,
    );
  }
  return stored.data;
}

export async function fetchPsiLighthouse(
  input: { url: string; strategy: PsiStrategy },
  apiKey: string,
): Promise<StoredLighthousePayload> {
  const raw = await fetchPageSpeed(
    input.url,
    apiKey,
    input.strategy,
    AbortSignal.timeout(PSI_LIGHTHOUSE_TIMEOUT_MS),
  );
  return parsePsiLighthousePayload(raw, input);
}
