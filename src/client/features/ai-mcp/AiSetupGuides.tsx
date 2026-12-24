import { FormattedMessage, useIntl } from "react-intl";
import { Section } from "@/client/components/Page";
import { ClaudeIcon, CodexIcon } from "@/client/features/ai-mcp/AgentIcons";
import { CodeBlock, GuideTabs } from "@/client/features/ai-mcp/SetupControls";

/** How to connect each agent to EchoSEO, on the /ai page (routes/_app/ai.tsx). */
export function AiSetupGuides({ mcpUrl }: { mcpUrl: string }) {
  const intl = useIntl();
  return (
    <Section
      flush
      title={<FormattedMessage id="aiWorkspace.setupGuides.heading" />}
      description={<FormattedMessage id="aiWorkspace.setupGuides.subtitle" />}
    >
      <GuideTabs
        label={intl.formatMessage({ id: "aiWorkspace.setupGuides.heading" })}
        guides={[
          {
            id: "claude-code",
            title: intl.formatMessage({
              id: "aiWorkspace.setupGuides.claudeCode.title",
            }),
            subtitle: intl.formatMessage({
              id: "aiWorkspace.setupGuides.addWithCli",
            }),
            icon: <ClaudeIcon className="size-5" />,
            content: (
              <>
                {" "}
                <p className="text-muted-foreground">
                  <FormattedMessage id="aiWorkspace.setupGuides.runInTerminal" />
                </p>
                <CodeBlock
                  code={`claude mcp add --transport http --scope user echoseo ${mcpUrl}`}
                />
                <p className="text-muted-foreground">
                  <FormattedMessage id="aiWorkspace.setupGuides.approveLogin" />
                </p>
              </>
            ),
          },
          {
            id: "claude-desktop",
            title: intl.formatMessage({
              id: "aiWorkspace.setupGuides.claudeDesktop.title",
            }),
            subtitle: intl.formatMessage({
              id: "aiWorkspace.setupGuides.claudeDesktop.subtitle",
            }),
            icon: <ClaudeIcon className="size-5" />,
            content: (
              <>
                {" "}
                <ol className="ml-5 list-decimal space-y-2 leading-relaxed text-muted-foreground marker:text-muted-foreground">
                  <li>
                    <FormattedMessage
                      id="aiWorkspace.setupGuides.claudeDesktop.step1"
                      values={{
                        settings: (chunks) => (
                          <span className="font-medium text-foreground">
                            {chunks}
                          </span>
                        ),
                        connectors: (chunks) => (
                          <span className="font-medium text-foreground">
                            {chunks}
                          </span>
                        ),
                      }}
                    />
                  </li>
                  <li>
                    <FormattedMessage
                      id="aiWorkspace.setupGuides.claudeDesktop.step2"
                      values={{
                        b: (chunks) => (
                          <span className="font-medium text-foreground">
                            {chunks}
                          </span>
                        ),
                      }}
                    />
                  </li>
                  <li>
                    <FormattedMessage id="aiWorkspace.setupGuides.claudeDesktop.step3" />
                  </li>
                  <li>
                    <FormattedMessage id="aiWorkspace.setupGuides.approveEchoseoLogin" />
                  </li>
                  <li>
                    <FormattedMessage
                      id="aiWorkspace.setupGuides.claudeDesktop.step5"
                      values={{
                        configure: (chunks) => (
                          <span className="font-medium text-foreground">
                            {chunks}
                          </span>
                        ),
                        alwaysApproved: (chunks) => (
                          <span className="font-medium text-foreground">
                            {chunks}
                          </span>
                        ),
                      }}
                    />
                  </li>
                </ol>
                <p className="text-[13px] text-muted-foreground">
                  <FormattedMessage id="aiWorkspace.setupGuides.claudeDesktop.requiresPlan" />
                </p>
              </>
            ),
          },
          {
            id: "codex",
            title: intl.formatMessage({
              id: "aiWorkspace.setupGuides.codex.title",
            }),
            subtitle: intl.formatMessage({
              id: "aiWorkspace.setupGuides.addWithCli",
            }),
            icon: <CodexIcon className="size-5" />,
            content: (
              <>
                {" "}
                <p className="text-muted-foreground">
                  <FormattedMessage id="aiWorkspace.setupGuides.runInTerminal" />
                </p>
                <CodeBlock code={`codex mcp add echoseo --url ${mcpUrl}`} />
                <p className="text-muted-foreground">
                  <FormattedMessage id="aiWorkspace.setupGuides.approveLogin" />
                </p>
              </>
            ),
          },
          {
            id: "codex-desktop",
            title: intl.formatMessage({
              id: "aiWorkspace.setupGuides.codexDesktop.title",
            }),
            subtitle: intl.formatMessage({
              id: "aiWorkspace.setupGuides.codexDesktop.subtitle",
            }),
            icon: <CodexIcon className="size-5" />,
            content: (
              <>
                {" "}
                <ol className="ml-5 list-decimal space-y-2 leading-relaxed text-muted-foreground marker:text-muted-foreground">
                  <li>
                    <FormattedMessage
                      id="aiWorkspace.setupGuides.codexDesktop.step1"
                      values={{
                        path: (chunks) => (
                          <span className="font-medium text-foreground">
                            {chunks}
                          </span>
                        ),
                      }}
                    />
                  </li>
                  <li>
                    <FormattedMessage
                      id="aiWorkspace.setupGuides.codexDesktop.step2"
                      values={{
                        b: (chunks) => (
                          <span className="font-medium text-foreground">
                            {chunks}
                          </span>
                        ),
                      }}
                    />
                  </li>
                  <li>
                    <FormattedMessage id="aiWorkspace.setupGuides.codexDesktop.step3" />
                  </li>
                  <li>
                    <FormattedMessage id="aiWorkspace.setupGuides.approveEchoseoLogin" />
                  </li>
                </ol>
              </>
            ),
          },
        ]}
      />
    </Section>
  );
}
