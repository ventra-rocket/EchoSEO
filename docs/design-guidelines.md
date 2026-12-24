# EchoSEO Signal Console — design guidelines

The authenticated dashboard is an evidence-first data workbench. It borrows the
_structural grammar_ of dense SEO tools (persistent tool navigation, contextual
utility bar, flat high-density evidence surfaces, value → drill-down) and
expresses it entirely in EchoSEO's own identity. It never copies another
product's logo, font, palette, copy, icon set, or proprietary metric names.

Scope of this document: the authenticated shell and the Project Command Center
(Phase A). The public Free SEO Checker keeps its own `.fsc-*` design system and
is out of scope here.

## Identity and components

The interface is built from [some-uiux](https://github.com/QuocHuannn/some-uiux),
VentraRocket's own MIT component kit for React and Tailwind.

- **Kit components** live in `src/client/ui/`, copied from the kit and kept close
  to it (excluded from lint). The words they show on their own are react-intl ids
  under `ui.*`. To add one, copy it from the kit, point its imports at
  `@/client/ui/`, and rename raw variables such as `var(--border)` to
  `var(--color-border)`.
- **Page parts** live in `src/client/components/`: `Page` (frame and header of
  every signed-in screen), `Section` (the one card style), `StatStrip`,
  `DeltaBadge`, `ScoreRing`. A card never sits inside a card.
- **Theme:** `src/client/styles/ui-kit.css` maps the kit's tokens onto the two
  themes in `app.css` (`openseo`, `openseo-dark`). daisyUI is left with what the
  kit has no part for: `table`, `checkbox` and `radio`. Use token classes (`bg-card`,
  `text-muted-foreground`, `border-border`), never raw colours.
- **Colour:** neutral surfaces. Teal `primary` marks the one main action and the
  active item; emerald, amber, red and sky tints mark a state, always with an
  icon or a word beside them.
- **Type:** IBM Plex Sans and Mono, self-hosted. Page title 24px semibold,
  section title 15px semibold, body 14px, secondary 13px. No uppercase labels.
  Numbers are tabular.
- **States:** loading shows a skeleton in the shape of the content, nothing to
  show uses `Empty` with the next action, and an error offers a retry.
- **Motion:** 120 to 280 ms, only for a change the user caused, none under
  reduced motion.

## Responsive shell

One accessible representation of each navigation item exists per breakpoint. The
sidebar owns the brand, the project switcher, tool navigation, project settings
and help; the topbar owns the breadcrumb, page search (Cmd+K or Ctrl+K),
language and account.

| Viewport   | Structure                                                                                 |
| ---------- | ----------------------------------------------------------------------------------------- |
| ≥1280px    | 56px topbar + persistent 248px full sidebar                                               |
| 768–1279px | 56px topbar + persistent 64px icon rail; its expand control opens the full drawer overlay |
| <768px     | 56px topbar + hamburger → 288px modal drawer                                              |

No horizontal page overflow at 375 / 768 / 1440px in either theme. Rail/sidebar
and content use `min-w-0`; wide content scrolls inside its own container.

## Keyboard and accessibility contract

- A skip link is the first focusable element and targets the shell scroll
  container `#app-main-content`. It is the first Tab stop **only when no modal
  owns focus**.
- The nav drawer and the DataForSEO setup modal are `role="dialog"`
  `aria-modal="true"`: each moves focus in on open, contains Tab/Shift+Tab,
  closes on Escape and (drawer) backdrop/nav click, and restores focus to the
  opening trigger on every close path. While the drawer is open the rest of the
  shell is `inert`.
- The setup modal owns focus while open; the skip link resumes first-Tab
  behaviour after it closes.
- Icon-only controls carry a localized accessible name; the rail does not expose
  a duplicate accessible link. Touch targets are ≥44px, focus is always visible,
  and every new animation is suppressed under reduced motion.

## Privacy (PostHog session replay)

- The account email keeps `data-ph-mask`.
- Tenant-derived text is masked: project name and domain (topbar switcher,
  drawer switcher, Command Center header) and Command Center evidence values and
  freshness details.
- Static labels (nav labels, section headings, source words) stay observable.

## Localization

All new visible strings are added to both `en.ts` and `vi.ts` in the same change.
English is the typed source of truth (`Messages`), so catalog parity is
compiler-enforced. Shell and project-switcher strings live under `shell.*` /
`projectSwitcher.*`; Command Center strings under `commandCenter.*`.

## Command Center evidence hierarchy

The project home renders these layers top to bottom, driven by the pure
view-model `command-center-view-model.ts`:

1. Project context and source freshness.
2. A traffic drop, when the last full week is clearly below the four before.
3. Evidence-first next action.
4. Four-cell signal strip.
5. Search Console, last 28 days against the 28 before, when it is connected.
6. Data health and the priority queue.
7. Provenance disclosure.

## Data-honesty invariants

These are contract, not styling. They are enforced by the pure view-model and
covered by `command-center-view-model.test.ts`.

- **No fake trend.** A change, direction or percentage is shown only where the
  server returns two comparable periods, as Search Console does. The audit and
  rank cells show current state only, because no comparable series is stored.
- **Never invent zero/success.** An unknown or unavailable source is shown as
  such, never as a `0`, a clean result, or a success. Empty recommendations mean
  "done" only when every relevant source is known; otherwise the next-action
  card says recommendations are incomplete and offers a retry.
- **Freshness is attributed to the right run.** Current audit state belongs to
  the _latest_ audit; issue counts and materialization belong to the _last
  completed_ audit (labelled as such when a newer run is in progress). Rank
  freshness across trackers is a range or an explicit mixed/never-run state — the
  aggregate is never stamped with only the newest run.
- **A failed or queued audit says so.** The latest audit's state is reported
  distinctly (`running` / `queued` / `failed` / `completed`); a failed or stuck
  run is never rendered as "in progress", which would imply work that is not
  happening.
- **Every shown metric identifies its source and, where known, its exact
  freshness.** The page starts no new external request on load.

## Change and rollback boundary

Phase A is presentation only. It does not change routes, server functions,
database schema, environment keys, provider calls, auth rules, or action IDs.
The rollback boundary is the frontend release commit: reverting it restores the
previous shell and Command Center with no data migration or cache cleanup,
because no contract or stored state was touched. If navigation regresses, the
shell components can be reverted independently of the Command Center
presentation.
