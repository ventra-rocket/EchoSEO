import { useId, type ReactNode } from "react";
import { RotateCcw, Search } from "lucide-react";
import { FormattedMessage, useIntl } from "react-intl";
import { Badge } from "@/client/ui/badge";
import { Button } from "@/client/ui/button";
import { Field, Input, InputGroup } from "@/client/ui/input";
import { Select } from "@/client/ui/select";
import type {
  DomainListFilterOption,
  DomainListFilters,
  Filters,
} from "./rankTrackingFilterTypes";

export function FilterPanel({
  filters,
  setFilters,
  activeFilterCount,
  onReset,
}: {
  filters: Filters;
  setFilters: (filters: Filters) => void;
  activeFilterCount: number;
  onReset: () => void;
}) {
  const intl = useIntl();
  const id = useId();
  const update = (key: keyof Filters, value: string) =>
    setFilters({ ...filters, [key]: value });

  return (
    <div className="space-y-4 border-b border-border bg-muted/30 px-5 py-4">
      <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
        <Field
          id={`${id}-include`}
          label={intl.formatMessage({ id: "rank.table.filter.include" })}
        >
          <Input
            id={`${id}-include`}
            placeholder={intl.formatMessage({
              id: "rank.table.filter.includePlaceholder",
            })}
            value={filters.include}
            onChange={(e) => update("include", e.target.value)}
          />
        </Field>
        <Field
          id={`${id}-exclude`}
          label={intl.formatMessage({ id: "rank.table.filter.exclude" })}
        >
          <Input
            id={`${id}-exclude`}
            placeholder={intl.formatMessage({
              id: "rank.table.filter.excludePlaceholder",
            })}
            value={filters.exclude}
            onChange={(e) => update("exclude", e.target.value)}
          />
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-x-4 gap-y-3 md:grid-cols-3 lg:grid-cols-5">
        <RangeFilter
          title={intl.formatMessage({
            id: "rank.table.filter.desktopPosition",
          })}
          minValue={filters.minDesktopPos}
          maxValue={filters.maxDesktopPos}
          onMinChange={(v) => update("minDesktopPos", v)}
          onMaxChange={(v) => update("maxDesktopPos", v)}
        />
        <RangeFilter
          title={intl.formatMessage({ id: "rank.table.filter.mobilePosition" })}
          minValue={filters.minMobilePos}
          maxValue={filters.maxMobilePos}
          onMinChange={(v) => update("minMobilePos", v)}
          onMaxChange={(v) => update("maxMobilePos", v)}
        />
        <RangeFilter
          title={intl.formatMessage({ id: "rank.table.filter.volume" })}
          minValue={filters.minVolume}
          maxValue={filters.maxVolume}
          onMinChange={(v) => update("minVolume", v)}
          onMaxChange={(v) => update("maxVolume", v)}
        />
        <RangeFilter
          title={intl.formatMessage({ id: "rank.table.filter.kd" })}
          minValue={filters.minKd}
          maxValue={filters.maxKd}
          onMinChange={(v) => update("minKd", v)}
          onMaxChange={(v) => update("maxKd", v)}
        />
        <RangeFilter
          title={intl.formatMessage({ id: "rank.table.filter.cpc" })}
          minValue={filters.minCpc}
          maxValue={filters.maxCpc}
          onMinChange={(v) => update("minCpc", v)}
          onMaxChange={(v) => update("maxCpc", v)}
          // CPC is currency: without this the number input's implicit step=1
          // marks every cent value invalid.
          step="0.01"
        />
      </div>
      {activeFilterCount > 0 && (
        <ClearFiltersButton count={activeFilterCount} onClick={onReset}>
          <FormattedMessage id="rank.table.filter.clearAll" />
        </ClearFiltersButton>
      )}
    </div>
  );
}

function ClearFiltersButton({
  count,
  onClick,
  children,
}: {
  count: number;
  onClick: () => void;
  children: ReactNode;
}) {
  const intl = useIntl();
  return (
    <Button
      variant="ghost"
      className="-ml-2 self-start"
      icon={<RotateCcw />}
      iconRight={<Badge size="sm">{intl.formatNumber(count)}</Badge>}
      onClick={onClick}
    >
      {children}
    </Button>
  );
}

export function DomainListFilterBar({
  filters,
  options,
  activeFilterCount,
  onChange,
  onReset,
}: {
  filters: DomainListFilters;
  options: {
    devices: DomainListFilterOption[];
    locations: DomainListFilterOption[];
  };
  activeFilterCount: number;
  onChange: (filters: DomainListFilters) => void;
  onReset: () => void;
}) {
  const intl = useIntl();
  return (
    <div className="flex flex-col gap-2 border-b border-border px-5 py-3 md:flex-row md:items-center">
      <Input
        type="search"
        icon={<Search />}
        aria-label={intl.formatMessage({
          id: "rank.table.domainFilter.search",
        })}
        placeholder={intl.formatMessage({
          id: "rank.table.domainFilter.searchPlaceholder",
        })}
        value={filters.query}
        onChange={(event) =>
          onChange({ ...filters, query: event.target.value })
        }
      />
      <Select
        className="md:w-44 md:flex-none"
        aria-label={intl.formatMessage({
          id: "rank.table.domainFilter.device",
        })}
        value={filters.device}
        onChange={(event) => {
          const value = event.target.value;
          if (
            value === "all" ||
            value === "both" ||
            value === "desktop" ||
            value === "mobile"
          ) {
            onChange({ ...filters, device: value });
          }
        }}
        options={[
          {
            value: "all",
            label: intl.formatMessage({
              id: "rank.table.domainFilter.allDevices",
            }),
          },
          ...options.devices,
        ]}
      />
      <Select
        className="md:w-52 md:flex-none"
        aria-label={intl.formatMessage({
          id: "rank.table.domainFilter.country",
        })}
        value={filters.locationCode}
        onChange={(event) =>
          onChange({ ...filters, locationCode: event.target.value })
        }
        options={[
          {
            value: "all",
            label: intl.formatMessage({
              id: "rank.table.domainFilter.allCountries",
            }),
          },
          ...options.locations,
        ]}
      />
      {activeFilterCount > 0 && (
        <ClearFiltersButton count={activeFilterCount} onClick={onReset}>
          <FormattedMessage id="rank.table.domainFilter.clear" />
        </ClearFiltersButton>
      )}
    </div>
  );
}

function RangeFilter({
  title,
  minValue,
  maxValue,
  onMinChange,
  onMaxChange,
  step,
}: {
  title: string;
  minValue: string;
  maxValue: string;
  onMinChange: (v: string) => void;
  onMaxChange: (v: string) => void;
  step?: string;
}) {
  const intl = useIntl();
  const min = intl.formatMessage({ id: "rank.table.filter.min" });
  const max = intl.formatMessage({ id: "rank.table.filter.max" });
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <span className="text-[13px] font-medium">{title}</span>
      <InputGroup aria-label={title}>
        <Input
          aria-label={`${title}: ${min}`}
          placeholder={min}
          type="number"
          step={step}
          value={minValue}
          onChange={(e) => onMinChange(e.target.value)}
        />
        <Input
          aria-label={`${title}: ${max}`}
          placeholder={max}
          type="number"
          step={step}
          value={maxValue}
          onChange={(e) => onMaxChange(e.target.value)}
        />
      </InputGroup>
    </div>
  );
}
