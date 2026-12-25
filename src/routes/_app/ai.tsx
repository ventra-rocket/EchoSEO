import { createFileRoute } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { FormattedMessage } from "react-intl";
import { Page, Section } from "@/client/components/Page";
import { AiSetupGuides } from "@/client/features/ai-mcp/AiSetupGuides";
import { AiSkillsSection } from "@/client/features/ai-mcp/AiSkillsSection";
import { AvailableTools } from "@/client/features/ai-mcp/AvailableTools";
import { ConnectedAgents } from "@/client/features/ai-mcp/ConnectedAgents";
import { CopyButton } from "@/client/features/ai-mcp/SetupControls";
import type { MessageId } from "@/client/i18n/messages";
import { buttonClass } from "@/client/ui/button";
import { isHostedClientAuthMode } from "@/lib/auth-mode";

const DISCUSSIONS_URL = "https://github.com/ventra-rocket/EchoSEO/discussions";
const SUPPORT_EMAIL = "ventrarocket.work@gmail.com";
const SAM_GITHUB_URL = "https://github.com/every-app/sam";

// Each roadmap item's copy is a pair of message ids, not prose, so the list
// below renders them through FormattedMessage rather than holding strings.
const ROADMAP_ITEMS: { titleId: MessageId; descriptionId: MessageId }[] = [
  {
    titleId: "aiWorkspace.roadmap.researchAgent.title",
    descriptionId: "aiWorkspace.roadmap.researchAgent.description",
  },
  {
    titleId: "aiWorkspace.roadmap.contentAssistant.title",
    descriptionId: "aiWorkspace.roadmap.contentAssistant.description",
  },
];

export const Route = createFileRoute("/_app/ai")({
  component: AiPage,
});

function AiPage() {
  const mcpUrl =
    typeof window === "undefined"
      ? "https://echoseo.ventrarocket.vn/mcp"
      : `${window.location.origin}/mcp`;

  return (
    <Page
      width="narrow"
      title={<FormattedMessage id="nav.aiMcp" />}
      description={<FormattedMessage id="aiWorkspace.page.subtitle" />}
    >
      <Section>
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <div className="min-w-0">
            <h2 className="text-[13px] text-muted-foreground">
              <FormattedMessage id="aiWorkspace.mcpUrl.label" />
            </h2>
            <code className="mt-1 block font-mono text-base font-medium break-all">
              {mcpUrl}
            </code>
          </div>
          <CopyButton
            value={mcpUrl}
            successMessageId="aiWorkspace.mcpUrl.copied"
          />
        </div>
        <p className="mt-4 border-t border-border pt-4 text-[13px] text-pretty text-muted-foreground">
          <FormattedMessage id="aiWorkspace.mcpUrl.description" />
        </p>
      </Section>

      <AiSetupGuides mcpUrl={mcpUrl} />

      {/* OAuth grants exist only where the hosted OAuth provider issues
          them; self-hosted MCP authenticates through Access or not at all. */}
      {isHostedClientAuthMode() ? <ConnectedAgents /> : null}

      <AiSkillsSection />

      <Section
        flush
        title={<FormattedMessage id="aiWorkspace.availableTools.heading" />}
      >
        <AvailableTools />
      </Section>

      <Section title={<FormattedMessage id="aiWorkspace.roadmap.heading" />}>
        <ul className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
          {ROADMAP_ITEMS.map((item) => (
            <li key={item.titleId} className="text-sm">
              <p className="font-medium">
                <FormattedMessage id={item.titleId} />
              </p>
              <p className="mt-0.5 text-[13px] text-muted-foreground">
                <FormattedMessage id={item.descriptionId} />
              </p>
            </li>
          ))}
        </ul>
      </Section>

      <Section
        title={<FormattedMessage id="aiWorkspace.openSource.heading" />}
        actions={
          <a
            href={SAM_GITHUB_URL}
            target="_blank"
            rel="noreferrer"
            className={buttonClass("secondary")}
          >
            <FormattedMessage id="aiWorkspace.openSource.link" />
            <ArrowUpRight />
          </a>
        }
      >
        <p className="text-sm text-pretty text-muted-foreground">
          <FormattedMessage id="aiWorkspace.openSource.body" />
        </p>
      </Section>

      <p className="text-[13px] text-muted-foreground">
        <FormattedMessage
          id="aiWorkspace.footer.feedback"
          values={{
            communityLink: (chunks) => (
              <a
                className="text-primary underline underline-offset-2"
                href={DISCUSSIONS_URL}
                target="_blank"
                rel="noreferrer"
              >
                {chunks}
              </a>
            ),
            email: SUPPORT_EMAIL,
            emailLink: (chunks) => (
              <a
                className="text-primary underline underline-offset-2"
                href={`mailto:${SUPPORT_EMAIL}`}
              >
                {chunks}
              </a>
            ),
          }}
        />
      </p>
    </Page>
  );
}
