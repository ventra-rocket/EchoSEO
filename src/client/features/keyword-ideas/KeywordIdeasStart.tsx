import { CircleHelp, Scale, ShoppingCart } from "lucide-react";
import type { ReactNode } from "react";
import { FormattedMessage } from "react-intl";
import { Section } from "@/client/components/Page";
import type { MessageId } from "@/client/i18n/messages";

const GROUPS: { labelId: MessageId; exampleId: MessageId; icon: ReactNode }[] =
  [
    {
      labelId: "keywordIdeas.filter.question",
      exampleId: "keywordIdeas.start.question",
      icon: <CircleHelp />,
    },
    {
      labelId: "keywordIdeas.filter.comparison",
      exampleId: "keywordIdeas.start.comparison",
      icon: <Scale />,
    },
    {
      labelId: "keywordIdeas.filter.buying",
      exampleId: "keywordIdeas.start.buying",
      icon: <ShoppingCart />,
    },
  ];

/** Before the first search: what a topic turns into. */
export function KeywordIdeasStart() {
  return (
    <Section
      flush
      title={<FormattedMessage id="keywordIdeas.start.title" />}
      description={<FormattedMessage id="keywordIdeas.start.body" />}
    >
      <ul className="grid divide-y divide-border sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        {GROUPS.map(({ labelId, exampleId, icon }) => (
          <li key={labelId} className="flex gap-3 px-5 py-5">
            <span
              aria-hidden
              className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-muted [&_svg]:size-4.5"
            >
              {icon}
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-medium">
                <FormattedMessage id={labelId} />
              </span>
              <span className="mt-0.5 block text-[13px] text-muted-foreground">
                <FormattedMessage id={exampleId} />
              </span>
            </span>
          </li>
        ))}
      </ul>
    </Section>
  );
}
