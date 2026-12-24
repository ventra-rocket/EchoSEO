import { ChevronDown, Download, Loader2, X } from "lucide-react";
import type { ReactNode } from "react";
import { FormattedMessage, useIntl } from "react-intl";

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
      ? "pointer-events-auto flex items-stretch overflow-visible rounded-2xl border border-border bg-popover/95 shadow-[0_16px_48px_-12px_rgb(0_0_0/0.35)] backdrop-blur motion-safe:animate-[su-rise_var(--su-dur)_var(--su-ease-out)]"
      : "flex items-stretch overflow-visible rounded-2xl border border-border bg-muted/50";

  return (
    <div className={wrapperClass}>
      <div
        role="toolbar"
        aria-label={intl.formatMessage({ id: "common.table.bulkActions" })}
        className={toolbarClass}
      >
        <div className="flex items-center gap-2 border-r border-base-content/10 px-3 py-2 text-sm">
          <button
            type="button"
            aria-label={intl.formatMessage({
              id: "common.table.clearSelection",
            })}
            className="-ml-1 rounded p-1 text-base-content/55 hover:bg-base-content/10 hover:text-base-content"
            onClick={onClear}
          >
            <X className="size-3.5" />
          </button>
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
  const color =
    variant === "danger"
      ? "text-error hover:bg-error/10"
      : "text-base-content/85 hover:bg-base-content/10";

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm whitespace-nowrap transition-colors disabled:opacity-50 ${color}`}
    >
      {icon}
      {children}
    </button>
  );
}

export function TableBulkExportMenu({
  actions,
  busy,
}: {
  actions: Array<{
    label: ReactNode;
    icon?: ReactNode;
    onClick: () => void;
    disabled?: boolean;
  }>;
  busy?: boolean;
}) {
  return (
    <div className="dropdown dropdown-top dropdown-end">
      <button
        type="button"
        tabIndex={0}
        disabled={busy}
        aria-haspopup="menu"
        className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm whitespace-nowrap text-base-content/85 hover:bg-base-content/10 disabled:opacity-50"
      >
        {busy ? (
          <Loader2 className="size-3.5 animate-spin" />
        ) : (
          <Download className="size-3.5" />
        )}
        <FormattedMessage id="common.table.export" />
        <ChevronDown className="size-3 opacity-60" />
      </button>
      <ul
        tabIndex={0}
        role="menu"
        className="dropdown-content menu z-10 mb-2 w-52 rounded-box border border-base-300 bg-base-100 p-2 shadow-lg"
      >
        {actions.map((action, index) => (
          <li key={index}>
            <button
              type="button"
              onClick={action.onClick}
              disabled={busy || action.disabled}
            >
              {action.icon}
              {action.label}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function TableExportMenu({
  actions,
  label,
  buttonClassName = "btn btn-sm gap-1",
  menuClassName = "dropdown-content z-10 menu p-2 shadow-lg bg-base-100 border border-base-300 rounded-box w-56",
}: {
  actions: Array<{
    label: ReactNode;
    icon?: ReactNode;
    onClick: () => void;
    disabled?: boolean;
  }>;
  /** Trigger button text. Defaults to "Export" for callers that don't localize it. */
  label?: string;
  buttonClassName?: string;
  menuClassName?: string;
}) {
  const intl = useIntl();
  const resolvedLabel =
    label ?? intl.formatMessage({ id: "common.table.export" });

  return (
    <div className="dropdown dropdown-end">
      <div tabIndex={0} role="button" className={buttonClassName}>
        <Download className="size-4" />
        {resolvedLabel}
        <ChevronDown className="size-3 opacity-60" />
      </div>
      <ul tabIndex={0} className={menuClassName}>
        {actions.map((action, index) => (
          <li key={index}>
            <button
              type="button"
              onClick={action.onClick}
              disabled={action.disabled}
            >
              {action.icon}
              {action.label}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
