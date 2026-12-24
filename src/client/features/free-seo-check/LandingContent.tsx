import type { ReactNode } from "react";
import {
  ChevronDown,
  Heading,
  Mail,
  ServerCog,
  Type,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { buttonClass } from "@/client/ui/button";
import { cn, focusRing } from "@/client/ui/lib/utils";
import type { LandingCopy } from "./landing-copy";

/** In the order of `whatWeCheck` and `howItWorks`, in every language. */
const CHECK_ICONS: readonly LucideIcon[] = [Type, Heading, ServerCog];
const STEP_ICONS: readonly LucideIcon[] = [Zap, Mail];

function ChapterHeading({
  eyebrow,
  heading,
  children,
}: {
  eyebrow: string;
  heading: string;
  children?: ReactNode;
}) {
  return (
    <header>
      <p className="text-sm font-medium text-primary">{eyebrow}</p>
      <h2 className="mt-1.5 text-2xl font-semibold tracking-tight text-balance sm:text-3xl">
        {heading}
      </h2>
      {children}
    </header>
  );
}

function IconTile({ icon: Icon }: { icon: LucideIcon }) {
  return (
    <span
      className="grid size-9 place-items-center rounded-xl bg-primary/12 text-primary"
      aria-hidden="true"
    >
      <Icon className="size-4.5" />
    </span>
  );
}

/**
 * Editorial content below the checker form: what the tool looks at, how the two
 * tiers work, and an FAQ. Real, self-contained copy so the landing is not a thin
 * page, and the FAQ doubles as the source for the page's FAQPage structured data.
 * All strings come from the locale's copy, so this renders in the page's language.
 */
export function LandingContent({ copy }: { copy: LandingCopy }) {
  return (
    <div className="mx-auto w-full max-w-6xl space-y-16 px-4 py-16 sm:space-y-24 sm:px-6 sm:py-24">
      <section>
        <ChapterHeading
          eyebrow={copy.whatWeCheckEyebrow}
          heading={copy.whatWeCheckHeading}
        />
        <div className="mt-8 grid gap-px overflow-hidden rounded-2xl border border-border bg-border shadow-xs md:grid-cols-3">
          {copy.whatWeCheck.map((feature, index) => (
            <div key={feature.title} className="bg-card p-5 sm:p-6">
              <IconTile icon={CHECK_ICONS[index]} />
              <h3 className="mt-4 text-[15px] font-semibold tracking-tight">
                {feature.title}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-pretty text-muted-foreground">
                {feature.body}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section>
        <ChapterHeading
          eyebrow={copy.howItWorksEyebrow}
          heading={copy.howItWorksHeading}
        />
        {/* An ordered list: the two tiers are sequential, the instant check and
            then the emailed deep one. */}
        <ol className="mt-8 grid gap-4 md:grid-cols-2">
          {copy.howItWorks.map((step, index) => (
            <li
              key={step.title}
              className="rounded-2xl border border-border bg-card p-5 shadow-xs sm:p-6"
            >
              <div className="flex items-center justify-between">
                <IconTile icon={STEP_ICONS[index]} />
                <span
                  className="text-sm font-medium text-muted-foreground tabular-nums"
                  aria-hidden="true"
                >
                  {index + 1}/{copy.howItWorks.length}
                </span>
              </div>
              <h3 className="mt-4 text-[15px] font-semibold tracking-tight">
                {step.title}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-pretty text-muted-foreground">
                {step.body}
              </p>
            </li>
          ))}
        </ol>
      </section>

      <section className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.9fr)] lg:gap-12">
        <ChapterHeading eyebrow={copy.faqEyebrow} heading={copy.faqHeading}>
          <a
            href="#fsc-url"
            className={buttonClass("secondary", "lg", false, "mt-5")}
          >
            {copy.submitIdle}
          </a>
        </ChapterHeading>
        <div className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card shadow-xs">
          {copy.faqs.map((faq) => (
            <details key={faq.question} className="group">
              <summary
                className={cn(
                  "flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 text-[15px] font-medium transition-colors hover:bg-muted/50 [&::-webkit-details-marker]:hidden",
                  focusRing,
                  "focus-visible:-outline-offset-2",
                )}
              >
                {faq.question}
                <ChevronDown
                  className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180"
                  aria-hidden="true"
                />
              </summary>
              <p className="px-5 pb-5 text-sm leading-relaxed text-pretty text-muted-foreground">
                {faq.answer}
              </p>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}
