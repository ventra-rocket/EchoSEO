import { useState, type FormEvent } from "react";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { FormattedMessage, useIntl } from "react-intl";
import {
  formatCountryLabel,
  formatModelLabel,
} from "@/client/features/ai-search/platformLabels";
import { AiSourceLabel } from "@/client/features/ai-search/components/AiSources";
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
  isSaving,
  onSave,
}: {
  projectId: string;
  settings: AiVisibilitySettings;
  /** No tracker saved yet: start from what this deployment and reader use. */
  isNew: boolean;
  sources: AiEngineSources;
  promptCount: number;
  isSaving: boolean;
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
    <form className="space-y-4" onSubmit={handleSubmit}>
      <div className="grid gap-3 md:grid-cols-3">
        <label className="flex flex-col">
          <span className="label-text mb-1 text-sm">
            <FormattedMessage id="aiVisibility.settings.brandName" />
          </span>
          <input
            className="input input-bordered input-sm w-full"
            value={brandName}
            maxLength={100}
            onChange={(event) => setBrandName(event.target.value)}
          />
        </label>
        <label className="flex flex-col">
          <span className="label-text mb-1 text-sm">
            <FormattedMessage id="aiVisibility.settings.brandDomain" />
          </span>
          <input
            className="input input-bordered input-sm w-full"
            value={brandDomain}
            maxLength={253}
            onChange={(event) => setBrandDomain(event.target.value)}
          />
        </label>
        <label className="flex flex-col">
          <span className="label-text mb-1 text-sm">
            <FormattedMessage id="aiVisibility.settings.aliases" />
          </span>
          <input
            className="input input-bordered input-sm w-full"
            value={aliases}
            onChange={(event) => setAliases(event.target.value)}
          />
          <span className="mt-1 text-xs text-base-content/60">
            <FormattedMessage id="aiVisibility.settings.aliasesHint" />
          </span>
        </label>
      </div>

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">
          <FormattedMessage id="aiVisibility.settings.competitors" />
        </legend>
        {competitors.map((row, index) => (
          <div
            key={index}
            className="grid gap-2 md:grid-cols-[1fr_1fr_1fr_auto]"
          >
            <input
              className="input input-bordered input-sm w-full"
              aria-label={intl.formatMessage({
                id: "aiVisibility.settings.competitorName",
              })}
              placeholder={intl.formatMessage({
                id: "aiVisibility.settings.competitorName",
              })}
              value={row.name}
              maxLength={100}
              onChange={(event) =>
                updateCompetitor(index, { name: event.target.value })
              }
            />
            <input
              className="input input-bordered input-sm w-full"
              aria-label={intl.formatMessage({
                id: "aiVisibility.settings.competitorDomain",
              })}
              placeholder={intl.formatMessage({
                id: "aiVisibility.settings.competitorDomain",
              })}
              value={row.domain}
              maxLength={253}
              onChange={(event) =>
                updateCompetitor(index, { domain: event.target.value })
              }
            />
            <input
              className="input input-bordered input-sm w-full"
              aria-label={intl.formatMessage({
                id: "aiVisibility.settings.competitorAliases",
              })}
              placeholder={intl.formatMessage({
                id: "aiVisibility.settings.competitorAliases",
              })}
              value={row.aliases}
              onChange={(event) =>
                updateCompetitor(index, { aliases: event.target.value })
              }
            />
            <button
              type="button"
              className="btn btn-ghost btn-sm btn-square"
              aria-label={intl.formatMessage({
                id: "aiVisibility.settings.removeCompetitor",
              })}
              onClick={() =>
                setCompetitors((current) =>
                  current.filter((_, i) => i !== index),
                )
              }
            >
              <Trash2 className="size-4" />
            </button>
          </div>
        ))}
        <div className="flex items-center gap-3">
          <button
            type="button"
            className="btn btn-ghost btn-sm gap-1"
            disabled={competitors.length >= AI_VISIBILITY_MAX_COMPETITORS}
            onClick={() =>
              setCompetitors((current) => [
                ...current,
                { name: "", domain: "", aliases: "" },
              ])
            }
          >
            <Plus className="size-4" />
            <FormattedMessage id="aiVisibility.settings.addCompetitor" />
          </button>
          <span className="text-xs text-base-content/60">
            <FormattedMessage
              id="aiVisibility.settings.competitorLimit"
              values={{ max: AI_VISIBILITY_MAX_COMPETITORS }}
            />
          </span>
        </div>
      </fieldset>

      <div className="grid gap-3 md:grid-cols-2">
        <fieldset>
          <legend className="mb-1 text-sm font-medium">
            <FormattedMessage id="aiVisibility.settings.engines" />
          </legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {AI_VISIBILITY_ENGINES.map((engine) => (
              <label key={engine} className="flex items-start gap-2 text-sm">
                <input
                  type="checkbox"
                  className="checkbox checkbox-sm mt-0.5"
                  disabled={!sources[engine] && !engines.includes(engine)}
                  checked={engines.includes(engine)}
                  onChange={(event) =>
                    setEngines((current) =>
                      event.target.checked
                        ? [...current, engine]
                        : current.filter((value) => value !== engine),
                    )
                  }
                />
                <span>
                  {formatModelLabel(engine)}
                  <span className="block text-xs text-base-content/60">
                    <AiSourceLabel source={sources[engine]} />
                  </span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <label className="flex flex-col items-start">
          <span className="label-text mb-1 text-sm">
            <FormattedMessage id="aiVisibility.settings.country" />
          </span>
          <select
            className="select select-bordered select-sm w-full max-w-xs"
            value={country}
            onChange={(event) => setCountry(event.target.value)}
          >
            <option value="">
              {intl.formatMessage({ id: "aiVisibility.settings.countryAny" })}
            </option>
            {WEB_SEARCH_COUNTRY_CODES.map((code) => (
              <option key={code} value={code}>
                {formatCountryLabel(code)}
              </option>
            ))}
          </select>
          {Object.values(sources).includes("cloro") ? (
            <span className="mt-1 text-xs text-base-content/60">
              <FormattedMessage id="aiVisibility.settings.countryHint" />
            </span>
          ) : null}
        </label>
      </div>

      <label className="flex items-start gap-3 rounded-lg border border-base-300 p-3">
        <input
          type="checkbox"
          className="toggle toggle-sm toggle-primary mt-0.5"
          checked={scheduleEnabled}
          onChange={(event) => setScheduleEnabled(event.target.checked)}
        />
        <span className="space-y-1 text-sm">
          <span className="block font-medium">
            <FormattedMessage id="aiVisibility.settings.schedule" />
          </span>
          <span className="block text-base-content/60">
            <FormattedMessage
              id="aiVisibility.settings.scheduleHint"
              values={{
                answers:
                  promptCount *
                  engines.filter((engine) => sources[engine]).length,
              }}
            />
          </span>
        </span>
      </label>

      {invalid ? (
        <p role="alert" className="text-sm text-error">
          <FormattedMessage id="aiVisibility.settings.validation" />
        </p>
      ) : null}

      <button
        type="submit"
        className="btn btn-primary btn-sm gap-2"
        disabled={isSaving}
      >
        {isSaving ? <Loader2 className="size-4 animate-spin" /> : null}
        <FormattedMessage id="aiVisibility.settings.save" />
      </button>
    </form>
  );
}
