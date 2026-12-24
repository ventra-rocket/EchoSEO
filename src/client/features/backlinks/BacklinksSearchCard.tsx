import { useEffect, useState } from "react";
import { useForm } from "@tanstack/react-form";
import { Globe } from "lucide-react";
import { FormattedMessage, useIntl, type IntlShape } from "react-intl";
import {
  createFormValidationErrors,
  getFieldError,
  getFormError,
  shouldValidateFieldOnChange,
} from "@/client/lib/forms";
import { Section } from "@/client/components/Page";
import type { MessageId } from "@/client/i18n/messages";
import { Alert } from "@/client/ui/alert";
import { Button } from "@/client/ui/button";
import { Input } from "@/client/ui/input";
import { SegmentedControl } from "@/client/ui/segmented-control";
import type { BacklinksSearchState } from "./backlinksPageTypes";
import {
  inferBacklinksSearchScopeFromTarget,
  resolveBacklinksSearchScope,
} from "./backlinksSearchScope";

type SearchDraft = Pick<BacklinksSearchState, "target" | "scope">;

const SCOPES: { value: SearchDraft["scope"]; labelId: MessageId }[] = [
  { value: "domain", labelId: "backlinksOverview.scope.domain" },
  { value: "page", labelId: "backlinksOverview.scope.page" },
];

function getBacklinksValidationErrors(
  intl: IntlShape,
  value: SearchDraft,
  shouldValidateUntouchedField: boolean,
) {
  if (!value.target.trim()) {
    if (!shouldValidateUntouchedField) {
      return null;
    }

    return createFormValidationErrors({
      fields: {
        target: intl.formatMessage({
          id: "backlinksOverview.search.validation.targetRequired",
        }),
      },
    });
  }

  // Page lookups match the URL exactly, so a query string or fragment would
  // target a different page; the server rejects it, so say so before submit.
  // `scope` already follows the target unless the user picked one.
  if (value.scope === "page" && /[?#]/.test(value.target)) {
    return createFormValidationErrors({
      fields: {
        target: intl.formatMessage({
          id: "backlinksOverview.search.validation.pageQueryOrFragment",
        }),
      },
    });
  }

  return null;
}

export function BacklinksSearchCard({
  errorMessage,
  initialValues,
  onSubmit,
}: {
  errorMessage: string | null;
  initialValues: SearchDraft;
  onSubmit: (values: SearchDraft) => void;
}) {
  const intl = useIntl();
  const [userSelectedScope, setUserSelectedScope] = useState(false);
  const form = useForm({
    defaultValues: initialValues,
    validators: {
      onChange: ({ formApi, value }) =>
        getBacklinksValidationErrors(
          intl,
          value,
          shouldValidateFieldOnChange(formApi, "target"),
        ),
      onSubmit: ({ value }) => getBacklinksValidationErrors(intl, value, true),
    },
    onSubmit: ({ value }) => {
      const target = value.target.trim();
      const scope = resolveBacklinksSearchScope({
        target,
        selectedScope: value.scope,
        userSelectedScope,
      });

      onSubmit({
        ...value,
        target,
        scope,
      });
    },
  });

  useEffect(() => {
    form.reset(initialValues);
    setUserSelectedScope(false);
  }, [form, initialValues]);

  const placeholder = intl.formatMessage({
    id: "backlinksOverview.search.placeholder",
  });

  return (
    <Section>
      <form
        className="flex flex-col gap-3 md:flex-row md:items-start"
        onSubmit={(event) => {
          event.preventDefault();
          void form.handleSubmit();
        }}
      >
        <form.Field name="target">
          {(field) => {
            const targetError = getFieldError(field.state.meta.errors);

            return (
              <div className="min-w-0 md:flex-1">
                <Input
                  size="lg"
                  icon={<Globe />}
                  inputMode="url"
                  autoCapitalize="none"
                  spellCheck={false}
                  placeholder={placeholder}
                  aria-label={placeholder}
                  invalid={Boolean(targetError)}
                  aria-describedby={
                    targetError ? "backlinks-target-error" : undefined
                  }
                  value={field.state.value}
                  onChange={(event) => {
                    const nextTarget = event.target.value;
                    field.handleChange(nextTarget);
                    if (!userSelectedScope) {
                      form.setFieldValue(
                        "scope",
                        inferBacklinksSearchScopeFromTarget(nextTarget),
                      );
                    }
                  }}
                />
                {targetError ? (
                  <p
                    id="backlinks-target-error"
                    className="mt-1.5 text-[13px] text-error"
                  >
                    {targetError}
                  </p>
                ) : null}
              </div>
            );
          }}
        </form.Field>

        <form.Field name="scope">
          {(field) => (
            <SegmentedControl
              aria-label={intl.formatMessage({
                id: "backlinksOverview.scope.label",
              })}
              className="md:mt-0.5"
              value={field.state.value}
              options={SCOPES.map(({ value, labelId }) => ({
                value,
                label: intl.formatMessage({ id: labelId }),
              }))}
              onValueChange={(next) => {
                setUserSelectedScope(true);
                field.handleChange(next === "page" ? "page" : "domain");
              }}
            />
          )}
        </form.Field>

        <form.Subscribe selector={(state) => state.isSubmitting}>
          {(isSubmitting) => (
            <Button type="submit" size="lg" loading={isSubmitting}>
              <FormattedMessage
                id={
                  isSubmitting
                    ? "backlinksOverview.search.submitting"
                    : "backlinksOverview.search.submit"
                }
              />
            </Button>
          )}
        </form.Subscribe>
      </form>

      <form.Subscribe selector={(state) => state.errorMap.onSubmit}>
        {(submitError) => {
          const formError = getFormError(submitError);

          return formError ? (
            <p className="mt-2.5 text-[13px] text-error">{formError}</p>
          ) : null;
        }}
      </form.Subscribe>

      {errorMessage ? (
        <Alert tone="danger" className="mt-4">
          {errorMessage}
        </Alert>
      ) : null}
    </Section>
  );
}
