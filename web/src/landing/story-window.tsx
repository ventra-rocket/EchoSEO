import { useState } from "react";
import type { LandingCopy } from "./copy";
import { Check, Cross, Pause, Play, Search } from "./icons";
import type { Locale } from "./links";
import {
  averagePosition,
  DAYS,
  DROP_END,
  FIX_DAY,
  sampleDays,
  weekly,
} from "./sample-site";
import { StoryChart } from "./story-chart";

/** The app beside the headline: one view for each of its three sentences. */
export function StoryWindow({
  copy,
  locale,
  step,
  playing = false,
  onTogglePlay,
}: {
  copy: LandingCopy;
  locale: Locale;
  step: number;
  playing?: boolean;
  /** Left out where the steps do not play by themselves. */
  onTogglePlay?: () => void;
}) {
  const views = [DropsView, BriefView, ResultView];
  const View = views[step];
  return (
    <div className="overflow-hidden rounded-2xl bg-white text-ink shadow-[0_0_0_1px_rgb(255_255_255/0.08),0_40px_90px_-30px_rgb(0_0_0/0.65)]">
      <div className="flex h-12 items-center gap-3 border-b border-line px-4 text-[13px]">
        <span className="min-w-0 flex-1 truncate font-medium">
          {copy.hero.steps[step].replace(/\.$/, "")}
        </span>
        <span className="rounded-md bg-sunken px-2 py-1 text-xs text-ink-2">
          {copy.sample}
        </span>
        {onTogglePlay ? (
          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={playing ? copy.hero.pause : copy.hero.play}
            className="land-focus -mr-1.5 grid size-8 cursor-pointer place-items-center rounded-lg text-ink-2 transition-colors hover:bg-sunken hover:text-ink motion-reduce:hidden"
          >
            {playing ? <Pause /> : <Play />}
          </button>
        ) : null}
      </div>
      <div
        key={step}
        id="story-panel"
        role="tabpanel"
        aria-labelledby={`story-tab-${step}`}
        className="land-view grid min-h-[27rem] lg:h-[26rem] lg:min-h-0"
      >
        <View copy={copy} locale={locale} />
      </div>
    </div>
  );
}

type ViewProps = { copy: LandingCopy; locale: Locale };

function DropsView({ copy, locale }: ViewProps) {
  const t = copy.drops;
  const lastWeek = sampleDays
    .slice(DROP_END - 6, DROP_END + 1)
    .reduce((total, day) => total + day.page + day.rest, 0);
  return (
    <div className="grid lg:grid-cols-[1.35fr_1fr]">
      <div className="flex flex-col p-5 sm:p-7">
        <p className="text-sm text-ink-2">{t.title}</p>
        <p className="mt-1 flex flex-wrap items-baseline gap-x-3">
          <strong className="font-display text-5xl font-semibold tabular-nums">
            {lastWeek.toLocaleString(locale)}
          </strong>
          <span className="text-sm text-ink-2">{t.note}</span>
        </p>
        <div className="mt-6 min-h-40 flex-1">
          <StoryChart
            last={DROP_END}
            max={180}
            value={(day) => day.page + day.rest}
            highlightFrom={DROP_END - 6}
            label={t.chart}
            formatDay={t.day}
          />
        </div>
      </div>
      <div className="border-t border-line bg-sunken/60 p-5 sm:p-7 lg:border-t-0 lg:border-l">
        <h2 className="text-sm font-medium">{t.list}</h2>
        <ul className="mt-3">
          {t.rows.map((row, index) => (
            <li
              key={row.page}
              className="land-item flex items-start justify-between gap-4 border-t border-line py-4 first:border-t-0"
              style={{ animationDelay: `${350 + index * 110}ms` }}
            >
              <div className="min-w-0">
                <p className="truncate font-medium">{row.page}</p>
                <p className="mt-0.5 text-sm text-ink-2">
                  {row.cause}, {row.detail}
                </p>
              </div>
              <span className="rounded-md bg-bad/10 px-2 py-0.5 text-sm font-medium text-bad tabular-nums">
                {row.clicks}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function BriefView({ copy }: ViewProps) {
  const t = copy.brief;
  const passed = t.checks.filter((check) => check.pass).length;
  return (
    <div className="grid lg:grid-cols-[1.35fr_1fr]">
      <div className="p-5 sm:p-7">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <p className="flex min-w-0 items-center gap-2 rounded-lg bg-sunken px-3 py-1.5 text-sm">
            <Search className="shrink-0 text-ink-2" />
            <span className="truncate">{t.query}</span>
          </p>
          <p className="truncate text-sm text-ink-2">{t.page}</p>
          <p className="ml-auto text-sm font-medium">
            {t.score(passed, t.checks.length)}
          </p>
        </div>
        <ul className="mt-4">
          {t.checks.map((check, index) => (
            <li
              key={check.label}
              className="land-item flex items-center gap-3 border-t border-line py-[0.7rem] text-[15px] first:border-t-0"
              style={{ animationDelay: `${150 + index * 130}ms` }}
            >
              <span
                className={`grid size-6 shrink-0 place-items-center rounded-full ${check.pass ? "bg-brand/12 text-brand" : "bg-bad/12 text-bad"}`}
              >
                {check.pass ? <Check /> : <Cross />}
              </span>
              <span className="min-w-0 flex-1 font-medium">{check.label}</span>
              <span className="hidden truncate text-sm text-ink-2 sm:block">
                {check.detail}
              </span>
            </li>
          ))}
        </ul>
      </div>
      <div className="border-t border-line bg-sunken/60 p-5 sm:p-7 lg:border-t-0 lg:border-l">
        <h2 className="text-sm font-medium">{t.missing}</h2>
        <ul className="mt-3 grid gap-2.5">
          {t.searches.map((search, index) => (
            <li
              key={search.query}
              className="land-item rounded-xl bg-white px-4 py-3 shadow-[0_0_0_1px_var(--color-line)]"
              style={{ animationDelay: `${900 + index * 130}ms` }}
            >
              <p className="font-medium">{search.query}</p>
              <p className="mt-0.5 text-sm text-ink-2">{search.seen}</p>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

const MIN_DAYS = 14;
const WINDOW = 28;

/** The verdict rules of the app: enough days first, then page against site. */
function judge(before: number, after: number, daysAfter: number) {
  if (daysAfter < MIN_DAYS) return "early";
  if (after > before * 1.1) return "better";
  return after < before * 0.9 ? "worse" : "unclear";
}

function ResultView({ copy, locale }: ViewProps) {
  const t = copy.result;
  const [fix, setFix] = useState(FIX_DAY);
  const length = Math.min(WINDOW, DAYS - fix, fix);
  const before = sampleDays.slice(fix - length, fix);
  const after = sampleDays.slice(fix, fix + length);
  const verdict = judge(
    weekly(before, "page"),
    weekly(after, "page"),
    DAYS - fix,
  );
  const decimal = (value: number) =>
    value.toLocaleString(locale, {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    });
  const rows = [
    [
      t.clicks,
      weekly(before, "page").toLocaleString(locale),
      weekly(after, "page").toLocaleString(locale),
    ],
    [
      t.position,
      decimal(averagePosition(before)),
      decimal(averagePosition(after)),
    ],
    [
      t.rest,
      weekly(before, "rest").toLocaleString(locale),
      weekly(after, "rest").toLocaleString(locale),
    ],
  ];
  return (
    <div className="grid lg:grid-cols-[1.35fr_1fr]">
      <div className="flex flex-col p-5 sm:p-7">
        <div className="flex items-baseline justify-between gap-4 text-sm">
          <p className="truncate font-medium">{copy.brief.page}</p>
          <p className="shrink-0 text-ink-2">{t.changedOn(fix)}</p>
        </div>
        <div className="relative mt-8 min-h-44 flex-1">
          <StoryChart
            last={DAYS - 1}
            max={96}
            value={(day) => day.page}
            marker={fix}
            label={t.chart}
            formatDay={copy.drops.day}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-3 bottom-0 w-0.5 -translate-x-1/2 bg-amber-deep"
            style={{ left: `${(fix / (DAYS - 1)) * 100}%` }}
          >
            <span className="absolute top-0 left-1/2 flex h-7 -translate-x-1/2 -translate-y-1/2 items-center gap-1 rounded-full bg-amber px-2.5 text-xs font-semibold whitespace-nowrap text-ink shadow-sm">
              ‹ {t.drag} ›
            </span>
          </div>
          <input
            type="range"
            min={14}
            max={DAYS - 7}
            value={fix}
            onChange={(event) => setFix(Number(event.target.value))}
            aria-label={t.slider}
            aria-valuetext={t.changedOn(fix)}
            data-no-advance
            className="land-range absolute -top-7 h-[calc(100%+1.75rem)] w-[calc(75%+1.5rem)] cursor-ew-resize"
            style={{
              left: `calc(${(14 / (DAYS - 1)) * 100}% - 0.75rem)`,
              width: `calc(${((DAYS - 21) / (DAYS - 1)) * 100}% + 1.5rem)`,
            }}
          />
        </div>
      </div>
      <div className="flex flex-col border-t border-line bg-sunken/60 p-5 sm:p-7 lg:border-t-0 lg:border-l">
        <p
          aria-live="polite"
          className={`font-display text-2xl leading-snug font-semibold ${verdict === "better" ? "text-brand" : verdict === "worse" ? "text-bad" : "text-ink"}`}
        >
          {t.verdict[verdict]}
        </p>
        <table className="mt-4 w-full text-[15px] tabular-nums">
          <thead className="text-sm text-ink-2">
            <tr>
              <td />
              <th scope="col" className="py-1.5 pl-3 text-right font-normal">
                {t.before}
              </th>
              <th scope="col" className="py-1.5 pl-3 text-right font-normal">
                {t.after}
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([name, was, is]) => (
              <tr key={name} className="border-t border-line">
                <th scope="row" className="py-3 text-left font-normal">
                  {name}
                </th>
                <td className="py-3 pl-3 text-right text-ink-2">{was}</td>
                <td className="py-3 pl-3 text-right font-semibold">{is}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-auto pt-4 text-sm text-pretty text-ink-2">
          {t.caveat}
        </p>
      </div>
    </div>
  );
}
