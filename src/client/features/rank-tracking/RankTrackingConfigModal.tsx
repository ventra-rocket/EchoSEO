import { useState } from "react";
import { toast } from "sonner";
import { useMutation } from "@tanstack/react-query";
import { FormattedMessage, useIntl } from "react-intl";
import {
  createRankTrackingConfig,
  updateRankTrackingConfig,
} from "@/serverFunctions/rank-tracking";
import { Loader2, X } from "lucide-react";
import { Modal } from "@/client/components/Modal";
import { getLocalizedErrorMessage } from "@/client/lib/error-messages";
import { captureClientEvent } from "@/client/lib/posthog";
import type { RankTrackingConfig } from "@/types/schemas/rank-tracking";
import { domainField, normalizeDomain } from "@/types/schemas/domain";
import {
  DEFAULT_LOCATION_CODE,
  SERP_LANGUAGE_OPTIONS,
  getLanguageCode,
} from "@/client/features/keywords/locations";
import { LocationSelect } from "@/client/components/LocationSelect";
import { KeywordSuggestionStep } from "./KeywordSuggestionStep";
import { CostEstimateNote } from "./CostEstimateNote";
import {
  DevicesField,
  ScheduleFieldGroup,
  DepthField,
} from "./RankTrackingConfigFields";
import { browserTimeZone, initialScheduleDraft } from "./scheduleTime";
import {
  CopyKeywordsField,
  LockedMarketField,
} from "./RankTrackingMarketFields";

type Props = {
  projectId: string;
  existingConfig?: RankTrackingConfig | null;
  /** Add another country or language for this tracker's domain. */
  addLocationFrom?: { config: RankTrackingConfig; keywordCount: number };
  onClose: () => void;
  onSaved: (createdConfigId?: string) => void;
  onConfigCreated?: () => void;
};

export function RankTrackingConfigModal({
  projectId,
  existingConfig,
  addLocationFrom,
  onClose,
  onSaved,
  onConfigCreated,
}: Props) {
  const intl = useIntl();
  const isEdit = !!existingConfig;
  // Settings start from the tracker being edited, or the one a location is
  // being added to.
  const base = existingConfig ?? addLocationFrom?.config ?? null;
  const [step, setStep] = useState<"config" | "keywords">("config");
  const [domain, setDomain] = useState(base?.domain ?? "");
  const [devices, setDevices] = useState<"both" | "desktop" | "mobile">(
    base?.devices ?? "mobile",
  );
  const [locationCode, setLocationCode] = useState(
    base?.locationCode ?? DEFAULT_LOCATION_CODE,
  );
  const [languageCode, setLanguageCode] = useState(
    base?.languageCode ??
      getLanguageCode(base?.locationCode ?? DEFAULT_LOCATION_CODE),
  );
  const [serpDepth, setSerpDepth] = useState(base?.serpDepth ?? 40);
  const [schedule, setSchedule] = useState<
    RankTrackingConfig["scheduleInterval"]
  >(base?.scheduleInterval ?? "weekly");
  const [scheduledEnabled, setScheduledEnabled] = useState(
    existingConfig?.scheduledEnabled ?? false,
  );
  const [scheduleDraft, setScheduleDraft] = useState(() =>
    initialScheduleDraft(base, browserTimeZone(), Date.now()),
  );
  // An edit only sends the run time when it changed, so saving other settings
  // leaves an older config on its current schedule.
  const [scheduleTouched, setScheduleTouched] = useState(false);
  const [copyKeywords, setCopyKeywords] = useState(true);
  const [createdConfigId, setCreatedConfigId] = useState<string | null>(null);

  const createMutation = useMutation({
    mutationFn: (normalizedDomain: string) =>
      createRankTrackingConfig({
        data: {
          projectId,
          domain: normalizedDomain,
          devices,
          serpDepth,
          locationCode,
          languageCode,
          scheduleInterval: schedule,
          scheduleTime: schedule === "manual" ? undefined : scheduleDraft,
          copyKeywordsFromConfigId:
            addLocationFrom && copyKeywords
              ? addLocationFrom.config.id
              : undefined,
        },
      }),
    onSuccess: (result) => {
      captureClientEvent("rank_tracking:config_create");
      toast.success(
        result.copiedKeywords > 0
          ? intl.formatMessage(
              { id: "rank.config.addLocation.successWithKeywords" },
              { count: result.copiedKeywords },
            )
          : intl.formatMessage({
              id: addLocationFrom
                ? "rank.config.addLocation.success"
                : "rank.config.form.createSuccessToast",
            }),
      );
      if (result.keywordsNotCopied > 0) {
        toast.warning(
          intl.formatMessage(
            { id: "rank.config.addLocation.notCopied" },
            { count: result.keywordsNotCopied },
          ),
        );
      }
      onConfigCreated?.();
      // Copied keywords are already tracked (and being checked): nothing left
      // for the keyword step to add.
      if (result.copiedKeywords > 0) {
        onSaved(result.configId);
        return;
      }
      setCreatedConfigId(result.configId);
      setStep("keywords");
    },
    onError: (error) => {
      toast.error(
        getLocalizedErrorMessage(
          intl,
          error,
          intl.formatMessage({ id: "rank.config.form.createErrorDefault" }),
        ),
      );
    },
  });

  const updateMutation = useMutation({
    mutationFn: (normalizedDomain: string) =>
      updateRankTrackingConfig({
        data: {
          projectId,
          configId: existingConfig!.id,
          domain: normalizedDomain,
          devices,
          serpDepth,
          scheduleInterval: schedule,
          scheduleTime:
            schedule !== "manual" &&
            (scheduleTouched || schedule !== existingConfig?.scheduleInterval)
              ? scheduleDraft
              : undefined,
          // A manual config has no schedule for the cron to follow, so switching
          // to it retires the opt-in too. Leaving a stale `true` behind would let
          // a later switch back to an interval resume automatic spending without
          // the owner opting in again.
          scheduledEnabled: schedule === "manual" ? false : scheduledEnabled,
        },
      }),
    onSuccess: () => {
      captureClientEvent("rank_tracking:config_update");
      toast.success(
        intl.formatMessage({ id: "rank.config.form.updateSuccessToast" }),
      );
      onSaved();
    },
    onError: (error) => {
      toast.error(
        getLocalizedErrorMessage(
          intl,
          error,
          intl.formatMessage({ id: "rank.config.form.updateErrorDefault" }),
        ),
      );
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isPending) return;
    if (!domain.trim()) {
      toast.error(
        intl.formatMessage({ id: "rank.config.form.domainRequiredToast" }),
      );
      return;
    }
    const parsedDomain = domainField.safeParse(domain);
    if (!parsedDomain.success) {
      toast.error(
        intl.formatMessage({ id: "rank.config.form.domainInvalidToast" }),
      );
      return;
    }
    setDomain(parsedDomain.data);
    if (isEdit) {
      updateMutation.mutate(parsedDomain.data);
    } else {
      createMutation.mutate(parsedDomain.data);
    }
  };

  const handleDomainBlur = () => {
    try {
      setDomain(normalizeDomain(domain));
    } catch {
      // Keep invalid partial input editable; submit validation will show the error.
    }
  };

  const isPending = createMutation.isPending || updateMutation.isPending;

  if (step === "keywords" && createdConfigId) {
    const closeKeywordStep = () => onSaved(createdConfigId);

    return (
      <Modal
        maxWidth="max-w-3xl"
        onClose={closeKeywordStep}
        labelledBy="keyword-suggestions-title"
      >
        <KeywordSuggestionStep
          configId={createdConfigId}
          projectId={projectId}
          domain={domain}
          locationCode={locationCode}
          languageCode={languageCode}
          onDone={(id) => onSaved(id)}
          onClose={closeKeywordStep}
        />
      </Modal>
    );
  }

  return (
    <Modal
      maxWidth="max-w-lg"
      onClose={onClose}
      labelledBy="rank-config-modal-title"
    >
      <div className="flex items-center justify-between">
        <h2 id="rank-config-modal-title" className="text-lg font-semibold">
          <FormattedMessage
            id={
              isEdit
                ? "rank.config.modal.editTitle"
                : addLocationFrom
                  ? "rank.config.addLocation.title"
                  : "rank.config.action.addDomain"
            }
          />
        </h2>
        <button className="btn btn-ghost btn-sm btn-square" onClick={onClose}>
          <X className="size-4" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div className="form-control">
          <label className="label">
            <span className="label-text font-medium">
              <FormattedMessage id="rank.config.form.domainLabel" />
            </span>
          </label>
          <input
            type="text"
            placeholder={intl.formatMessage({
              id: "rank.config.form.domainPlaceholder",
            })}
            className="input input-bordered w-full"
            value={domain}
            // A new location tracks the same domain as its source.
            readOnly={!!addLocationFrom}
            onChange={(e) => setDomain(e.target.value)}
            onBlur={handleDomainBlur}
          />
        </div>

        {existingConfig ? (
          <LockedMarketField config={existingConfig} />
        ) : (
          <>
            <div className="form-control">
              <label className="label">
                <span className="label-text font-medium">
                  <FormattedMessage id="rank.config.form.countryLabel" />
                </span>
              </label>
              <LocationSelect
                value={locationCode}
                onChange={(newLocationCode) => {
                  setLocationCode(newLocationCode);
                  setLanguageCode(getLanguageCode(newLocationCode));
                }}
              />
            </div>

            <div className="form-control">
              <label className="label">
                <span className="label-text font-medium">
                  <FormattedMessage id="rank.config.form.languageLabel" />
                </span>
              </label>
              <select
                className="select select-bordered w-full"
                value={languageCode}
                onChange={(e) => setLanguageCode(e.target.value)}
              >
                {SERP_LANGUAGE_OPTIONS.map((language) => (
                  <option key={language.code} value={language.code}>
                    {language.label}
                  </option>
                ))}
              </select>
              <div className="mt-1.5 text-xs text-base-content/50">
                <FormattedMessage id="rank.config.form.languageHint" />
              </div>
            </div>
          </>
        )}

        {addLocationFrom && (
          <CopyKeywordsField
            source={addLocationFrom.config}
            keywordCount={addLocationFrom.keywordCount}
            checked={copyKeywords}
            onChange={setCopyKeywords}
            devices={devices}
            serpDepth={serpDepth}
          />
        )}

        <DevicesField devices={devices} onChange={setDevices} />

        <ScheduleFieldGroup
          schedule={schedule}
          onScheduleChange={setSchedule}
          isEdit={isEdit}
          scheduledEnabled={scheduledEnabled}
          onScheduledEnabledChange={setScheduledEnabled}
          scheduleDraft={scheduleDraft}
          onScheduleDraftChange={(draft) => {
            setScheduleDraft(draft);
            setScheduleTouched(true);
          }}
        />

        <DepthField serpDepth={serpDepth} onChange={setSerpDepth} />

        <CostEstimateNote
          devices={devices}
          serpDepth={serpDepth}
          schedule={schedule}
        />

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onClose}
          >
            <FormattedMessage id="rank.config.action.cancel" />
          </button>
          <button
            type="submit"
            className="btn btn-primary btn-sm"
            disabled={isPending || !domain.trim()}
          >
            {isPending && <Loader2 className="size-3.5 animate-spin" />}
            <FormattedMessage
              id={
                isEdit
                  ? "rank.config.modal.saveChanges"
                  : addLocationFrom
                    ? "rank.config.addLocation.submit"
                    : "rank.config.action.addDomain"
              }
            />
          </button>
        </div>
      </form>
    </Modal>
  );
}
