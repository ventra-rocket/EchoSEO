import { useId, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Loader2, X } from "lucide-react";
import { FormattedMessage, useIntl } from "react-intl";
import { toast } from "sonner";
import { Modal } from "@/client/components/Modal";
import { LocationSelect } from "@/client/components/LocationSelect";
import {
  getLanguageCode,
  SERP_LANGUAGE_OPTIONS,
} from "@/client/features/keywords/locations";
import {
  getErrorCode,
  getLocalizedErrorMessage,
} from "@/client/lib/error-messages";
import {
  createLocalTracker,
  updateLocalTracker,
} from "@/serverFunctions/local-seo";
import {
  estimateLocalRunUsd,
  LOCAL_SCHEDULE_INTERVALS,
  maxLocalKeywordsForGrid,
} from "@/shared/local-seo";
import type { LocalRankTracker } from "@/types/schemas/local-seo";
import { LocalAreaFields } from "./LocalAreaFields";
import { LocalBusinessFields } from "./LocalBusinessFields";
import { formatUsd, SCHEDULE_IDS } from "./localSeoLabels";
import {
  countryOf,
  defaultDistanceUnit,
  draftFromTracker,
  draftToInput,
  parseDraftKeywords,
  type LocalTrackerDraft,
} from "./localTrackerDraft";

type Props = {
  projectId: string;
  tracker: LocalRankTracker | null;
  keywords: string[];
  defaultLocationCode?: number;
  onClose: () => void;
  onSaved: (trackerId: string) => void;
};

export function LocalTrackerFormModal({
  projectId,
  tracker,
  keywords,
  defaultLocationCode,
  onClose,
  onSaved,
}: Props) {
  const intl = useIntl();
  const fieldId = useId();
  const [draft, setDraft] = useState<LocalTrackerDraft>(() =>
    draftFromTracker(tracker, keywords, defaultLocationCode),
  );
  const patch = (next: Partial<LocalTrackerDraft>) =>
    setDraft((current) => ({ ...current, ...next }));

  const keywordList = parseDraftKeywords(draft.keywordsText);
  const maxKeywords = maxLocalKeywordsForGrid(draft.gridSize);
  const estimate = estimateLocalRunUsd(draft.gridSize, keywordList.length);
  const input = draftToInput(draft);
  const tooManyKeywords = keywordList.length > maxKeywords;

  const save = useMutation({
    mutationFn: async () => {
      if (!input) throw new Error("invalid center");
      if (tracker) {
        await updateLocalTracker({
          data: { ...input, projectId, trackerId: tracker.id },
        });
        return tracker.id;
      }
      const created = await createLocalTracker({
        data: { ...input, projectId },
      });
      return created.trackerId;
    },
    onSuccess: (trackerId) => {
      toast.success(
        intl.formatMessage({
          id: tracker
            ? "localSeo.form.updatedToast"
            : "localSeo.form.createdToast",
        }),
      );
      onSaved(trackerId);
    },
    onError: (error) => {
      toast.error(
        getErrorCode(error) === "CONFLICT"
          ? intl.formatMessage({ id: "localSeo.error.runActive" })
          : getLocalizedErrorMessage(
              intl,
              error,
              intl.formatMessage({ id: "localSeo.form.saveError" }),
            ),
      );
    },
  });

  const canSave =
    !!input &&
    input.businessName.length > 0 &&
    keywordList.length > 0 &&
    !tooManyKeywords &&
    !save.isPending;

  return (
    <Modal
      maxWidth="max-w-2xl"
      onClose={onClose}
      labelledBy="local-tracker-form-title"
    >
      <div className="flex items-center justify-between">
        <h2 id="local-tracker-form-title" className="text-lg font-semibold">
          <FormattedMessage
            id={
              tracker ? "localSeo.form.editTitle" : "localSeo.form.createTitle"
            }
          />
        </h2>
        <button
          type="button"
          className="btn btn-ghost btn-sm btn-square"
          onClick={onClose}
          aria-label={intl.formatMessage({ id: "localSeo.action.close" })}
        >
          <X className="size-4" />
        </button>
      </div>

      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (canSave) save.mutate();
        }}
      >
        <LocalBusinessFields draft={draft} onChange={patch} />

        <LocalAreaFields draft={draft} onChange={patch} />

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div
            className="form-control"
            role="group"
            aria-labelledby={`${fieldId}-country`}
          >
            <span id={`${fieldId}-country`} className="label-text mb-1 text-xs">
              <FormattedMessage id="localSeo.form.country" />
            </span>
            <LocationSelect
              value={draft.locationCode}
              onChange={(locationCode) => {
                patch({
                  locationCode,
                  languageCode: getLanguageCode(locationCode),
                  ...(!tracker && {
                    distanceUnit: defaultDistanceUnit(countryOf(locationCode)),
                  }),
                });
              }}
            />
          </div>
          <label htmlFor={`${fieldId}-1`} className="form-control">
            <span className="label-text mb-1 text-xs">
              <FormattedMessage id="localSeo.form.language" />
            </span>
            <select
              id={`${fieldId}-1`}
              className="select select-bordered select-sm w-full"
              value={draft.languageCode}
              onChange={(event) => patch({ languageCode: event.target.value })}
            >
              {SERP_LANGUAGE_OPTIONS.map((language) => (
                <option key={language.code} value={language.code}>
                  {language.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <label htmlFor={`${fieldId}-2`} className="form-control">
          <span className="label-text mb-1 text-xs">
            <FormattedMessage
              id="localSeo.form.keywords"
              values={{ max: maxKeywords }}
            />
          </span>
          <textarea
            id={`${fieldId}-2`}
            className={`textarea textarea-bordered w-full text-sm ${tooManyKeywords ? "textarea-error" : ""}`}
            rows={4}
            value={draft.keywordsText}
            onChange={(event) => patch({ keywordsText: event.target.value })}
          />
          {tooManyKeywords && (
            <span className="mt-1 text-xs text-error">
              <FormattedMessage
                id="localSeo.form.tooManyKeywords"
                values={{ max: maxKeywords, size: draft.gridSize }}
              />
            </span>
          )}
        </label>

        <label htmlFor={`${fieldId}-3`} className="form-control">
          <span className="label-text mb-1 text-xs">
            <FormattedMessage id="localSeo.form.schedule" />
          </span>
          <select
            id={`${fieldId}-3`}
            className="select select-bordered select-sm w-full"
            value={draft.scheduleInterval}
            onChange={(event) => {
              const value = LOCAL_SCHEDULE_INTERVALS.find(
                (interval) => interval === event.target.value,
              );
              if (value) patch({ scheduleInterval: value });
            }}
          >
            {LOCAL_SCHEDULE_INTERVALS.map((interval) => (
              <option key={interval} value={interval}>
                {intl.formatMessage({ id: SCHEDULE_IDS[interval] })}
              </option>
            ))}
          </select>
        </label>

        <div className="rounded-lg bg-base-200/50 px-3 py-2.5 text-xs text-base-content/70">
          <FormattedMessage
            id="localSeo.estimate.perRun"
            values={{
              points: estimate.points,
              keywords: keywordList.length,
              searches: estimate.searches,
              cost: (
                <span className="font-mono font-semibold text-base-content">
                  {formatUsd(intl, estimate.costUsd)}
                </span>
              ),
            }}
          />
          {draft.scheduleInterval !== "manual" && (
            <div className="mt-0.5">
              <FormattedMessage id="localSeo.estimate.scheduled" />
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2">
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onClose}
          >
            <FormattedMessage id="localSeo.action.cancel" />
          </button>
          <button
            type="submit"
            className="btn btn-primary btn-sm"
            disabled={!canSave}
          >
            {save.isPending && <Loader2 className="size-4 animate-spin" />}
            <FormattedMessage
              id={tracker ? "localSeo.action.save" : "localSeo.action.create"}
            />
          </button>
        </div>
      </form>
    </Modal>
  );
}
