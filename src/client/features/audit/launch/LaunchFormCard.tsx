import { FormattedMessage, FormattedNumber, useIntl } from "react-intl";
import { Section } from "@/client/components/Page";
import { ExcludePathsField } from "@/client/features/audit/launch/ExcludePathsField";
import { LighthouseOptions } from "@/client/features/audit/launch/LighthouseOptions";
import {
  MAX_PAGES_LIMIT,
  MIN_PAGES,
} from "@/client/features/audit/launch/types";
import type { useLaunchController } from "@/client/features/audit/launch/useLaunchController";
import { clearSubmitError } from "@/client/features/audit/launch/clearSubmitError";
import type { LaunchVerificationGate } from "@/client/features/audit/launch/verification";
import { getFieldError, getFormError } from "@/client/lib/forms";
import { Alert } from "@/client/ui/alert";
import { Button } from "@/client/ui/button";
import { Field, Input } from "@/client/ui/input";
import { SegmentedControl } from "@/client/ui/segmented-control";
import {
  AUDIT_CRAWL_SCOPES,
  extractAuditPathPrefix,
} from "@/shared/audit-scope";

/** Referenced by the submit button, so a disabled launch states its own reason. */
const VERIFICATION_NOTE_ID = "audit-launch-verification-note";

type Props = {
  launchForm: ReturnType<typeof useLaunchController>["launchForm"];
  commitMaxPagesInput: () => number;
};

type AuditAccess = NonNullable<
  ReturnType<typeof useLaunchController>["accessQuery"]["data"]
>;

export function LaunchFormCard({
  commitMaxPagesInput,
  launchForm,
  access,
  verificationGate,
  onUseVerificationLimit,
}: Props & {
  access: AuditAccess | undefined;
  verificationGate: LaunchVerificationGate | null;
  onUseVerificationLimit: () => void;
}) {
  // Until access resolves, assume the caller may launch: the server is the
  // authority and rejects a viewer anyway, and a flashing disabled button on
  // every load is worse than a request that fails for the rare read-only user.
  const canLaunch = access?.canLaunch ?? true;

  return (
    <Section flush title={<FormattedMessage id="audit.chrome.launch.title" />}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void launchForm.handleSubmit();
        }}
      >
        <div className="space-y-4 p-5">
          {canLaunch ? null : (
            <Alert>
              <FormattedMessage id="audit.chrome.launch.readOnlyNotice" />
            </Alert>
          )}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
            <UrlField launchForm={launchForm} />
            <launchForm.Subscribe selector={(state) => state.isSubmitting}>
              {(isSubmitting) => (
                <Button
                  type="submit"
                  size="lg"
                  className="max-sm:w-full sm:mt-[25px]"
                  loading={isSubmitting}
                  disabled={!canLaunch || verificationGate !== null}
                  aria-describedby={
                    verificationGate ? VERIFICATION_NOTE_ID : undefined
                  }
                >
                  <FormattedMessage id="audit.chrome.launch.submit" />
                </Button>
              )}
            </launchForm.Subscribe>
          </div>
          <VerificationNote
            access={access}
            gate={verificationGate}
            onUseVerificationLimit={onUseVerificationLimit}
          />
          <SubmitError launchForm={launchForm} />
        </div>

        <div className="grid gap-px border-t border-border bg-border md:grid-cols-2">
          <div className="bg-card px-5 py-4">
            <MaxPagesField
              launchForm={launchForm}
              commitMaxPagesInput={commitMaxPagesInput}
            />
          </div>
          <div className="bg-card px-5 py-4">
            <LighthouseOptions launchForm={launchForm} />
          </div>
        </div>

        <ExcludePathsField launchForm={launchForm} />
      </form>
    </Section>
  );
}

type FormProp = Pick<Props, "launchForm">;

/**
 * The site to crawl, and which part of it. The subfolder choice only appears
 * once the URL has a path, because a root URL's "subfolder" is the whole site.
 */
function UrlField({ launchForm }: FormProp) {
  const intl = useIntl();
  return (
    <div className="min-w-0 flex-1 space-y-3">
      <launchForm.Subscribe
        selector={(state) => extractAuditPathPrefix(state.values.url)}
      >
        {(pathPrefix) => (
          <>
            <launchForm.Field name="url">
              {(field) => (
                <Field
                  id="audit-url"
                  label={intl.formatMessage({
                    id: "audit.chrome.launch.urlLabel",
                  })}
                  error={getFieldError(field.state.meta.errors)}
                  hint={
                    pathPrefix
                      ? undefined
                      : intl.formatMessage({
                          id: "audit.chrome.launch.scopeSubfolderHint",
                        })
                  }
                >
                  <Input
                    id="audit-url"
                    size="lg"
                    inputMode="url"
                    placeholder="https://example.com"
                    value={field.state.value}
                    onChange={(event) => {
                      field.handleChange(event.target.value);
                      clearSubmitError(launchForm);
                    }}
                  />
                </Field>
              )}
            </launchForm.Field>
            {pathPrefix ? (
              <launchForm.Field name="scope">
                {(field) => (
                  <SegmentedControl
                    aria-label={intl.formatMessage({
                      id: "audit.chrome.launch.scopeLabel",
                    })}
                    value={field.state.value}
                    onValueChange={(next) => {
                      const scope = AUDIT_CRAWL_SCOPES.find(
                        (option) => option === next,
                      );
                      if (scope) field.handleChange(scope);
                    }}
                    options={AUDIT_CRAWL_SCOPES.map((option) => ({
                      value: option,
                      label:
                        option === "domain"
                          ? intl.formatMessage({
                              id: "audit.chrome.launch.scopeDomain",
                            })
                          : intl.formatMessage(
                              { id: "audit.chrome.launch.scopeSubfolder" },
                              { path: pathPrefix },
                            ),
                    }))}
                  />
                )}
              </launchForm.Field>
            ) : null}
          </>
        )}
      </launchForm.Subscribe>
    </div>
  );
}

function MaxPagesField({ launchForm, commitMaxPagesInput }: Props) {
  return (
    <launchForm.Field name="maxPagesInput">
      {(field) => (
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <label
              htmlFor="audit-max-pages"
              className="text-[13px] font-medium"
            >
              <FormattedMessage id="audit.chrome.launch.maxPagesLabel" />
            </label>
            <p
              id="audit-max-pages-hint"
              className="mt-0.5 text-xs text-muted-foreground"
            >
              <FormattedMessage
                id="audit.chrome.launch.pagesRangeHint"
                values={{ min: MIN_PAGES, max: MAX_PAGES_LIMIT }}
              />
            </p>
          </div>
          <Input
            id="audit-max-pages"
            type="number"
            min={MIN_PAGES}
            max={MAX_PAGES_LIMIT}
            aria-describedby="audit-max-pages-hint"
            className="w-24 flex-none"
            value={field.state.value}
            onChange={(event) => {
              const next = event.target.value;
              if (!/^\d*$/.test(next)) return;
              field.handleChange(next);
              clearSubmitError(launchForm);
            }}
            onBlur={commitMaxPagesInput}
          />
        </div>
      )}
    </launchForm.Field>
  );
}

/**
 * Explains the ownership rule before a large crawl is rejected for it, and names
 * the typed domain once that rule is about to refuse the launch. Only rendered
 * where the rule applies — self-host deployments have no threshold.
 */
function VerificationNote({
  access,
  gate,
  onUseVerificationLimit,
}: {
  access: AuditAccess | undefined;
  gate: LaunchVerificationGate | null;
  onUseVerificationLimit: () => void;
}) {
  if (!access?.verificationPageThreshold) {
    return null;
  }

  if (!gate) {
    return (
      <p
        id={VERIFICATION_NOTE_ID}
        className="text-xs text-pretty text-muted-foreground"
      >
        {access.verifiedSiteUrl ? (
          <FormattedMessage
            id="audit.chrome.launch.verificationConnected"
            values={{
              url: access.verifiedSiteUrl,
              threshold: (
                <FormattedNumber value={access.verificationPageThreshold} />
              ),
            }}
          />
        ) : (
          <FormattedMessage
            id="audit.chrome.launch.verificationRequired"
            values={{
              threshold: (
                <FormattedNumber value={access.verificationPageThreshold} />
              ),
            }}
          />
        )}
      </p>
    );
  }

  const limit = <FormattedNumber value={gate.threshold} />;

  return (
    <div id={VERIFICATION_NOTE_ID}>
      <Alert tone="warning">
        <p>
          {gate.verifiedSiteUrl ? (
            <FormattedMessage
              id="audit.chrome.launch.verificationGateMismatch"
              values={{
                domain: gate.domain,
                url: gate.verifiedSiteUrl,
                limit,
              }}
            />
          ) : (
            <FormattedMessage
              id="audit.chrome.launch.verificationGateNone"
              values={{ domain: gate.domain, limit }}
            />
          )}
        </p>
        <Button
          variant="secondary"
          size="sm"
          className="mt-2.5"
          onClick={onUseVerificationLimit}
        >
          <FormattedMessage
            id="audit.chrome.launch.crawlLimitButton"
            values={{ limit }}
          />
        </Button>
      </Alert>
    </div>
  );
}

function SubmitError({ launchForm }: FormProp) {
  return (
    <launchForm.Subscribe selector={(state) => state.errorMap.onSubmit}>
      {(submitError) => {
        const errorMessage = getFormError(submitError);
        return errorMessage ? (
          <Alert tone="danger">{errorMessage}</Alert>
        ) : null;
      }}
    </launchForm.Subscribe>
  );
}
