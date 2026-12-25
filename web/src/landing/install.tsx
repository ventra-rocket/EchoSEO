import { useRef, useState, type KeyboardEvent } from "react";
import type { LandingCopy } from "./copy";
import { Arrow, Check, Copy, Github } from "./icons";
import { LINKS } from "./links";
import { useCopy } from "./use-copy";

const CLONE = `git clone ${LINKS.repo}.git && cd EchoSEO`;
/** Both were run on a fresh checkout. The Docker one builds its own image. */
const COMMANDS = {
  local: [
    CLONE,
    "corepack enable && pnpm install",
    'echo "AUTH_MODE=local_noauth" > .env.local',
    "pnpm db:migrate:local && pnpm dev",
  ],
  docker: [
    CLONE,
    "cp .env.example .env",
    "docker build -f Dockerfile.selfhost -t echoseo:local .",
    "ECHOSEO_IMAGE=echoseo:local docker compose up -d",
  ],
};
const TABS = ["local", "docker", "cloudflare"] as const;
const GUIDE = {
  local: LINKS.local,
  docker: LINKS.docker,
  cloudflare: LINKS.cloudflare,
};

export function Install({ copy }: { copy: LandingCopy }) {
  const t = copy.install;
  const [tab, setTab] = useState<(typeof TABS)[number]>("local");
  const [copied, copyText] = useCopy();
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const commands = tab === "cloudflare" ? null : COMMANDS[tab];

  const onKeyDown = (event: KeyboardEvent) => {
    const move = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!move) return;
    const next = (TABS.indexOf(tab) + move + TABS.length) % TABS.length;
    setTab(TABS[next]);
    buttons.current[next]?.focus();
  };

  return (
    <section
      id="install"
      className="land-section border-t border-line bg-white"
    >
      <div className="land-wrap grid gap-x-16 gap-y-10 lg:grid-cols-[5fr_7fr]">
        <div>
          <h2 className="land-title">{t.title}</h2>
          <p className="land-lead">{t.lead}</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <a href={LINKS.repo} className="land-btn land-btn-brand">
              <Github />
              {copy.hero.source}
            </a>
            <a href={GUIDE[tab]} className="land-btn land-btn-line">
              {t.guide}
            </a>
          </div>
        </div>
        <div className="min-w-0">
          <div
            role="tablist"
            aria-label={t.title}
            onKeyDown={onKeyDown}
            className="flex flex-wrap gap-1"
          >
            {TABS.map((id, index) => (
              <button
                key={id}
                ref={(node) => {
                  buttons.current[index] = node;
                }}
                type="button"
                role="tab"
                id={`install-tab-${id}`}
                aria-selected={tab === id}
                aria-controls="install-panel"
                tabIndex={tab === id ? 0 : -1}
                onClick={() => setTab(id)}
                className={`land-focus h-11 cursor-pointer rounded-xl px-4 font-medium transition-colors ${tab === id ? "bg-ink text-white" : "text-ink-2 hover:bg-sunken hover:text-ink"}`}
              >
                {t.tabs[id]}
              </button>
            ))}
          </div>
          <div
            id="install-panel"
            role="tabpanel"
            aria-labelledby={`install-tab-${tab}`}
            className="mt-3 rounded-2xl bg-deep p-5 text-white sm:p-7"
          >
            <div className="flex min-h-10 items-center justify-between gap-4 text-sm text-white/75">
              {t.requires[tab]}
              {commands ? (
                <button
                  type="button"
                  onClick={() => copyText(commands.join("\n"))}
                  className="land-btn land-btn-mint land-btn-sm"
                >
                  {copied ? <Check /> : <Copy />}
                  {copied ? t.copied : t.copy}
                </button>
              ) : null}
            </div>
            {commands ? (
              <>
                <ol
                  key={tab}
                  className="mt-4 grid gap-3 font-mono text-[13px] sm:text-sm"
                >
                  {commands.map((command, index) => (
                    <li
                      key={command}
                      className="land-item flex gap-3"
                      style={{ animationDelay: `${index * 90}ms` }}
                    >
                      <span aria-hidden="true" className="text-amber">
                        $
                      </span>
                      <code className="min-w-0 break-words">{command}</code>
                    </li>
                  ))}
                </ol>
                <p className="mt-6 text-[15px] text-white/75">
                  {t.open}{" "}
                  <span className="font-mono text-sm text-mint">
                    http://localhost:3001
                  </span>
                </p>
              </>
            ) : (
              <div className="mt-4">
                <p className="max-w-[52ch] text-[17px] leading-relaxed">
                  {t.cloudflareText}
                </p>
                <a
                  href={LINKS.cloudflare}
                  className="land-btn land-btn-mint mt-6"
                >
                  {t.guide}
                  <Arrow />
                </a>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
