import { FormattedMessage, useIntl } from "react-intl";
import { Section } from "@/client/components/Page";
import { ClaudeIcon, CodexIcon } from "@/client/features/ai-mcp/AgentIcons";
import { CodeBlock, GuideTabs } from "@/client/features/ai-mcp/SetupControls";
import { Badge } from "@/client/ui/badge";

const SKILL_NAMES = [
  "seo-project-setup",
  "seo-coach",
  "keyword-research",
  "keyword-clustering",
  "competitive-landscape",
  "competitor-analysis",
  "link-prospecting",
];
const SKILLS_INSTALL = `npx skills add ventra-rocket/EchoSEO`;
const ALL_SKILLS_INSTALL = `npx skills add ventra-rocket/EchoSEO --skill '*'`;
const CLAUDE_CODE_SKILLS_INSTALL = `npx skills add ventra-rocket/EchoSEO --skill '*' --agent claude-code`;
const CODEX_SKILLS_INSTALL = `npx skills add ventra-rocket/EchoSEO --skill '*' --agent codex`;
const SKILLS_MANUAL_INSTALL = `git clone https://github.com/ventra-rocket/EchoSEO.git

# Codex
mkdir -p ~/.codex/skills
cp -R EchoSEO/.agents/skills/* ~/.codex/skills/

# Claude Code
mkdir -p ~/.claude/skills
cp -R EchoSEO/.agents/skills/* ~/.claude/skills/`;

/** How to install the EchoSEO skills, on the /ai page (routes/_app/ai.tsx). */
export function AiSkillsSection() {
  const intl = useIntl();
  return (
    <Section
      flush
      title={<FormattedMessage id="aiWorkspace.skills.heading" />}
      description={<FormattedMessage id="aiWorkspace.skills.subtitle" />}
    >
      <GuideTabs
        label={intl.formatMessage({ id: "aiWorkspace.skills.heading" })}
        guides={[
          {
            id: "skills-add",
            title: intl.formatMessage({
              id: "aiWorkspace.skills.installViaSkillsAdd.title",
            }),
            subtitle: intl.formatMessage({
              id: "aiWorkspace.skills.installViaSkillsAdd.subtitle",
            }),
            content: (
              <>
                {" "}
                <CodeBlock code={SKILLS_INSTALL} />
                <p className="text-muted-foreground">
                  <FormattedMessage id="aiWorkspace.skills.autoAccept" />
                </p>
                <CodeBlock code={ALL_SKILLS_INSTALL} />
              </>
            ),
          },
          {
            id: "claude-code-skills",
            title: intl.formatMessage({
              id: "aiWorkspace.skills.claudeCodeInstall.title",
            }),
            subtitle: intl.formatMessage({
              id: "aiWorkspace.skills.claudeCodeInstall.subtitle",
            }),
            icon: <ClaudeIcon className="size-5" />,
            content: (
              <>
                {" "}
                <CodeBlock code={CLAUDE_CODE_SKILLS_INSTALL} />
              </>
            ),
          },
          {
            id: "codex-skills",
            title: intl.formatMessage({
              id: "aiWorkspace.skills.codexInstall.title",
            }),
            subtitle: intl.formatMessage({
              id: "aiWorkspace.skills.codexInstall.subtitle",
            }),
            icon: <CodexIcon className="size-5" />,
            content: (
              <>
                {" "}
                <CodeBlock code={CODEX_SKILLS_INSTALL} />
              </>
            ),
          },
          {
            id: "manual-skills",
            title: intl.formatMessage({
              id: "aiWorkspace.skills.manualInstall.title",
            }),
            subtitle: intl.formatMessage({
              id: "aiWorkspace.skills.manualInstall.subtitle",
            }),
            content: (
              <>
                {" "}
                <CodeBlock code={SKILLS_MANUAL_INSTALL} />
              </>
            ),
          },
        ]}
      />
      <div className="border-t border-border px-5 py-4 text-sm">
        <p className="text-muted-foreground">
          <FormattedMessage
            id="aiWorkspace.skills.startWith"
            values={{
              cmd: (chunks) => (
                <code className="rounded-md bg-muted px-1.5 py-0.5 font-mono text-[12.5px] text-foreground">
                  {chunks}
                </code>
              ),
            }}
          />
        </p>
        <h3 className="mt-4 text-[13px] font-medium">
          <FormattedMessage id="aiWorkspace.skills.availableHeading" />
        </h3>
        <ul className="mt-2 flex flex-wrap gap-1.5">
          {SKILL_NAMES.map((skill) => (
            <li key={skill}>
              <Badge size="lg" className="font-mono font-normal">
                {skill}
              </Badge>
            </li>
          ))}
        </ul>
      </div>
    </Section>
  );
}
