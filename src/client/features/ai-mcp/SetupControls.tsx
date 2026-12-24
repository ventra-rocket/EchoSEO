import type { ReactNode } from "react";
import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { FormattedMessage, useIntl } from "react-intl";
import type { MessageId } from "@/client/i18n/messages";
import { Button } from "@/client/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/client/ui/tabs";

/** One guide per tab, the first one open. */
export function GuideTabs({
  label,
  guides,
}: {
  label: string;
  guides: {
    id: string;
    title: string;
    subtitle: string;
    icon?: ReactNode;
    content: ReactNode;
  }[];
}) {
  return (
    <Tabs variant="pill" defaultValue={guides[0].id}>
      <div className="px-4 pt-4">
        <TabsList aria-label={label} className="max-w-full">
          {guides.map(({ id, title, icon }) => (
            <TabsTrigger key={id} value={id} icon={icon}>
              {title}
            </TabsTrigger>
          ))}
        </TabsList>
      </div>
      {guides.map(({ id, subtitle, content }) => (
        <TabsContent key={id} value={id} keepMounted className="px-5 pt-4 pb-5">
          <div className="space-y-3 text-sm">
            <p className="font-medium">{subtitle}</p>
            {content}
          </div>
        </TabsContent>
      ))}
    </Tabs>
  );
}

export function CodeBlock({ code }: { code: string }) {
  return (
    <div className="flex items-start rounded-xl border border-border bg-muted/50">
      <pre className="min-w-0 flex-1 overflow-x-auto px-4 py-3 text-[12.5px] leading-relaxed">
        <code className="font-mono">{code}</code>
      </pre>
      <div className="flex-none p-1.5">
        <CopyButton
          value={code}
          successMessageId="aiWorkspace.copy.copiedToClipboard"
          iconOnly
        />
      </div>
    </div>
  );
}

export function CopyButton({
  value,
  successMessageId,
  iconOnly = false,
}: {
  value: string;
  // A message id, not a sentence: this button is rendered from the `/ai` page,
  // the setup guides and the skills section, so a caller passing prose would
  // ship English into a Vietnamese page from three places at once.
  successMessageId: MessageId;
  iconOnly?: boolean;
}) {
  const intl = useIntl();
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (typeof navigator === "undefined" || !navigator.clipboard?.writeText) {
      toast.error(
        intl.formatMessage({ id: "aiWorkspace.copy.clipboardUnavailable" }),
      );
      return;
    }
    try {
      await navigator.clipboard.writeText(value);
      toast.success(intl.formatMessage({ id: successMessageId }));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error(intl.formatMessage({ id: "aiWorkspace.copy.failed" }));
    }
  };

  const icon = copied ? <Check className="text-success" /> : <Copy />;
  return iconOnly ? (
    <Button
      variant="ghost"
      icon={icon}
      onClick={() => void handleCopy()}
      aria-label={intl.formatMessage({ id: "aiWorkspace.copy.ariaLabel" })}
    />
  ) : (
    <Button size="lg" icon={icon} onClick={() => void handleCopy()}>
      <FormattedMessage id="aiWorkspace.copy.action" />
    </Button>
  );
}
