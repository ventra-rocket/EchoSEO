import { createFileRoute, Link } from "@tanstack/react-router";
import { Check, Copy } from "lucide-react";
import { Children, useState, type ReactNode } from "react";
import { FormattedMessage, useIntl } from "react-intl";
import { Page, Section } from "@/client/components/Page";
import { Button } from "@/client/ui/button";
import { writeClipboard } from "@/client/ui/lib/utils";

const DATAFORSEO_API_ACCESS_URL = "https://app.dataforseo.com/api-access";

// Literal text a reader has to match verbatim against something outside this
// page — a terminal command they type themselves, or the exact API response
// DataForSEO returns. Kept as plain constants (not catalog entries) so it can
// never be accidentally "translated" by a future edit to messages/vi: see
// messages/en/helpSupport.ts for the full reasoning.
const BASE64_ENCODE_COMMAND = "printf '%s' 'YOUR_LOGIN:YOUR_PASSWORD' | base64";
const WRANGLER_SECRET_COMMAND = "npx wrangler secret put";
const ACCOUNT_NOT_READY_API_MESSAGE =
  "Please verify your account before using the API";

const CODE_CLASS =
  "rounded-md bg-muted px-1.5 py-0.5 text-[0.9em] break-words text-foreground";
const LINK_CLASS =
  "signal-focus rounded font-medium text-primary underline-offset-2 hover:underline";

export const Route = createFileRoute("/_app/help/dataforseo-api-key")({
  component: DataforseoApiKeyHelpPage,
});

function DataforseoApiKeyHelpPage() {
  const intl = useIntl();
  const envVar = <code className={CODE_CLASS}>DATAFORSEO_API_KEY</code>;
  // Sourced from the shipped ids rather than retyped, so this page can never
  // point at a Settings heading or a DataForSEO section name that Settings
  // itself has since renamed (see seo-credentials/DataForSeoKeyCard.tsx,
  // which owns both).
  const settingsLabel = intl.formatMessage({ id: "account.settings" });
  const sectionLabel = intl.formatMessage({ id: "seoProvider.section" });

  return (
    <Page
      width="narrow"
      title={intl.formatMessage({ id: "helpSupport.apiKey.title" })}
      description={
        <FormattedMessage id="helpSupport.apiKey.intro" values={{ envVar }} />
      }
    >
      <Section
        title={intl.formatMessage({ id: "helpSupport.apiKey.steps.heading" })}
      >
        <Steps>
          <FormattedMessage
            id="helpSupport.apiKey.steps.requestAccess"
            values={{
              link: (chunks) => (
                <a
                  className={LINK_CLASS}
                  href={DATAFORSEO_API_ACCESS_URL}
                  target="_blank"
                  rel="noreferrer"
                >
                  {chunks}
                </a>
              ),
            }}
          />
          <>
            <FormattedMessage id="helpSupport.apiKey.steps.encodeIntro" />
            <CommandLine command={BASE64_ENCODE_COMMAND} />
          </>
          <FormattedMessage
            id="helpSupport.apiKey.steps.saveSecret"
            values={{ envVar }}
          />
        </Steps>
      </Section>

      <Section
        title={
          <FormattedMessage
            id="helpSupport.apiKey.settings.heading"
            values={{ settingsLabel }}
          />
        }
      >
        <Steps>
          <FormattedMessage
            id="helpSupport.apiKey.settings.openSettings"
            values={{
              settingsLabel,
              link: (chunks) => (
                <Link to="/settings" className={LINK_CLASS}>
                  {chunks}
                </Link>
              ),
            }}
          />
          <FormattedMessage
            id="helpSupport.apiKey.settings.findSection"
            values={{
              sectionLabel,
              strong: (chunks) => <strong>{chunks}</strong>,
            }}
          />
          <FormattedMessage id="helpSupport.apiKey.settings.pasteValue" />
        </Steps>
        <p className="mt-5 border-t border-border pt-4 text-[13px] text-muted-foreground">
          <FormattedMessage
            id="helpSupport.apiKey.settings.selfHosted"
            values={{
              envVar,
              command: (
                <code className={CODE_CLASS}>{WRANGLER_SECRET_COMMAND}</code>
              ),
            }}
          />
        </p>
      </Section>

      <Section
        title={intl.formatMessage({
          id: "helpSupport.apiKey.slowActivation.heading",
        })}
      >
        <div className="space-y-3 text-sm leading-relaxed text-pretty text-muted-foreground">
          <p>
            <FormattedMessage
              id="helpSupport.apiKey.slowActivation.body"
              values={{
                errorCode: <code className={CODE_CLASS}>40104</code>,
                apiMessage: <em>{ACCOUNT_NOT_READY_API_MESSAGE}</em>,
              }}
            />
          </p>
          <p>
            <FormattedMessage
              id="helpSupport.apiKey.slowActivation.reassurance"
              values={{ settingsLabel }}
            />
          </p>
        </div>
      </Section>
    </Page>
  );
}

/** Numbered steps, one per child, joined by a line. */
function Steps({ children }: { children: ReactNode }) {
  return (
    <ol className="pt-1">
      {Children.map(children, (step, index) => (
        <li className="group relative flex gap-3.5 pb-5 last:pb-0">
          <span
            aria-hidden
            className="absolute top-8 bottom-1 left-3 w-px bg-border group-last:hidden"
          />
          <span
            aria-hidden
            className="grid size-6 shrink-0 place-items-center rounded-full bg-muted text-xs font-semibold tabular-nums"
          >
            {index + 1}
          </span>
          <div className="min-w-0 flex-1 pt-0.5 text-sm leading-relaxed">
            {step}
          </div>
        </li>
      ))}
    </ol>
  );
}

function CommandLine({ command }: { command: string }) {
  const intl = useIntl();
  const [copied, setCopied] = useState(false);
  return (
    <div className="mt-2.5 flex items-center gap-2 rounded-xl bg-muted/70 py-1.5 pr-1.5 pl-3.5">
      <pre className="min-w-0 flex-1 overflow-x-auto py-1.5 text-[13px]">
        <code>{command}</code>
      </pre>
      <Button
        variant="ghost"
        icon={copied ? <Check className="text-success" /> : <Copy />}
        aria-label={intl.formatMessage({ id: "helpSupport.apiKey.copy" })}
        onClick={() => {
          void writeClipboard(command).then(() => {
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          });
        }}
      />
    </div>
  );
}
