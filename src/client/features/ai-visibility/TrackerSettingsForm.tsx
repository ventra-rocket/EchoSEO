import { useState, type FormEvent } from "react";
import { Plus, Trash2 } from "lucide-react";
import { FormattedMessage, useIntl } from "react-intl";
import { EngineChoices } from "@/client/features/ai-search/components/EngineChoices";
import { formatCountryLabel } from "@/client/features/ai-search/platformLabels";
import { Alert } from "@/client/ui/alert";
import { Button } from "@/client/ui/button";
import { Field, Input } from "@/client/ui/input";
import { Select } from "@/client/ui/select";
import { Switch } from "@/client/ui/switch";
import type { AiEngineSources } from "@/shared/ai-answer-source";
import {
  AI_VISIBILITY_ENGINES,
  AI_VISIBILITY_MAX_COMPETITORS,
} from "@/shared/ai-visibility";
import {
  WEB_SEARCH_COUNTRY_CODES,
  webSearchCountryCodeSchema,
} from "@/types/schemas/ai-search";
import type {
  AiVisibilityEngineValue,
  AiVisibilitySettings,
  AiVisibilitySettingsInput,
} from "@/types/schemas/ai-visibility";

type CompetitorDraft = { name: string; domain: string; aliases: string };

function splitAliases(value: string) {
  return value
    .split(",")
    .map((alias) => alias.trim())
    .filter((alias) => alias.length > 0);
}

const COMPETITOR_FIELDS = [
  {
    key: "name",
    labelId: "aiVisibility.settings.competitorName",
    maxLength: 100,
  },
  {
    key: "domain",
    labelId: "aiVisibility.settings.competitorDomain",
    maxLength: 253,
  },
  {
    key: "aliases",
    labelId: "aiVisibility.settings.competitorAliases",
    maxLength: undefined,
  },
] as const;

/** The form has no button of its own; one outside it submits by this id. */
export const TRACKER_SETTINGS_FORM_ID = "ai-visibility-settings";

/**
 * Brand, competitors, engines, web-search country and the opt-in weekly
 * schedule. Saving never spends credits; the schedule hint says what each
 * weekly check will ask for before the user turns it on.
 */
export function TrackerSettingsForm({
  projectId,
  settings,
  isNew,
  sources,
  promptCount,
  onSave,
}: {
  projectId: string;
  settings: AiVisibilitySettings;
  /** No tracker saved yet: start from what this deployment and reader use. */
  isNew: boolean;
  sources: AiEngineSources;
  promptCount: number;
  onSave: (input: AiVisibilitySettingsInput) => void;
}) {
  const intl = useIntl();
  const [brandName, setBrandName] = useState(settings.brandName);
  const [brandDomain, setBrandDomain] = useState(settings.brandDomain);
  const [aliases, setAliases] = useState(settings.brandAliases.join(", "));
  const [competitors, setCompetitors] = useState<CompetitorDraft[]>(
    settings.competitors.map((competitor) => ({
      ...competitor,
      aliases: competitor.aliases.join(", "),
    })),
  );
  const [engines, setEngines] = useState<AiVisibilityEngineValue[]>(
    isNew
      ? AI_VISIBILITY_ENGINES.filter((engine) => sources[engine])
      : settings.engines,
  );
  const [country, setCountry] = useState(
    settings.webSearchCountryCode ??
      (isNew && intl.locale.startsWith("vi") ? "VN" : ""),
  );
  const [scheduleEnabled, setScheduleEnabled] = useState(
    settings.scheduleEnabled,
  );
  const [invalid, setInvalid] = useState(false);

  const updateCompetitor = (index: number, patch: Partial<CompetitorDraft>) =>
    setCompetitors((current) =>
      current.map((row, i) => (i === index ? { ...row, ...patch } : row)),
    );

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const filled = competitors.filter(
      (row) => row.name.trim() || row.domain.trim(),
    );
    if (
      brandName.trim().length < 2 ||
      !brandDomain.trim() ||
      engines.length === 0 ||
      filled.some((row) => row.name.trim().length < 2 || !row.domain.trim())
    ) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    const parsedCountry = webSearchCountryCodeSchema.safeParse(country);
    onSave({
      projectId,
      brandName: brandName.trim(),
      brandDomain: brandDomain.trim(),
      brandAliases: splitAliases(aliases),
      competitors: filled.map((row) => ({
        name: row.name.trim(),
        domain: row.domain.trim(),
        aliases: splitAliases(row.aliases),
      })),
      engines,
      webSearchCountryCode: parsedCountry.success ? parsedCountry.data : null,
      scheduleEnabled,
    });
  };

  return (
    <form
      id={TRACKER_SETTINGS_FORM_ID}
      className="space-y-6"
      onSubmit={handleSubmit}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          id="ai-visibility-brand"
          label={<FormattedMessage id="aiVisibility.settings.brandName" />}
        >
          <Input
            id="ai-visibility-brand"
            size="lg"
            value={brandName}
            maxLength={100}
            onChange={(event) => setBrandName(event.target.value)}
          />
        </Field>
        <Field
          id="ai-visibility-domain"
          label={<FormattedMessage id="aiVisibility.settings.brandDomain" />}
        >
          <Input
            id="ai-visibility-domain"
            size="lg"
            value={brandDomain}
            maxLength={253}
            onChange={(event) => setBrandDomain(event.target.value)}
          />
        </Field>
        <Field
          id="ai-visibility-aliases"
          className="sm:col-span-2"
          label={<FormattedMessage id="aiVisibility.settings.aliases" />}
          hint={<FormattedMessage id="aiVisibility.settings.aliasesHint" />}
        >
          <Input
            id="ai-visibility-aliases"
            size="lg"
            value={aliases}
            onChange={(event) => setAliases(event.target.value)}
          />
        </Field>
      </div>

      <fieldset className="min-w-0">
        <legend className="mb-2 text-[13px] font-medium">
          <FormattedMessage id="aiVisibility.settings.competitors" />
          <span className="ml-2 font-normal text-muted-foreground">
            <FormattedMessage
              id="aiVisibility.settings.competitorLimit"
              values={{ max: AI_VISIBILITY_MAX_COMPETITORS }}
            />
          </span>
        </legend>
        <div className="space-y-3 sm:space-y-2">
          {competitors.map((row, index) => (
            <div key={index} className="flex items-start gap-2">
              <div className="grid min-w-0 flex-1 gap-2 sm:grid-cols-3">
                {COMPETITOR_FIELDS.map(({ key, labelId, maxLength }) => {
                  const label = intl.formatMessage({ id: labelId });
                  return (
                    <Input
                      key={key}
                      size="lg"
                      aria-label={label}
                      placeholder={label}
                      value={row[key]}
                      maxLength={maxLength}
                      onChange={(event) =>
                        updateCompetitor(index, { [key]: event.target.value })
                      }
                    />
                  );
                })}
              </div>
              <Button
                variant="ghost"
                size="lg"
                icon={<Trash2 />}
                aria-label={intl.formatMessage({
                  id: "aiVisibility.settings.removeCompetitor",
                })}
                onClick={() =>
                  setCompetitors((current) =>
                    current.filter((_, i) => i !== index),
                  )
                }
              />
            </div>
          ))}
          <Button
            variant="secondary"
            icon={<Plus />}
            disabled={competitors.length >= AI_VISIBILITY_MAX_COMPETITORS}
            onClick={() =>
              setCompetitors((current) => [
                ...current,
                { name: "", domain: "", aliases: "" },
              ])
            }
          >
            <FormattedMessage id="aiVisibility.settings.addCompetitor" />
          </Button>
        </div>
      </fieldset>

      <EngineChoices
        legend={<FormattedMessage id="aiVisibility.settings.engines" />}
        value={engines}
        sources={sources}
        onChange={setEngines}
      />

      <Field
        id="ai-visibility-country"
        className="max-w-sm"
        label={<FormattedMessage id="aiVisibility.settings.country" />}
        hint={
          Object.values(sources).includes("cloro") ? (
            <FormattedMessage id="aiVisibility.settings.countryHint" />
          ) : null
        }
      >
        <Select
          id="ai-visibility-country"
          size="lg"
          value={country}
          onChange={(event) => setCountry(event.target.value)}
          options={[
            {
              value: "",
              label: intl.formatMessage({
                id: "aiVisibility.settings.countryAny",
              }),
            },
            ...WEB_SEARCH_COUNTRY_CODES.map((code) => ({
              value: code,
              label: formatCountryLabel(code),
            })),
          ]}
        />
      </Field>

      <div className="flex items-start justify-between gap-4 rounded-xl border border-border px-4 py-3.5">
        <label htmlFor="ai-visibility-schedule" className="text-sm">
          <span className="block font-medium">
            <FormattedMessage id="aiVisibility.settings.schedule" />
          </span>
          <span className="mt-0.5 block text-[13px] text-muted-foreground">
            <FormattedMessage
              id="aiVisibility.settings.scheduleHint"
              values={{
                answers:
                  promptCount *
                  engines.filter((engine) => sources[engine]).length,
              }}
            />
          </span>
        </label>
        <Switch
          id="ai-visibility-schedule"
          checked={scheduleEnabled}
          onCheckedChange={setScheduleEnabled}
        />
      </div>

      {invalid ? (
        <Alert tone="danger">
          <FormattedMessage id="aiVisibility.settings.validation" />
        </Alert>
      ) : null}
    </form>
  );
}
