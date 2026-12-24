import type { Messages } from "./en";
import { common } from "./vi/common";
import { shell } from "./vi/shell";
import { members } from "./vi/members";
import { commandCenter } from "./vi/commandCenter";
import { seoProvider } from "./vi/seoProvider";
import { audit } from "./vi/audit";
import { auditChrome } from "./vi/auditChrome";
import { auditPanels } from "./vi/auditPanels";
import { auditOps } from "./vi/auditOps";
import { rankTable } from "./vi/rankTable";
import { rankConfig } from "./vi/rankConfig";
import { rankCharts } from "./vi/rankCharts";
import { uiKit } from "./vi/uiKit";
import { searchImprovement } from "./vi/searchImprovement";
import { searchPerformance } from "./vi/searchPerformance";
import { gsc } from "./vi/gsc";
import { keywordResearch } from "./vi/keywordResearch";
import { keywordUi } from "./vi/keywordUi";
import { keywordIdeas } from "./vi/keywordIdeas";
import { linkIndex } from "./vi/linkIndex";
import { savedTable } from "./vi/savedTable";
import { savedModals } from "./vi/savedModals";
import { onboarding } from "./vi/onboarding";
import { onboardingChat } from "./vi/onboardingChat";
import { auth } from "./vi/auth";
import { authRecovery } from "./vi/authRecovery";
import { domainOverview } from "./vi/domainOverview";
import { domainTables } from "./vi/domainTables";
import { backlinksOverview } from "./vi/backlinksOverview";
import { backlinksTables } from "./vi/backlinksTables";
import { aiBrandLookup } from "./vi/aiBrandLookup";
import { aiCitations } from "./vi/aiCitations";
import { aiPromptExplorer } from "./vi/aiPromptExplorer";
import { aiSource } from "./vi/aiSource";
import { aiVisibility } from "./vi/aiVisibility";
import { aiWorkspace } from "./vi/aiWorkspace";
import { projectsSettings } from "./vi/projectsSettings";
import { billingPlans } from "./vi/billingPlans";
import { lighthouseIssues } from "./vi/lighthouseIssues";
import { helpSupport } from "./vi/helpSupport";
import { localSeo } from "./vi/localSeo";

// Vietnamese catalog — machine-translated seed, pending human review (see
// README.md). Typed as `Messages` so the compiler fails if any English key is
// missing or misspelled, guaranteeing catalog parity at build time. Entries
// live in ./vi/* split by feature area; this file only composes them.
export const vi: Messages = {
  ...shell,
  ...members,
  ...commandCenter,
  ...seoProvider,
  ...common,
  ...audit,
  ...auditChrome,
  ...auditPanels,
  ...auditOps,
  ...rankTable,
  ...rankConfig,
  ...rankCharts,
  ...uiKit,
  ...searchImprovement,
  ...searchPerformance,
  ...gsc,
  ...keywordResearch,
  ...keywordUi,
  ...keywordIdeas,
  ...linkIndex,
  ...savedTable,
  ...savedModals,
  ...onboarding,
  ...onboardingChat,
  ...auth,
  ...authRecovery,
  ...domainOverview,
  ...domainTables,
  ...backlinksOverview,
  ...backlinksTables,
  ...aiBrandLookup,
  ...aiCitations,
  ...aiPromptExplorer,
  ...aiSource,
  ...aiVisibility,
  ...aiWorkspace,
  ...projectsSettings,
  ...billingPlans,
  ...lighthouseIssues,
  ...helpSupport,
  ...localSeo,
};
