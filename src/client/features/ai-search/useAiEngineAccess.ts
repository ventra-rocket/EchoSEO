import { useIntl } from "react-intl";
import { useAccessGate } from "@/client/features/access-gate/useAccessGate";
import { getAiEngineAccessStatus } from "@/serverFunctions/aiSearchAccess";
import type { AiEngineSources } from "@/shared/ai-answer-source";

const NO_ENGINES: AiEngineSources = {};

/** The gate of the pages that ask AI engines, and the source of each engine. */
export function useAiEngineAccess(projectId: string) {
  const intl = useIntl();
  const { status, ...gate } = useAccessGate({
    queryKey: ["aiEngineAccessStatus", projectId],
    queryFn: () => getAiEngineAccessStatus({ data: { projectId } }),
    statusErrorFallback: intl.formatMessage({
      id: "aiPromptExplorer.access.statusErrorFallback",
    }),
  });
  return { ...gate, engines: status?.engines ?? NO_ENGINES };
}
