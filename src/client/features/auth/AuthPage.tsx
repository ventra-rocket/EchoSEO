import { z } from "zod";
import {
  getCurrentAuthRedirect,
  getOAuthSignedQuery,
} from "@/lib/auth-redirect";
import { isHostedClientAuthMode } from "@/lib/auth-mode";
import { EchoSeoLogo } from "@/client/components/EchoSeoLogo";
import { GoogleGlyph } from "@/client/features/gsc/GoogleGlyph";
import { Mail } from "lucide-react";
import { useId } from "react";
import { useIntl, type IntlShape } from "react-intl";
import { getFieldError } from "@/client/lib/forms";
import type { MessageId } from "@/client/i18n/messages";
import { Alert } from "@/client/ui/alert";
import { Button } from "@/client/ui/button";
import { Field, Input } from "@/client/ui/input";
import { cn, focusRing } from "@/client/ui/lib/utils";

export const authRedirectSearchSchema = z.object({
  redirect: z.string().optional(),
});

export function useAuthPageState(redirect: string | undefined) {
  const redirectTo = getCurrentAuthRedirect(redirect);
  const oauthQuery =
    typeof window !== "undefined"
      ? getOAuthSignedQuery(window.location.search)
      : null;
  const isHostedMode = isHostedClientAuthMode();
  const isGoogleAuthEnabled =
    isHostedMode && import.meta.env.GOOGLE_AUTH_ENABLED === "true";

  return {
    redirectTo,
    oauthQuery,
    isHostedMode,
    isGoogleAuthEnabled,
  };
}

export function AuthMethodChooser({
  googleLabel,
  showGoogle = false,
  emailLabel,
  isBusy,
  disabled,
  onContinueWithGoogle,
  onContinueWithEmail,
}: {
  googleLabel: string;
  showGoogle?: boolean;
  emailLabel: string;
  isBusy?: boolean;
  disabled?: boolean;
  onContinueWithGoogle: () => void;
  onContinueWithEmail: () => void;
}) {
  return (
    <div className="space-y-2.5">
      {showGoogle ? (
        <Button
          variant="secondary"
          size="lg"
          className={AUTH_ACTION}
          icon={<GoogleGlyph />}
          loading={isBusy}
          onClick={onContinueWithGoogle}
          disabled={disabled}
        >
          {googleLabel}
        </Button>
      ) : null}

      <Button
        variant={showGoogle ? "secondary" : "primary"}
        size="lg"
        className={AUTH_ACTION}
        icon={<Mail />}
        onClick={onContinueWithEmail}
        disabled={disabled || isBusy}
      >
        {emailLabel}
      </Button>
    </div>
  );
}

/** The card's full-width buttons, a step taller than the app's. */
export const AUTH_ACTION = "h-10 w-full";

/** A text link under the form. */
export const AUTH_LINK = cn(
  "rounded-sm font-medium text-foreground underline decoration-foreground/25 underline-offset-4 transition-colors hover:decoration-foreground",
  focusRing,
);

export function AuthPageCard({
  title,
  helperText,
  icon,
  children,
  footer,
}: {
  title: string;
  helperText?: string;
  /** Says at a glance what a page without a form is about. */
  icon?: React.ReactNode;
  children?: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <div className="w-full max-w-[25rem]">
      <EchoSeoLogo
        variant="lockup"
        className="mb-6 flex w-full justify-center text-lg"
      />
      <div className="rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-8">
        <div className="text-center">
          {icon ? (
            <span
              className="mx-auto mb-4 grid size-11 place-items-center rounded-xl bg-primary/12 text-primary [&_svg]:size-5.5"
              aria-hidden="true"
            >
              {icon}
            </span>
          ) : null}
          <h1 className="text-xl font-semibold tracking-tight text-balance">
            {title}
          </h1>
          {helperText ? (
            <p className="mt-1.5 text-sm leading-relaxed text-pretty break-words text-muted-foreground">
              {helperText}
            </p>
          ) : null}
        </div>

        {children ? <div className="mt-6 space-y-4">{children}</div> : null}

        {footer ? (
          <div className="mt-6 text-center text-[13px] text-muted-foreground">
            {footer}
          </div>
        ) : null}
      </div>
    </div>
  );
}

// The same labelled input for every field of the auth and password routes.
// `labelId` is authored at the callsite so it stays a checked `MessageId`;
// `error` arrives already worded, because the sign-in and sign-up schemas carry
// message ids while the password schemas carry finished sentences.
export function AuthTextField({
  type,
  labelId,
  placeholderId,
  optional,
  value,
  onChange,
  autoComplete,
  disabled,
  required,
  minLength,
  maxLength,
  error,
}: {
  type: "text" | "email" | "password";
  labelId: MessageId;
  placeholderId?: MessageId;
  optional?: boolean;
  value: string;
  onChange: (value: string) => void;
  autoComplete: string;
  disabled?: boolean;
  required?: boolean;
  minLength?: number;
  maxLength?: number;
  error?: string | null;
}) {
  const intl = useIntl();
  const id = useId();

  return (
    <Field
      id={id}
      label={intl.formatMessage({ id: labelId })}
      optional={optional}
      error={error}
    >
      <Input
        id={id}
        size="lg"
        className="h-10 pointer-coarse:h-11"
        type={type}
        placeholder={
          placeholderId ? intl.formatMessage({ id: placeholderId }) : undefined
        }
        value={value}
        onChange={(event) => onChange(event.target.value)}
        autoComplete={autoComplete}
        disabled={disabled}
        required={required}
        minLength={minLength}
        maxLength={maxLength}
      />
    </Field>
  );
}

/**
 * The first error of a field whose schema's messages are message ids (it lives
 * at module scope, without an `intl`), in the reader's language. `values` is
 * for the one message that interpolates: the password length's own bounds.
 */
export function localizedFieldError(
  intl: IntlShape,
  errors: unknown[],
  values?: Record<string, number>,
) {
  const id = getFieldError(errors);
  return id ? intl.formatMessage({ id }, values) : null;
}

/** A form-level failure, above the submit button. */
export function AuthFormError({ children }: { children: React.ReactNode }) {
  return <Alert tone="danger">{children}</Alert>;
}

export function AuthPageShell({ children }: { children: React.ReactNode }) {
  return (
    // `h-[100dvh]` + `overflow-y-auto` makes this a scroll container, and the
    // auto-margin child centers when it fits but stays fully reachable (top and
    // bottom) when it's taller than the viewport. Plain `justify-center` clips
    // the overflow with no way to scroll to it.
    <div className="h-[100dvh] flex flex-col items-center overflow-y-auto bg-background p-4 sm:p-6">
      <div className="m-auto flex w-full flex-col items-center">{children}</div>
    </div>
  );
}
