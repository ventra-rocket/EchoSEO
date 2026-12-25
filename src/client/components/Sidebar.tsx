import { Link } from "@tanstack/react-router";
import { CircleHelp, PanelLeftOpen, Settings2, X } from "lucide-react";
import { useIntl } from "react-intl";
import { useSeoApiKeyStatus } from "@/client/features/access-gate/useSeoApiKeyStatus";
import { getProjectNavGroups } from "@/client/navigation/items";
import { EchoSeoLogo } from "@/client/components/EchoSeoLogo";
import { ProjectSwitcher } from "@/client/features/projects/ProjectSwitcher";
import { Button } from "@/client/ui/button";
import { cn } from "@/client/ui/lib/utils";
import { Tooltip, TooltipGroup } from "@/client/ui/tooltip";

const ROW =
  "relative flex h-8 w-full min-w-0 items-center gap-2.5 rounded-lg px-2.5 text-[13px] text-muted-foreground outline-none transition-colors duration-(--su-dur-fast) ease-(--su-ease-out) hover:bg-muted/70 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:ring-inset motion-reduce:transition-none pointer-coarse:h-11 [&_svg]:size-4 [&_svg]:shrink-0 data-[status=active]:bg-foreground/7 data-[status=active]:font-medium data-[status=active]:text-foreground data-[status=active]:[&_svg]:text-primary";
type NavGroups = ReturnType<typeof getProjectNavGroups>;
type NavItem =
  | Extract<NavGroups[number], { type: "standalone" }>["item"]
  | Extract<NavGroups[number], { type: "group" }>["items"][number];

interface SidebarProps {
  projectId: string;
  /**
   * `full` is the persistent desktop sidebar (1280px and up). `drawer` is the
   * modal overlay on phones and the tablet rail's expanded state; it also has a
   * close control.
   */
  mode: "full" | "drawer";
  onNavigate?: () => void;
  onClose?: () => void;
}

export function Sidebar({
  projectId,
  mode,
  onNavigate,
  onClose,
}: SidebarProps) {
  const intl = useIntl();
  const navGroups = useProjectNavGroups(projectId);

  return (
    <div
      className={cn(
        "flex h-full flex-col border-r border-border bg-card",
        mode === "drawer" ? "w-72" : "w-62",
      )}
    >
      <div className="flex h-14 shrink-0 items-center justify-between pr-2 pl-4.5">
        <Link
          to="/"
          onClick={onNavigate}
          aria-label="EchoSEO"
          className="signal-focus rounded-md text-[15px]"
        >
          <EchoSeoLogo variant="lockup" />
        </Link>
        {onClose ? (
          <Button
            variant="ghost"
            size="lg"
            className="size-11 rounded-full [&_svg]:size-5"
            icon={<X />}
            onClick={onClose}
            aria-label={intl.formatMessage({ id: "nav.closeSidebar" })}
          />
        ) : null}
      </div>
      <div className="px-2.5 pb-2">
        <ProjectSwitcher
          activeProjectId={projectId}
          variant="sidebar"
          onCloseDrawer={onNavigate}
        />
      </div>

      <nav
        aria-label={intl.formatMessage({ id: "shell.primaryNavigation" })}
        className="su-scroll-auto min-h-0 flex-1 overflow-y-auto px-2.5 pb-4"
      >
        {navGroups.map((entry) =>
          entry.type === "standalone" ? (
            <NavRow
              key={entry.item.to}
              item={entry.item}
              onNavigate={onNavigate}
            />
          ) : (
            <div key={entry.labelId} className="my-3">
              <div className="px-2.5 pb-1 text-xs font-medium text-muted-foreground/80">
                {intl.formatMessage({ id: entry.labelId })}
              </div>
              {entry.items.map((item) => (
                <NavRow key={item.to} item={item} onNavigate={onNavigate} />
              ))}
            </div>
          ),
        )}
      </nav>

      <div className="border-t border-border p-2.5">
        <Link
          to="/p/$projectId/settings"
          params={{ projectId }}
          onClick={onNavigate}
          className={ROW}
        >
          <Settings2 />
          {intl.formatMessage({ id: "shell.projectSettings" })}
        </Link>
        <Link to="/support" onClick={onNavigate} className={ROW}>
          <CircleHelp />
          {intl.formatMessage({ id: "account.help" })}
        </Link>
      </div>
    </div>
  );
}

function useProjectNavGroups(projectId: string): NavGroups {
  // Listed until the status says otherwise, so a failed check hides nothing.
  const hasDataforseo = useSeoApiKeyStatus().data?.configured !== false;
  return getProjectNavGroups(projectId, { hasDataforseo });
}

function NavRow({
  item,
  onNavigate,
}: {
  item: NavItem;
  onNavigate?: () => void;
}) {
  const intl = useIntl();
  const { icon: Icon, labelId, matchSegment, ...linkProps } = item;
  return (
    <Link
      {...linkProps}
      onClick={onNavigate}
      activeOptions={{ exact: matchSegment === "/", includeSearch: false }}
      className={ROW}
    >
      <Icon />
      <span className="truncate">{intl.formatMessage({ id: labelId })}</span>
    </Link>
  );
}

/**
 * The tablet-width (768–1279px) collapsed rail: one labelled icon per
 * destination and a control that opens the full drawer. It is the only
 * navigation exposed at this width.
 */
export function SidebarRail({
  projectId,
  onExpand,
}: {
  projectId: string;
  onExpand: () => void;
}) {
  const intl = useIntl();
  const groups = useProjectNavGroups(projectId);
  const expandLabel = intl.formatMessage({ id: "shell.expandNavigation" });
  const cell =
    "flex size-11 items-center justify-center rounded-xl text-muted-foreground outline-none transition-colors hover:bg-muted/70 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:ring-inset data-[status=active]:bg-foreground/7 data-[status=active]:text-foreground [&>svg]:size-4.5 data-[status=active]:[&>svg]:text-primary";

  return (
    <TooltipGroup>
      <nav
        aria-label={intl.formatMessage({ id: "shell.primaryNavigation" })}
        className="flex w-16 shrink-0 flex-col items-center border-r border-border bg-card"
      >
        <div className="flex h-14 shrink-0 items-center">
          <Tooltip content={expandLabel} side="right">
            <button
              type="button"
              onClick={onExpand}
              aria-label={expandLabel}
              className={cell}
            >
              <PanelLeftOpen />
            </button>
          </Tooltip>
        </div>
        {groups.map((entry) => (
          <div
            key={entry.type === "group" ? entry.labelId : entry.item.to}
            className={
              entry.type === "group"
                ? "my-1 border-y border-border py-1 [&+&]:border-t-0"
                : undefined
            }
          >
            {(entry.type === "group" ? entry.items : [entry.item]).map(
              (item) => {
                const {
                  icon: Icon,
                  labelId,
                  matchSegment,
                  ...linkProps
                } = item;
                const label = intl.formatMessage({ id: labelId });
                return (
                  <Tooltip
                    key={linkProps.to}
                    content={label}
                    side="right"
                    className="flex"
                  >
                    <Link
                      {...linkProps}
                      aria-label={label}
                      activeOptions={{
                        exact: matchSegment === "/",
                        includeSearch: false,
                      }}
                      className={cell}
                    >
                      <Icon />
                    </Link>
                  </Tooltip>
                );
              },
            )}
          </div>
        ))}
      </nav>
    </TooltipGroup>
  );
}
