import { AgentDemo } from "./agent-demo";
import { AppCompare } from "./app-compare";
import { AuditRecheck } from "./audit-recheck";
import { landingCopy } from "./copy";
import { Faq } from "./faq";
import { Hero } from "./hero";
import { Install } from "./install";
import { KeyPlanner } from "./key-planner";
import { KeywordPlayground } from "./keyword-playground";
import type { Locale } from "./links";

export function LandingPage({ locale }: { locale: Locale }) {
  const copy = landingCopy[locale];
  return (
    <>
      <Hero copy={copy} locale={locale} />
      <KeywordPlayground copy={copy} locale={locale} />
      <AuditRecheck copy={copy} />
      <AppCompare copy={copy} locale={locale} />
      <AgentDemo copy={copy} />
      <KeyPlanner copy={copy} />
      <Install copy={copy} />
      <Faq copy={copy} />
    </>
  );
}
