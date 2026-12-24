import { createFileRoute } from "@tanstack/react-router";
import {
  ArrowUpRight,
  Check,
  CircleDot,
  Copy,
  Mail,
  MessagesSquare,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import { FormattedMessage, useIntl } from "react-intl";
import { Page, Section } from "@/client/components/Page";
import { Button, buttonClass } from "@/client/ui/button";

const SUPPORT_EMAIL = "ventrarocket.work@gmail.com";
const DISCORD_URL = "https://discord.gg/c9uGs3cFXr";
const GITHUB_URL = "https://github.com/ventra-rocket/EchoSEO";

export const Route = createFileRoute("/_app/support")({
  component: SupportPage,
});

function SupportPage() {
  const intl = useIntl();
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(SUPPORT_EMAIL);
    toast.success(
      intl.formatMessage({ id: "helpSupport.support.email.copiedToast" }),
    );
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <Page
      width="narrow"
      title={intl.formatMessage({ id: "helpSupport.support.title" })}
      description={intl.formatMessage({ id: "helpSupport.support.intro" })}
    >
      <Section flush>
        <ul className="divide-y divide-border">
          <Channel
            icon={<Mail />}
            label={intl.formatMessage({
              id: "helpSupport.support.email.label",
            })}
            description={intl.formatMessage({
              id: "helpSupport.support.email.description",
            })}
          >
            <Button
              variant="secondary"
              iconRight={
                copied ? (
                  <Check className="text-success" />
                ) : (
                  <Copy className="text-muted-foreground" />
                )
              }
              onClick={() => void handleCopy()}
            >
              {SUPPORT_EMAIL}
            </Button>
          </Channel>
          <Channel
            icon={<MessagesSquare />}
            label={intl.formatMessage({
              id: "helpSupport.support.discord.label",
            })}
            description={intl.formatMessage({
              id: "helpSupport.support.discord.description",
            })}
          >
            <ChannelLink href={DISCORD_URL}>
              <FormattedMessage id="helpSupport.support.discord.cta" />
            </ChannelLink>
          </Channel>
          <Channel
            icon={<CircleDot />}
            label={intl.formatMessage({
              id: "helpSupport.support.github.label",
            })}
            description={intl.formatMessage({
              id: "helpSupport.support.github.description",
            })}
          >
            <ChannelLink href={`${GITHUB_URL}/issues`}>
              <FormattedMessage id="helpSupport.support.github.cta" />
            </ChannelLink>
          </Channel>
        </ul>
      </Section>
    </Page>
  );
}

function Channel({
  icon,
  label,
  description,
  children,
}: {
  icon: ReactNode;
  label: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-3 px-5 py-5">
      <span
        aria-hidden
        className="grid size-10 shrink-0 place-items-center rounded-xl bg-muted [&_svg]:size-5"
      >
        {icon}
      </span>
      <div className="min-w-0 flex-1 basis-52">
        <h2 className="text-sm font-medium">{label}</h2>
        <p className="mt-0.5 text-[13px] text-muted-foreground">
          {description}
        </p>
      </div>
      <div className="max-sm:pl-14">{children}</div>
    </li>
  );
}

function ChannelLink({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className={buttonClass("secondary")}
    >
      {children}
      <ArrowUpRight className="text-muted-foreground" />
    </a>
  );
}
