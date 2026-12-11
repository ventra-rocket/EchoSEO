import { useIntl } from "react-intl";
import type { Report } from "@/client/features/search-performance/SearchPerformanceColumns";
import type { FilterInput } from "@/client/features/search-performance/searchPerformanceQueries";
import type { MessageId } from "@/client/i18n/messages";
import {
  GSC_BRANDED_CLASSIFICATIONS,
  type GscBrandedClassification,
} from "@/shared/gsc";
import {
  GSC_DEVICES,
  SEARCH_PERFORMANCE_RANGES,
  SEARCH_PERFORMANCE_TYPES,
  type SearchPerformanceDateRange,
  type SearchPerformanceDevice,
  type SearchPerformanceType,
  SEARCH_PERFORMANCE_SCOPES,
  searchSupportsQueries,
  searchTypeSupportsGenerativeAi,
  type SearchPerformanceScope,
} from "@/types/schemas/search-performance";

const SCOPE_MESSAGE_IDS: Record<SearchPerformanceScope, MessageId> = {
  overall: "searchPerf.scope.overall",
  generativeAi: "searchPerf.scope.generativeAi",
};

const TYPE_MESSAGE_IDS: Record<SearchPerformanceType, MessageId> = {
  web: "searchPerf.searchType.web",
  webMultimodal: "searchPerf.searchType.webMultimodal",
  discover: "searchPerf.searchType.discover",
  googleNews: "searchPerf.searchType.googleNews",
};

const RANGE_MESSAGE_IDS: Record<SearchPerformanceDateRange, MessageId> = {
  last_7_days: "searchPerf.range.last7Days",
  last_28_days: "searchPerf.range.last28Days",
  last_3_months: "searchPerf.range.last3Months",
};

const DEVICE_MESSAGE_IDS: Record<SearchPerformanceDevice, MessageId> = {
  DESKTOP: "searchPerf.device.desktop",
  MOBILE: "searchPerf.device.mobile",
  TABLET: "searchPerf.device.tablet",
};

const BRAND_MESSAGE_IDS: Record<GscBrandedClassification, MessageId> = {
  BRANDED: "searchPerf.brand.branded",
  NON_BRANDED: "searchPerf.brand.nonBranded",
};

// Sentinel for "no filter" in the selects; never sent to the server.
const ALL = "ALL";

const SELECT_CLASS = "select select-bordered select-sm w-36";

/**
 * Search type, scope, device, country, brand, and date range selects of the
 * toolbar. Generative AI performance has no query/brand rows, Discover has no
 * device filter, and Google News has no generative AI scope.
 */
export function SearchPerformanceSelects({
  filters,
  report,
  onChange,
}: {
  filters: FilterInput;
  report: Report;
  onChange: (update: Partial<FilterInput>) => void;
}) {
  const intl = useIntl();
  const supportsQueries = searchSupportsQueries(
    filters.searchType,
    filters.scope,
  );
  const hasQueryFilter = Boolean(filters.queryFilter);
  // Google doesn't split this property's queries by brand. A brand already
  // chosen stays visible so it can be cleared.
  const brandUnavailable =
    report.brandClassified === false && report.totals.impressions > 0;
  const showBrand =
    supportsQueries && (Boolean(filters.brand) || !brandUnavailable);
  const country = filters.country;

  return (
    <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
      <select
        className={SELECT_CLASS}
        value={filters.searchType}
        onChange={(event) => {
          const next = SEARCH_PERFORMANCE_TYPES.find(
            (type) => type === event.target.value,
          );
          if (!next) return;
          const scope = searchTypeSupportsGenerativeAi(next)
            ? filters.scope
            : "overall";
          onChange({
            searchType: next,
            scope,
            // Only overall Web has queries to filter or classify by brand.
            ...(!searchSupportsQueries(next, scope)
              ? { queryFilter: undefined, brand: undefined }
              : {}),
            ...(next === "discover" ? { device: undefined } : {}),
          });
        }}
        aria-label={intl.formatMessage({ id: "searchPerf.filter.searchType" })}
      >
        {SEARCH_PERFORMANCE_TYPES.map((type) => (
          <option key={type} value={type}>
            {intl.formatMessage({ id: TYPE_MESSAGE_IDS[type] })}
          </option>
        ))}
      </select>
      {searchTypeSupportsGenerativeAi(filters.searchType) ? (
        <select
          className={SELECT_CLASS}
          value={filters.scope}
          onChange={(event) => {
            const next = SEARCH_PERFORMANCE_SCOPES.find(
              (scope) => scope === event.target.value,
            );
            if (next) {
              onChange({
                scope: next,
                ...(next === "generativeAi"
                  ? { queryFilter: undefined, brand: undefined }
                  : {}),
              });
            }
          }}
          aria-label={intl.formatMessage({ id: "searchPerf.filter.scope" })}
        >
          {SEARCH_PERFORMANCE_SCOPES.map((scope) => (
            <option key={scope} value={scope}>
              {intl.formatMessage({ id: SCOPE_MESSAGE_IDS[scope] })}
            </option>
          ))}
        </select>
      ) : null}
      {filters.searchType === "discover" ? null : (
        <select
          className={SELECT_CLASS}
          value={filters.device ?? ALL}
          onChange={(event) =>
            onChange({
              device: GSC_DEVICES.find(
                (device) => device === event.target.value,
              ),
            })
          }
          aria-label={intl.formatMessage({ id: "searchPerf.filter.device" })}
        >
          <option value={ALL}>
            {intl.formatMessage({ id: "searchPerf.filter.allDevices" })}
          </option>
          {GSC_DEVICES.map((device) => (
            <option key={device} value={device}>
              {intl.formatMessage({ id: DEVICE_MESSAGE_IDS[device] })}
            </option>
          ))}
        </select>
      )}
      <select
        className={SELECT_CLASS}
        value={country ?? ALL}
        onChange={(event) =>
          onChange({
            country:
              event.target.value === ALL ? undefined : event.target.value,
          })
        }
        aria-label={intl.formatMessage({ id: "searchPerf.filter.country" })}
      >
        <option value={ALL}>
          {intl.formatMessage({ id: "searchPerf.filter.allCountries" })}
        </option>
        {/* Keep the chosen country listed when the filtered breakdown no
            longer returns it. */}
        {country && !report.countries.some((row) => row.key === country) ? (
          <option value={country}>{country.toUpperCase()}</option>
        ) : null}
        {report.countries.map((row) => (
          <option key={row.key} value={row.key}>
            {row.key.toUpperCase()}
          </option>
        ))}
      </select>
      {showBrand ? (
        <select
          className={SELECT_CLASS}
          value={filters.brand ?? ALL}
          disabled={hasQueryFilter}
          title={
            hasQueryFilter
              ? intl.formatMessage({
                  id: "searchPerf.filter.brandQueryConflict",
                })
              : undefined
          }
          onChange={(event) =>
            onChange({
              brand: GSC_BRANDED_CLASSIFICATIONS.find(
                (brand) => brand === event.target.value,
              ),
            })
          }
          aria-label={intl.formatMessage({ id: "searchPerf.filter.brand" })}
        >
          <option value={ALL}>
            {intl.formatMessage({ id: "searchPerf.filter.allQueries" })}
          </option>
          {GSC_BRANDED_CLASSIFICATIONS.map((brand) => (
            <option key={brand} value={brand}>
              {intl.formatMessage({ id: BRAND_MESSAGE_IDS[brand] })}
            </option>
          ))}
        </select>
      ) : null}
      <select
        className={SELECT_CLASS}
        value={filters.dateRange}
        onChange={(event) => {
          const next = SEARCH_PERFORMANCE_RANGES.find(
            (range) => range === event.target.value,
          );
          if (next) onChange({ dateRange: next });
        }}
        aria-label={intl.formatMessage({ id: "searchPerf.filter.dateRange" })}
      >
        {SEARCH_PERFORMANCE_RANGES.map((range) => (
          <option key={range} value={range}>
            {intl.formatMessage({ id: RANGE_MESSAGE_IDS[range] })}
          </option>
        ))}
      </select>
    </div>
  );
}
