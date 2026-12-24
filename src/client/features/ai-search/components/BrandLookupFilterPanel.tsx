import { RotateCcw } from "lucide-react";
import { useIntl } from "react-intl";
import type { CitationTab } from "@/client/features/ai-search/brandLookupFilterTypes";
import { PLATFORM_SHORT_LABEL } from "@/client/features/ai-search/platformLabels";
import type { BrandLookupFiltersState } from "@/client/features/ai-search/useBrandLookupFilters";
import { Badge } from "@/client/ui/badge";
import { Button } from "@/client/ui/button";
import { Field, Input } from "@/client/ui/input";
import { SegmentedControl } from "@/client/ui/segmented-control";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyForm = { Field: React.ComponentType<any> };

/** What this panel reads of a TanStack form field. */
type TextField = {
  state: { value: string };
  handleChange: (value: string) => void;
};

function FilterTextInput({
  form,
  name,
  label,
  placeholder,
}: {
  form: AnyForm;
  name: string;
  label: string;
  placeholder: string;
}) {
  const id = `brand-lookup-filter-${name}`;
  return (
    <form.Field name={name}>
      {(field: TextField) => (
        <Field id={id} label={label}>
          <Input
            id={id}
            placeholder={placeholder}
            value={field.state.value}
            onChange={(event) => field.handleChange(event.target.value)}
          />
        </Field>
      )}
    </form.Field>
  );
}

function FilterRangeInputs({
  form,
  title,
  minName,
  maxName,
}: {
  form: AnyForm;
  title: string;
  minName: string;
  maxName: string;
}) {
  const intl = useIntl();
  return (
    <fieldset>
      <legend className="mb-1.5 text-[13px] font-medium">{title}</legend>
      <div className="grid w-52 grid-cols-2 gap-2">
        {[
          { name: minName, id: "aiCitations.filterPanel.min" as const },
          { name: maxName, id: "aiCitations.filterPanel.max" as const },
        ].map(({ name, id }) => {
          const label = intl.formatMessage({ id });
          return (
            <form.Field key={name} name={name}>
              {(field: TextField) => (
                <Input
                  type="number"
                  aria-label={`${title}: ${label}`}
                  placeholder={label}
                  value={field.state.value}
                  onChange={(event) => field.handleChange(event.target.value)}
                />
              )}
            </form.Field>
          );
        })}
      </div>
    </fieldset>
  );
}

function PlatformToggle({ form }: { form: AnyForm }) {
  const intl = useIntl();
  const label = intl.formatMessage({
    id: "aiCitations.filterPanel.platformLabel",
  });
  return (
    <div>
      <p className="mb-1.5 text-[13px] font-medium">{label}</p>
      <form.Field name="platform">
        {(field: TextField) => (
          <SegmentedControl
            aria-label={label}
            value={field.state.value}
            onValueChange={field.handleChange}
            options={(["", "chat_gpt", "google"] as const).map((value) => ({
              value,
              label:
                value === ""
                  ? intl.formatMessage({
                      id: "aiCitations.filterPanel.platformAll",
                    })
                  : PLATFORM_SHORT_LABEL[value],
            }))}
          />
        )}
      </form.Field>
    </div>
  );
}

function TopPagesFilters({
  form,
}: {
  form: BrandLookupFiltersState["pages"]["form"];
}) {
  const intl = useIntl();
  return (
    <>
      <div className="grid gap-4 lg:grid-cols-2">
        <FilterTextInput
          form={form}
          name="include"
          label={intl.formatMessage({
            id: "aiCitations.filterPanel.includeLabel",
          })}
          placeholder={intl.formatMessage({
            id: "aiCitations.filterPanel.pages.includePlaceholder",
          })}
        />
        <FilterTextInput
          form={form}
          name="exclude"
          label={intl.formatMessage({
            id: "aiCitations.filterPanel.excludeLabel",
          })}
          placeholder={intl.formatMessage({
            id: "aiCitations.filterPanel.pages.excludePlaceholder",
          })}
        />
      </div>

      <div className="flex flex-wrap items-start gap-x-6 gap-y-4">
        <PlatformToggle form={form} />
        <FilterRangeInputs
          form={form}
          title={intl.formatMessage({
            id: "aiCitations.filterPanel.pages.mentionsTitle",
          })}
          minName="minMentions"
          maxName="maxMentions"
        />
      </div>
    </>
  );
}

function QueriesFilters({
  form,
}: {
  form: BrandLookupFiltersState["queries"]["form"];
}) {
  const intl = useIntl();
  return (
    <>
      <div className="grid gap-4 lg:grid-cols-2">
        <FilterTextInput
          form={form}
          name="include"
          label={intl.formatMessage({
            id: "aiCitations.filterPanel.includeLabel",
          })}
          placeholder={intl.formatMessage({
            id: "aiCitations.filterPanel.queries.includePlaceholder",
          })}
        />
        <FilterTextInput
          form={form}
          name="exclude"
          label={intl.formatMessage({
            id: "aiCitations.filterPanel.excludeLabel",
          })}
          placeholder={intl.formatMessage({
            id: "aiCitations.filterPanel.queries.excludePlaceholder",
          })}
        />
      </div>

      <div className="flex flex-wrap items-start gap-x-6 gap-y-4">
        <PlatformToggle form={form} />
        <FilterRangeInputs
          form={form}
          title={intl.formatMessage({
            id: "aiCitations.filterPanel.queries.volumeTitle",
          })}
          minName="minVolume"
          maxName="maxVolume"
        />
      </div>
    </>
  );
}

export function BrandLookupFilterPanel({
  activeTab,
  filters,
}: {
  activeTab: CitationTab;
  filters: BrandLookupFiltersState;
}) {
  const intl = useIntl();
  const current = filters[activeTab];

  return (
    <div className="space-y-4 border-b border-border bg-muted/30 px-5 py-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <p className="text-sm font-semibold">
            {intl.formatMessage({ id: "aiCitations.filterPanel.heading" })}
          </p>
          {current.activeFilterCount > 0 ? (
            <Badge size="sm" tone="success">
              {intl.formatMessage(
                { id: "aiCitations.filterPanel.activeCount" },
                { count: current.activeFilterCount },
              )}
            </Badge>
          ) : null}
        </div>
        <Button
          variant="ghost"
          size="sm"
          icon={<RotateCcw />}
          onClick={current.reset}
          disabled={current.activeFilterCount === 0}
        >
          {intl.formatMessage({ id: "aiCitations.filterPanel.clearAll" })}
        </Button>
      </div>

      {activeTab === "pages" ? (
        <TopPagesFilters form={filters.pages.form} />
      ) : null}
      {activeTab === "queries" ? (
        <QueriesFilters form={filters.queries.form} />
      ) : null}
    </div>
  );
}
