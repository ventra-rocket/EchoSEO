import { useState } from "react";
import { useForm, useStore } from "@tanstack/react-form";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { type IntlShape, useIntl } from "react-intl";
import {
  deleteAudit,
  getAuditAccess,
  getAuditHistory,
  startAudit,
} from "@/serverFunctions/audit";
import {
  DEFAULT_LAUNCH_FORM_VALUES,
  LARGE_CRAWL_CONFIRM_PAGES,
  MAX_PAGES_LIMIT,
  MIN_PAGES,
  type LaunchFormValues,
  type LaunchRequest,
} from "@/client/features/audit/launch/types";
import { evaluateLaunchVerificationGate } from "@/client/features/audit/launch/verification";
import {
  createFormValidationErrors,
  shouldValidateFieldOnChange,
} from "@/client/lib/forms";
import { getLocalizedErrorMessage } from "@/client/lib/error-messages";
import {
  extractAuditPathPrefix,
  findExcludingPath,
  isValidExcludePath,
  MAX_EXCLUDE_PATHS,
  splitExcludePathsInput,
} from "@/shared/audit-scope";

/**
 * The same refusals `AuditService.startAudit` makes, caught in the form so the
 * reader sees which line is wrong instead of a generic launch error.
 */
function getExcludePathsError(
  value: LaunchFormValues,
  intl: IntlShape,
): string | null {
  const patterns = splitExcludePathsInput(value.excludePathsInput);
  if (patterns.length > MAX_EXCLUDE_PATHS) {
    return intl.formatMessage(
      { id: "audit.chrome.launch.excludePathsTooMany" },
      { max: MAX_EXCLUDE_PATHS },
    );
  }
  const invalid = patterns.find((pattern) => !isValidExcludePath(pattern));
  if (invalid !== undefined) {
    return intl.formatMessage(
      { id: "audit.chrome.launch.excludePathsInvalid" },
      { path: invalid },
    );
  }
  const url = value.url.trim();
  const excluding = url
    ? findExcludingPath(
        patterns,
        /^[a-z][a-z\d+.-]*:\/\//i.test(url) ? url : `https://${url}`,
      )
    : undefined;
  if (excluding !== undefined) {
    return intl.formatMessage(
      { id: "audit.chrome.launch.excludePathsStartExcluded" },
      { path: excluding },
    );
  }
  return null;
}

function getLaunchValidationErrors(
  value: LaunchFormValues,
  shouldValidateUntouchedField: boolean,
  intl: IntlShape,
) {
  const excludePathsError = getExcludePathsError(value, intl);
  const urlMissing = !value.url.trim() && shouldValidateUntouchedField;
  if (!urlMissing && excludePathsError === null) {
    return null;
  }

  return createFormValidationErrors({
    fields: {
      ...(urlMissing && {
        url: intl.formatMessage({ id: "audit.chrome.launch.urlRequired" }),
      }),
      ...(excludePathsError !== null && {
        excludePathsInput: excludePathsError,
      }),
    },
  });
}

export function useLaunchController({
  projectId,
  onAuditStarted,
}: {
  projectId: string;
  onAuditStarted: (auditId: string) => void;
}) {
  const intl = useIntl();
  // A launch waiting on the large-crawl confirmation. Held as the exact request
  // rather than re-read from the form on confirm, so what the user confirmed is
  // what runs.
  const [pendingLaunch, setPendingLaunch] = useState<LaunchRequest | null>(
    null,
  );
  const historyQuery = useQuery({
    queryKey: ["audit-history", projectId],
    queryFn: () => getAuditHistory({ data: { projectId } }),
    // Without this the table served a 5-minute-stale cache: it showed an audit as
    // `Running` while its own detail page already showed `Failed`. The row is the
    // same D1 row — only the client was behind.
    refetchInterval: (query) =>
      query.state.data?.some((audit) => audit.status === "running")
        ? 5000
        : false,
  });
  const accessQuery = useQuery({
    queryKey: ["audit-access", projectId],
    queryFn: () => getAuditAccess({ data: { projectId } }),
  });
  const { startMutation, deleteMutation } = useLaunchMutations({ projectId });

  // Hoisted, so `onSubmit` below can call it and it can still read `launchForm`.
  async function runLaunch(request: LaunchRequest) {
    try {
      const result = await startMutation.mutateAsync(request);
      toast.success(
        intl.formatMessage({ id: "audit.chrome.launch.startedToast" }),
      );
      onAuditStarted(result.auditId);
    } catch (error) {
      launchForm.setErrorMap({
        onSubmit: createFormValidationErrors({
          form: getLocalizedErrorMessage(
            intl,
            error,
            intl.formatMessage({ id: "audit.chrome.launch.startError" }),
          ),
        }),
      });
    }
  }

  const launchForm = useForm({
    defaultValues: DEFAULT_LAUNCH_FORM_VALUES,
    validators: {
      onChange: ({ formApi, value }) =>
        getLaunchValidationErrors(
          value,
          shouldValidateFieldOnChange(formApi, "url"),
          intl,
        ),
      onSubmit: ({ value }) => getLaunchValidationErrors(value, true, intl),
    },
    onSubmit: async ({ formApi, value }) => {
      const effectiveMaxPages = commitMaxPagesInput(launchForm);
      formApi.setErrorMap({ onSubmit: undefined });

      const request: LaunchRequest = {
        projectId,
        startUrl: value.url,
        maxPages: effectiveMaxPages,
        lighthouseStrategy: value.runLighthouse ? "auto" : "none",
        // A subfolder needs a path; the option is hidden without one, but the
        // stored choice can outlive the path it was made for.
        scope:
          value.scope === "subfolder" && extractAuditPathPrefix(value.url)
            ? "subfolder"
            : "domain",
        excludePaths: splitExcludePathsInput(value.excludePathsInput),
      };

      if (effectiveMaxPages > LARGE_CRAWL_CONFIRM_PAGES) {
        setPendingLaunch(request);
        return;
      }

      await runLaunch(request);
    },
  });

  const values = useStore(launchForm.store, (state) => state.values);
  const verificationGate = evaluateLaunchVerificationGate({
    urlInput: values.url,
    maxPages: Number.parseInt(values.maxPagesInput, 10),
    access: accessQuery.data,
  });

  return {
    launchForm,
    historyQuery,
    accessQuery,
    verificationGate,
    pendingLaunch,
    isStarting: startMutation.isPending,
    commitMaxPagesInput: () => commitMaxPagesInput(launchForm),
    // One click out of a blocked launch: crawl this domain at the size an
    // unverified domain is allowed, rather than leaving the user to work out
    // which number the message meant.
    applyVerificationPageLimit: () => {
      if (!verificationGate) return;
      launchForm.setFieldValue(
        "maxPagesInput",
        String(verificationGate.threshold),
      );
    },
    confirmPendingLaunch: async () => {
      if (!pendingLaunch) return;
      await runLaunch(pendingLaunch);
      setPendingLaunch(null);
    },
    cancelPendingLaunch: () => setPendingLaunch(null),
    deleteAudit: (auditId: string) => deleteMutation.mutate(auditId),
  };
}

function useLaunchMutations({ projectId }: { projectId: string }) {
  const intl = useIntl();
  const queryClient = useQueryClient();
  // Invalidate rather than refetch: starting an audit navigates away from the
  // list, and the stale mark is what makes the new row appear when the reader
  // comes back instead of a cached list without it.
  const invalidateHistory = () =>
    queryClient.invalidateQueries({ queryKey: ["audit-history", projectId] });

  const startMutation = useMutation({
    mutationFn: (data: LaunchRequest) => startAudit({ data }),
    onSuccess: () => {
      void invalidateHistory();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (auditId: string) =>
      deleteAudit({ data: { projectId, auditId } }),
    onSuccess: () => {
      void invalidateHistory();
      toast.success(
        intl.formatMessage({ id: "audit.chrome.launch.deletedToast" }),
      );
    },
  });

  return { startMutation, deleteMutation };
}

function commitMaxPagesInput(launchForm: {
  state: { values: { maxPagesInput: string } };
  setFieldValue: (field: "maxPagesInput", value: string) => void;
}) {
  const maxPagesInput = launchForm.state.values.maxPagesInput;
  const value = maxPagesInput ? Number.parseInt(maxPagesInput, 10) : MIN_PAGES;
  const safeValue = Number.isFinite(value)
    ? Math.max(MIN_PAGES, Math.min(MAX_PAGES_LIMIT, Math.round(value)))
    : MIN_PAGES;
  launchForm.setFieldValue("maxPagesInput", String(safeValue));
  return safeValue;
}
