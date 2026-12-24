import { useLayoutEffect, useRef, useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { FormattedMessage } from "react-intl";
import { MARKDOWN_COMPONENTS } from "@/client/components/Markdown";
import { Button } from "@/client/ui/button";

type Props = {
  text: string;
};

/** Collapsed height in px: the shape of an answer, with its neighbours still in view. */
const COLLAPSED_MAX_PX = 280;

/**
 * Render an LLM's markdown answer with explicit per-element Tailwind classes.
 *
 * Long answers collapse to ~12 lines that fade out, with a "Read more"
 * toggle, so a side-by-side comparison of several engines stays
 * scannable. We measure the rendered scroll height to decide whether the
 * toggle is needed.
 *
 * Anchor URLs are sanitized to http(s) only — LLMs can be coaxed into
 * emitting `javascript:` payloads.
 */
export function MarkdownAnswer({ text }: Props) {
  const contentRef = useRef<HTMLDivElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [needsCollapse, setNeedsCollapse] = useState(false);
  const { thinking, body } = extractThinkingBlocks(text);
  const normalized = normalizeLlmMarkdown(body);

  useLayoutEffect(() => {
    const el = contentRef.current;
    if (!el) return;
    // scrollHeight reflects natural content height even when overflow is
    // clipped by max-h, so we can detect overflow without toggling state.
    setNeedsCollapse(el.scrollHeight > COLLAPSED_MAX_PX + 8);
  }, [normalized]);

  if (normalized.trim().length === 0 && thinking.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        <FormattedMessage id="aiPromptExplorer.markdown.emptyResponse" />
      </p>
    );
  }

  const isCollapsed = needsCollapse && !expanded;

  return (
    <div className="text-sm leading-relaxed">
      {thinking.map((block, index) => (
        <ThinkingBlock key={index} text={block} />
      ))}

      {normalized.trim().length > 0 ? (
        <div
          ref={contentRef}
          style={
            isCollapsed ? { maxHeight: `${COLLAPSED_MAX_PX}px` } : undefined
          }
          className={
            isCollapsed
              ? "overflow-hidden [mask-image:linear-gradient(black_70%,transparent)]"
              : undefined
          }
        >
          <ReactMarkdown
            remarkPlugins={[remarkGfm]}
            components={MARKDOWN_COMPONENTS}
          >
            {normalized}
          </ReactMarkdown>
        </div>
      ) : null}

      {needsCollapse ? (
        <Button
          variant="secondary"
          size="sm"
          className="mt-3"
          aria-expanded={expanded}
          iconRight={expanded ? <ChevronUp /> : <ChevronDown />}
          onClick={() => setExpanded((prev) => !prev)}
        >
          <FormattedMessage
            id={
              expanded
                ? "aiPromptExplorer.markdown.showLess"
                : "aiPromptExplorer.markdown.readMore"
            }
          />
        </Button>
      ) : null}
    </div>
  );
}

function ThinkingBlock({ text }: { text: string }) {
  return (
    <details open className="group mb-4 rounded-xl border border-border">
      <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2 text-[13px] font-medium text-muted-foreground hover:text-foreground">
        <ChevronDown className="size-3.5 transition-transform group-open:rotate-180" />
        <FormattedMessage id="aiPromptExplorer.markdown.modelThinking" />
      </summary>
      <pre className="max-h-60 overflow-auto border-t border-border px-3 py-2.5 font-sans text-[13px] leading-relaxed break-words whitespace-pre-wrap text-muted-foreground">
        {text}
      </pre>
    </details>
  );
}

/**
 * Reasoning models (e.g. Perplexity sonar-reasoning-pro) wrap their chain of
 * thought in `<think>...</think>` tags inline with the answer. Pull those out
 * so we can render them in a separate, collapsible block.
 *
 * Tolerates an unclosed final `<think>` (e.g. from a truncated stream) by
 * treating everything after it as a thinking block.
 */
function extractThinkingBlocks(text: string): {
  thinking: string[];
  body: string;
} {
  const thinking: string[] = [];
  let body = text;

  body = body.replace(/<think>([\s\S]*?)<\/think>/gi, (_, inner: string) => {
    thinking.push(inner.trim());
    return "";
  });

  body = body.replace(/<think>([\s\S]*)$/i, (_, inner: string) => {
    thinking.push(inner.trim());
    return "";
  });

  return { thinking, body };
}

/**
 * Fix a class of malformed markdown we see from LLM responses: a list marker
 * (`-`, `*`, `+`, or `1.`) on a line by itself, followed by a blank line,
 * followed by the actual item content as a separate paragraph. Default
 * markdown correctly renders that as an empty bullet + detached paragraph,
 * which looks broken. Collapse the blank line so the marker and content
 * form a proper list item.
 */
function normalizeLlmMarkdown(text: string): string {
  return text.replace(
    /^([ \t]*)([-*+]|\d+\.)[ \t]*\r?\n[ \t]*\r?\n(?=\S)(?![ \t]*(?:[-*+]|\d+\.)[ \t])/gm,
    "$1$2 ",
  );
}
