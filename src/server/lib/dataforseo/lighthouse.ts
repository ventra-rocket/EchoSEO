import {
  parseDataforseoLighthousePayload,
  requestCategories,
  type LighthouseStrategy,
} from "@/server/lib/dataforseoLighthousePayload";
import type { StoredLighthousePayload } from "@/server/lib/lighthouseStoredPayload";
import { dataforseoPost } from "@/server/lib/dataforseo/core";
import {
  assertOk,
  buildTaskBilling,
  type DataforseoApiResponse,
} from "@/server/lib/dataforseo/envelope";

export async function fetchLighthouseResult(input: {
  url: string;
  strategy: LighthouseStrategy;
}): Promise<DataforseoApiResponse<StoredLighthousePayload>> {
  const response = await dataforseoPost(
    "/v3/on_page/lighthouse/live/json",
    [
      {
        url: input.url,
        for_mobile: input.strategy === "mobile",
        categories: [...requestCategories],
      },
    ],
    // Lighthouse live is billed and non-idempotent: a 5xx does not prove the
    // provider skipped the charge, so it must never be replayed.
    { maxServerErrorRetries: 0 },
  );

  // assertOk handles status / charged-task billing; parse extracts the scores.
  const task = assertOk(response);
  const data = parseDataforseoLighthousePayload(response, input);

  return { data, billing: buildTaskBilling(task) };
}
