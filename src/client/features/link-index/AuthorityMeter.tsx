import { useIntl } from "react-intl";

/** The 0-100 authority as a number with a bar, so rows compare at a glance. */
export function AuthorityMeter({ value }: { value: number }) {
  const intl = useIntl();
  return (
    <span className="inline-flex items-center gap-2.5 tabular-nums">
      <span
        aria-hidden
        className="h-1.5 w-16 overflow-hidden rounded-full bg-[color-mix(in_srgb,var(--color-foreground)_9%,transparent)]"
      >
        <span
          className="block h-full rounded-full bg-primary"
          style={{ width: `${value}%` }}
        />
      </span>
      <span className="w-7 text-right">{intl.formatNumber(value)}</span>
    </span>
  );
}
