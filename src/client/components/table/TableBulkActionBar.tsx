import { ChevronDown, Download, X } from "lucide-react";
import type { ReactNode } from "react";
import { FormattedMessage, useIntl } from "react-intl";
import { Button, type ButtonProps } from "@/client/ui/button";
import { Menu } from "@/client/ui/menu";

export function TableBulkActionBar({
  selectedCount,
  selectedLabel,
  actions,
  onClear,
  placement = "fixed",
}: {
  selectedCount: number;
  selectedLabel?: string;
  actions: ReactNode;
  onClear: () => void;
  placement?: "fixed" | "inline";
}) {
  const intl = useIntl();
  if (selectedCount === 0) return null;
  const resolvedSelectedLabel =
    selectedLabel ?? intl.formatMessage({ id: "common.table.selected" });

  const wrapperClass =
    placement === "fixed"
      ? "pointer-events-none fixed inset-x-0 bottom-6 z-30 flex justify-center px-4"
      : "flex justify-center";
  const toolbarClass =
    placement === "fixed"
      ? "pointer-events-auto flex max-w-full items-stretch overflow-visible max-sm:flex-wrap rounded-2xl border border-border bg-popover/95 shadow-[0_16px_48px_-12px_rgb(0_0_0/0.35)] backdrop-blur motion-safe:animate-[su-rise_var(--su-dur)_var(--su-ease-out)]"
      : "flex max-w-full items-stretch overflow-visible max-sm:flex-wrap rounded-2xl border border-border bg-muted/50";

  return (
    <div className={wrapperClass}>
      <div
        role="toolbar"
        aria-label={intl.formatMessage({ id: "common.table.bulkActions" })}
        className={toolbarClass}
      >
        <div className="flex items-center gap-2 border-border px-3 py-2 text-sm sm:border-r">
          <Button
            variant="ghost"
            size="xs"
            className="-ml-1"
            icon={<X />}
            aria-label={intl.formatMessage({
              id: "common.table.clearSelection",
            })}
            onClick={onClear}
          />
          <span className="font-medium tabular-nums">
            {intl.formatNumber(selectedCount)}
          </span>
          <span className="text-muted-foreground max-sm:sr-only">
            {resolvedSelectedLabel}
          </span>
        </div>
        {actions}
      </div>
    </div>
  );
}

export function TableBulkActionButton({
  icon,
  children,
  onClick,
  disabled,
  variant = "default",
}: {
  icon?: ReactNode;
  children: ReactNode;
  onClick: () => void;
  disabled?: boolean;
  variant?: "default" | "danger";
}) {
  return (
    <Button
      variant="ghost"
      className={
        variant === "danger"
          ? "px-2.5 text-error not-disabled:hover:bg-error/10 not-disabled:hover:text-error"
          : "px-2.5 text-foreground"
      }
      icon={icon}
      onClick={onClick}
      disabled={disabled}
    >
      {children}
    </Button>
  );
}

/** The trigger of a menu in the bulk action bar. Pass it to `Menu`. */
export function TableBulkMenuButton(props: ButtonProps) {
  return (
    <Button
      variant="ghost"
      className="px-2.5 text-foreground"
      iconRight={<ChevronDown className="opacity-60" />}
      {...props}
    />
  );
}

interface ExportAction {
  label: ReactNode;
  icon?: ReactNode;
  onClick: () => void;
  disabled?: boolean;
}

export function TableBulkExportMenu({
  actions,
  busy,
}: {
  actions: ExportAction[];
  busy?: boolean;
}) {
  const intl = useIntl();
  return (
    <Menu
      side="top"
      align="end"
      aria-label={intl.formatMessage({ id: "common.table.export" })}
      trigger={
        <TableBulkMenuButton icon={<Download />} loading={busy}>
          <FormattedMessage id="common.table.export" />
        </TableBulkMenuButton>
      }
      items={actions.map((action, index) => ({
        id: String(index),
        label: action.label,
        icon: action.icon,
        disabled: busy || action.disabled,
      }))}
      onSelect={(item) => actions[Number(item.id)]?.onClick()}
    />
  );
}

export function TableExportMenu({
  actions,
  label,
}: {
  actions: ExportAction[];
  /** Trigger button text. Defaults to "Export" for callers that don't localize it. */
  label?: string;
}) {
  const intl = useIntl();
  const resolvedLabel =
    label ?? intl.formatMessage({ id: "common.table.export" });

  return (
    <Menu
      align="end"
      aria-label={resolvedLabel}
      trigger={
        <Button
          variant="ghost"
          icon={<Download />}
          iconRight={<ChevronDown className="opacity-60" />}
        >
          {resolvedLabel}
        </Button>
      }
      items={actions.map((action, index) => ({
        id: String(index),
        label: action.label,
        icon: action.icon,
        disabled: action.disabled,
      }))}
      onSelect={(item) => actions[Number(item.id)]?.onClick()}
    />
  );
}
