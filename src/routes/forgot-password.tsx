import { useForm } from "@tanstack/react-form";
import { Link, createFileRoute } from "@tanstack/react-router";
import { useMemo } from "react";
import { useIntl } from "react-intl";
import type { IntlShape } from "react-intl";
import { KeyRound, MailCheck } from "lucide-react";
import {
  AUTH_ACTION,
  AUTH_LINK,
  AuthFormError,
  AuthPageCard,
  AuthPageShell,
  AuthTextField,
  authRedirectSearchSchema,
} from "@/client/features/auth/AuthPage";
import { getFieldError, getFormError } from "@/client/lib/forms";
import { Alert } from "@/client/ui/alert";
import { Button } from "@/client/ui/button";
import { authClient } from "@/lib/auth-client";
import { isHostedClientAuthMode } from "@/lib/auth-mode";
import { getSignInSearch, normalizeAuthRedirect } from "@/lib/auth-redirect";
import { z } from "zod";

function buildForgotPasswordSchema(intl: IntlShape) {
  return z.object({
    email: z
      .string()
      .trim()
      .email(
        intl.formatMessage({ id: "authRecovery.forgotPassword.emailInvalid" }),
      ),
  });
}

export const Route = createFileRoute("/forgot-password")({
  validateSearch: authRedirectSearchSchema,
  component: ForgotPasswordPage,
});

function ForgotPasswordPage() {
  const intl = useIntl();
  const search = Route.useSearch();
  const redirectTo = normalizeAuthRedirect(search.redirect);
  const isHostedMode = isHostedClientAuthMode();
  const forgotPasswordSchema = useMemo(
    () => buildForgotPasswordSchema(intl),
    [intl],
  );

  const form = useForm({
    defaultValues: {
      email: "",
    },
    validators: {
      onSubmit: forgotPasswordSchema,
    },
    onSubmit: async ({ formApi, value }) => {
      try {
        const redirectUrl = new URL("/reset-password", window.location.origin);
        if (redirectTo !== "/")
          redirectUrl.searchParams.set("redirect", redirectTo);
        const result = await authClient.requestPasswordReset({
          email: value.email.trim(),
          redirectTo: redirectUrl.toString(),
        });

        if (result.error) {
          formApi.setErrorMap({
            onSubmit: {
              // The throttle's 429 carries English prose; name it in the
              // reader's language with the shared rate-limit copy instead.
              form:
                result.error.status === 429
                  ? intl.formatMessage({ id: "common.error.code.rateLimited" })
                  : result.error.message ||
                    intl.formatMessage({
                      id: "authRecovery.forgotPassword.submitError",
                    }),
              fields: {},
            },
          });
          return;
        }
      } catch {
        formApi.setErrorMap({
          onSubmit: {
            form: intl.formatMessage({
              id: "authRecovery.forgotPassword.submitErrorRetry",
            }),
            fields: {},
          },
        });
      }
    },
  });

  return (
    <AuthPageShell>
      <form.Subscribe
        selector={(state) => ({
          isSuccess: state.isSubmitSuccessful && !state.errorMap.onSubmit,
          submittedEmail: state.values.email,
          submitError: state.errorMap.onSubmit,
          isSubmitting: state.isSubmitting,
        })}
      >
        {({ isSuccess, submittedEmail, submitError, isSubmitting }) => {
          const errorMessage = getFormError(submitError);

          return (
            <AuthPageCard
              title={intl.formatMessage({
                id: isSuccess
                  ? "authRecovery.forgotPassword.success.title"
                  : "authRecovery.forgotPassword.title",
              })}
              helperText={
                isSuccess
                  ? intl.formatMessage(
                      { id: "authRecovery.forgotPassword.success.helper" },
                      { email: submittedEmail },
                    )
                  : isHostedMode
                    ? intl.formatMessage({
                        id: "authRecovery.forgotPassword.helper",
                      })
                    : intl.formatMessage({
                        id: "authRecovery.passwordResetNotAvailable",
                      })
              }
              icon={isSuccess ? <MailCheck /> : <KeyRound />}
              footer={
                <p>
                  <Link
                    to="/sign-in"
                    search={getSignInSearch(redirectTo)}
                    className={AUTH_LINK}
                  >
                    {intl.formatMessage({ id: "authRecovery.backToSignIn" })}
                  </Link>
                </p>
              }
            >
              {isSuccess ? (
                <Alert tone="success">
                  {intl.formatMessage({
                    id: "authRecovery.forgotPassword.successAlert",
                  })}
                </Alert>
              ) : (
                <form
                  className="space-y-4"
                  onSubmit={(event) => {
                    event.preventDefault();
                    void form.handleSubmit();
                  }}
                >
                  <form.Field name="email">
                    {(field) => (
                      <AuthTextField
                        type="email"
                        labelId="auth.field.email"
                        placeholderId="auth.field.emailExample"
                        value={field.state.value}
                        onChange={field.handleChange}
                        autoComplete="email"
                        disabled={!isHostedMode}
                        required
                        error={getFieldError(field.state.meta.errors)}
                      />
                    )}
                  </form.Field>

                  {errorMessage ? (
                    <AuthFormError>{errorMessage}</AuthFormError>
                  ) : null}
                  <Button
                    type="submit"
                    size="lg"
                    className={AUTH_ACTION}
                    disabled={!isHostedMode || isSubmitting}
                  >
                    {isSubmitting
                      ? intl.formatMessage({
                          id: "authRecovery.forgotPassword.submitting",
                        })
                      : intl.formatMessage({
                          id: "authRecovery.forgotPassword.submit",
                        })}
                  </Button>
                </form>
              )}
            </AuthPageCard>
          );
        }}
      </form.Subscribe>
    </AuthPageShell>
  );
}
