import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, Search } from "lucide-react";
import { useIntl } from "react-intl";
import { fieldClass } from "@/client/ui/input";
import { cn } from "@/client/ui/lib/utils";
import {
  FLOAT_FADE,
  FLOAT_SURFACE,
  useFloating,
} from "@/client/ui/use-floating";
import { LOCATION_OPTIONS } from "@/shared/keyword-locations";

type LocationOption = (typeof LOCATION_OPTIONS)[number];

type Props = {
  value: number;
  onChange: (locationCode: number) => void;
  /** Defaults to the full country list. Pass a subset (e.g. Labs-only). */
  options?: readonly LocationOption[];
  /** Width utilities for the wrapper/trigger. Defaults to full width. */
  className?: string;
};

function matches(
  option: LocationOption,
  localizedLabel: string,
  query: string,
): boolean {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  return (
    localizedLabel.toLowerCase().includes(needle) ||
    option.label.toLowerCase().includes(needle) ||
    option.shortLabel.toLowerCase().includes(needle)
  );
}

/**
 * Searchable country picker. Allows users to filter the country list instead of
 * scrolling it. The scrollable list is preserved below the search input.
 */
export function LocationSelect({
  value,
  onChange,
  options = LOCATION_OPTIONS,
  className = "w-full",
}: Props) {
  const intl = useIntl();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);

  const { triggerRef, floatingRef, portalHost, style, closing, ready } =
    useFloating<HTMLButtonElement, HTMLDivElement>({ open });
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const localizedOptions = useMemo(
    () =>
      options.map((option) => ({
        option,
        label:
          intl.formatDisplayName(option.shortLabel, { type: "region" }) ??
          option.label,
      })),
    [intl, options],
  );

  const selected =
    localizedOptions.find(({ option }) => option.code === value) ?? null;

  const filtered = useMemo(
    () =>
      localizedOptions.filter(({ option, label }) =>
        matches(option, label, query),
      ),
    [localizedOptions, query],
  );

  // Every opening starts from the full list.
  useEffect(() => {
    if (!open) return;
    setQuery("");
    setActiveIndex(0);
  }, [open]);
  // The panel only takes focus once it has been placed.
  useEffect(() => {
    if (ready) inputRef.current?.focus();
  }, [ready]);

  // Close on outside click so it behaves like the surrounding native selects.
  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (
        target instanceof Node &&
        !triggerRef.current?.contains(target) &&
        !floatingRef.current?.contains(target)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [open, triggerRef, floatingRef]);

  // Keep the highlighted option in view as the user arrows through results.
  useEffect(() => {
    if (!open) return;
    const activeItem = listRef.current?.children[activeIndex];
    activeItem?.scrollIntoView({ block: "nearest" });
  }, [activeIndex, open]);

  const select = (option: LocationOption) => {
    onChange(option.code);
    setOpen(false);
    triggerRef.current?.focus();
  };

  const handleKeyDown = (event: React.KeyboardEvent) => {
    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();
        setActiveIndex((index) => Math.min(index + 1, filtered.length - 1));
        break;
      case "ArrowUp":
        event.preventDefault();
        setActiveIndex((index) => Math.max(index - 1, 0));
        break;
      case "Enter": {
        event.preventDefault();
        const entry = filtered[activeIndex];
        if (entry) select(entry.option);
        break;
      }
      case "Escape":
        event.preventDefault();
        event.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
        break;
    }
  };

  return (
    <div className={className}>
      <button
        ref={triggerRef}
        type="button"
        className={cn(
          fieldClass,
          "flex h-9 cursor-pointer items-center justify-between gap-2 px-3 text-left",
        )}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
      >
        <span className="truncate">
          {selected?.label ??
            intl.formatMessage({ id: "common.location.selectCountry" })}
        </span>
        <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" />
      </button>

      {portalHost
        ? createPortal(
            <div
              ref={floatingRef}
              style={style}
              data-state={closing ? "closed" : "open"}
              className={cn("z-[60] w-64 p-2", FLOAT_SURFACE, FLOAT_FADE)}
            >
              <label className="flex items-center gap-2 rounded-lg border border-border px-3 py-2 focus-within:border-primary">
                <Search className="size-4 shrink-0 text-muted-foreground" />
                <input
                  ref={inputRef}
                  type="text"
                  aria-label={intl.formatMessage({
                    id: "common.location.searchPlaceholder",
                  })}
                  className="grow min-w-0 bg-transparent text-sm outline-none placeholder:text-base-content/40"
                  placeholder={intl.formatMessage({
                    id: "common.location.searchPlaceholder",
                  })}
                  value={query}
                  onChange={(event) => {
                    setQuery(event.target.value);
                    setActiveIndex(0);
                  }}
                  onKeyDown={handleKeyDown}
                />
              </label>

              <ul
                ref={listRef}
                role="listbox"
                className="menu mt-2 max-h-64 w-full flex-nowrap overflow-y-auto p-0"
              >
                {filtered.length === 0 ? (
                  <li className="w-full break-all px-3 py-2 text-sm text-muted-foreground">
                    {intl.formatMessage(
                      { id: "common.location.noMatches" },
                      { query: query.trim() },
                    )}
                  </li>
                ) : (
                  filtered.map(({ option, label }, index) => {
                    const isSelected = option.code === value;
                    return (
                      <li
                        key={option.code}
                        role="option"
                        aria-selected={isSelected}
                      >
                        <button
                          type="button"
                          className={`w-full ${index === activeIndex ? "menu-focus" : ""}`}
                          onClick={() => select(option)}
                          onMouseEnter={() => setActiveIndex(index)}
                        >
                          <span className="flex-1 truncate">{label}</span>
                          {isSelected ? (
                            <Check className="size-4 shrink-0 text-primary" />
                          ) : null}
                        </button>
                      </li>
                    );
                  })
                )}
              </ul>
            </div>,
            portalHost,
          )
        : null}
    </div>
  );
}
