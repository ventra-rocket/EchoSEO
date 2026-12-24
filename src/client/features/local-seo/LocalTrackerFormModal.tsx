import { useId, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { FormattedMessage, useIntl } from "react-intl";
import { toast } from "sonner";
import { LocationSelect } from "@/client/components/LocationSelect";
import {
  getLanguageCode,
  SERP_LANGUAGE_OPTIONS,
} from "@/client/features/keywords/locations";
import {
  getErrorCode,
  getLocalizedErrorMessage,
} from "@/client/lib/error-messages";
import { Alert } from "@/client/ui/alert";
import { Button } from "@/client/ui/button";
import { Dialog } from "@/client/ui/dialog";
import { Field } from "@/client/ui/input";
import { Select } from "@/client/ui/select";
import { Textarea } from "@/client/ui/textarea";
import {
  createLocalTracker,
  updateLocalTracker,
} from "@/serverFunctions/local-seo";
import {
  estimateLocalRunUsd,
  LOCAL_SCHEDULE_INTERVALS,
  maxLocalKeywordsForGrid,
  type LocalRankSource,
} from "@/shared/local-seo";
import type { LocalRankTracker } from "@/types/schemas/local-seo";
import { LocalAreaFields } from "./LocalAreaFields";
import { LocalBusinessFields } from "./LocalBusinessFields";
import { LocalRunCost } from "./LocalSource";
import { SCHEDULE_IDS } from "./localSeoLabels";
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
  /** Null when no connected service can search Google Maps. */
  source: LocalRankSource | null;
  onClose: () => void;
  onSaved: (trackerId: string) => void;
};

export function LocalTrackerFormModal({
  projectId,
  tracker,
  keywords,
  defaultLocationCode,
  source,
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
  });

  const canSave =
    !!input &&
    input.businessName.length > 0 &&
    keywordList.length > 0 &&
    !tooManyKeywords &&
    !save.isPending;

  return (
    <Dialog
      open
      sheet
      size="lg"
      className="max-h-[calc(100dvh-2rem)]"
      bodyClassName="px-5 pt-2 pb-5"
      onOpenChange={() => {
        if (!save.isPending) onClose();
      }}
      title={intl.formatMessage({
        id: tracker ? "localSeo.form.editTitle" : "localSeo.form.createTitle",
      })}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={save.isPending}>
            <FormattedMessage id="localSeo.action.cancel" />
          </Button>
          <Button
            type="submit"
            form={fieldId}
            loading={save.isPending}
            disabled={!canSave && !save.isPending}
          >
            <FormattedMessage
              id={tracker ? "localSeo.action.save" : "localSeo.action.create"}
            />
          </Button>
        </>
      }
    >
      <form
        id={fieldId}
        className="flex flex-col gap-5"
        onSubmit={(event) => {
          event.preventDefault();
          if (canSave) save.mutate();
        }}
      >
        <LocalBusinessFields draft={draft} onChange={patch} />

        <LocalAreaFields draft={draft} onChange={patch} />

        <div className="grid grid-cols-1 gap-4 border-t border-border pt-5 sm:grid-cols-2">
          <div
            className="flex flex-col gap-1.5"
            role="group"
            aria-labelledby={`${fieldId}-country`}
          >
            <span id={`${fieldId}-country`} className="text-[13px] font-medium">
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
          <Field
            id={`${fieldId}-1`}
            label={intl.formatMessage({ id: "localSeo.form.language" })}
          >
            <Select
              id={`${fieldId}-1`}
              value={draft.languageCode}
              onChange={(event) => patch({ languageCode: event.target.value })}
              options={SERP_LANGUAGE_OPTIONS.map((language) => ({
                value: language.code,
                label: language.label,
              }))}
            />
          </Field>
          <Field
            id={`${fieldId}-2`}
            className="sm:col-span-2"
            label={intl.formatMessage(
              { id: "localSeo.form.keywords" },
              { max: maxKeywords },
            )}
            error={
              tooManyKeywords
                ? intl.formatMessage(
                    { id: "localSeo.form.tooManyKeywords" },
                    { max: maxKeywords, size: draft.gridSize },
                  )
                : undefined
            }
          >
            <Textarea
              id={`${fieldId}-2`}
              minRows={4}
              value={draft.keywordsText}
              onChange={(event) => patch({ keywordsText: event.target.value })}
            />
          </Field>
          <Field
            id={`${fieldId}-3`}
            className="sm:col-span-2"
            label={intl.formatMessage({ id: "localSeo.form.schedule" })}
            hint={
              draft.scheduleInterval === "manual"
                ? undefined
                : intl.formatMessage({ id: "localSeo.estimate.scheduled" })
            }
          >
            <Select
              id={`${fieldId}-3`}
              value={draft.scheduleInterval}
              onChange={(event) => {
                const value = LOCAL_SCHEDULE_INTERVALS.find(
                  (interval) => interval === event.target.value,
                );
                if (value) patch({ scheduleInterval: value });
              }}
              options={LOCAL_SCHEDULE_INTERVALS.map((interval) => ({
                value: interval,
                label: intl.formatMessage({ id: SCHEDULE_IDS[interval] }),
              }))}
            />
          </Field>
        </div>

        <p className="rounded-xl bg-muted/70 px-4 py-3 text-[13px] text-muted-foreground">
          <FormattedMessage
            id="localSeo.estimate.perRun"
            values={{
              points: estimate.points,
              keywords: keywordList.length,
              searches: estimate.searches,
            }}
          />
          {source ? (
            <>
              {" "}
              <LocalRunCost source={source} dataforseoUsd={estimate.costUsd} />
            </>
          ) : null}
        </p>

        {save.isError ? (
          <Alert tone="danger">
            {getErrorCode(save.error) === "CONFLICT"
              ? intl.formatMessage({ id: "localSeo.error.runActive" })
              : getLocalizedErrorMessage(
                  intl,
                  save.error,
                  intl.formatMessage({ id: "localSeo.form.saveError" }),
                )}
          </Alert>
        ) : null}
      </form>
    </Dialog>
  );
}
