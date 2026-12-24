import { useState } from "react";
import type { LandingCopy } from "./copy";
import { Check, Copy, Plus, Search } from "./icons";
import { keywordTopics, type IdeaGroup } from "./keyword-samples";
import type { Locale } from "./links";
import { useCopy } from "./use-copy";

type Filter = "all" | Exclude<IdeaGroup, "other">;
const FILTERS: Filter[] = ["all", "question", "comparison", "buying"];

/** Real suggestions to filter, pick and copy, the way the app does it. */
export function KeywordPlayground({
  copy,
  locale,
}: {
  copy: LandingCopy;
  locale: Locale;
}) {
  const t = copy.keywords;
  const topics = keywordTopics[locale];
  const [topicIndex, setTopicIndex] = useState(0);
  const [filter, setFilter] = useState<Filter>("all");
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  const [copied, copyText] = useCopy();
  const { topic, ideas, found } = topics[topicIndex];
  const count = (f: Filter) =>
    f === "all" ? ideas.length : ideas.filter((i) => i.group === f).length;
  const shown =
    filter === "all" ? ideas : ideas.filter((idea) => idea.group === filter);

  const toggle = (keyword: string) =>
    setPicked((current) => {
      const next = new Set(current);
      if (!next.delete(keyword)) next.add(keyword);
      return next;
    });

  return (
    <section id="try" className="land-section">
      <div className="land-wrap">
        <h2 className="land-title">{t.title}</h2>
        <p className="land-lead">{t.lead}</p>

        <div className="mt-10 rounded-2xl bg-white p-4 shadow-card sm:p-6">
          <div
            role="group"
            aria-label={t.topics}
            className="flex flex-wrap items-center gap-2"
          >
            <Search className="mx-2 size-5 text-ink-2" />
            {topics.map((entry, index) => (
              <button
                key={entry.topic}
                type="button"
                aria-pressed={index === topicIndex}
                onClick={() => {
                  setTopicIndex(index);
                  setFilter("all");
                  setPicked(new Set());
                }}
                className={`land-focus h-11 cursor-pointer rounded-xl px-4 text-[17px] font-medium transition-colors ${index === topicIndex ? "bg-ink text-white" : "text-ink-2 hover:bg-sunken hover:text-ink"}`}
              >
                {entry.topic}
              </button>
            ))}
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-line pt-5">
            {FILTERS.filter((f) => count(f) > 0).map((f) => (
              <button
                key={f}
                type="button"
                aria-pressed={filter === f}
                onClick={() => setFilter(f)}
                className={`land-focus -my-2 cursor-pointer border-b-2 py-2 text-[15px] transition-colors ${filter === f ? "border-brand font-semibold text-ink" : "border-transparent text-ink-2 hover:text-ink"}`}
              >
                {t.groups[f]}{" "}
                <span className="tabular-nums opacity-65">{count(f)}</span>
              </button>
            ))}
            <div className="ml-auto flex items-center gap-3">
              <span aria-live="polite" className="text-sm text-ink-2">
                {picked.size > 0 ? t.picked(picked.size) : t.pick}
              </span>
              {picked.size > 0 ? (
                <button
                  type="button"
                  onClick={() => copyText([...picked].join("\n"))}
                  className="land-btn land-btn-ink land-btn-sm land-pop"
                >
                  {copied ? <Check /> : <Copy />}
                  {copied ? t.copied : t.copy}
                </button>
              ) : null}
            </div>
          </div>

          <ul
            key={`${topicIndex}-${filter}`}
            className="mt-6 flex min-h-64 flex-wrap content-start gap-2.5"
          >
            {shown.map(({ keyword }, index) => {
              const on = picked.has(keyword);
              const [head, ...tail] = keyword.split(topic);
              return (
                <li
                  key={keyword}
                  className="land-item max-w-full"
                  style={{ animationDelay: `${Math.min(index * 22, 480)}ms` }}
                >
                  <button
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggle(keyword)}
                    className={`land-focus flex min-h-11 max-w-full cursor-pointer items-center gap-2 rounded-xl px-3.5 py-2 text-left text-[15px] transition-[background-color,box-shadow,color] ${on ? "bg-brand text-white" : "bg-sunken text-ink hover:shadow-[0_0_0_1.5px_var(--color-brand)]"}`}
                  >
                    {on ? (
                      <Check className="shrink-0" />
                    ) : (
                      <Plus className="shrink-0 text-ink-3" />
                    )}
                    <span>
                      <b className="font-semibold">{head}</b>
                      <span className={on ? "" : "text-ink-2"}>{topic}</span>
                      <b className="font-semibold">{tail.join(topic)}</b>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          <p className="mt-6 text-sm text-pretty text-ink-2">
            {t.source(found)}
          </p>
        </div>
      </div>
    </section>
  );
}
