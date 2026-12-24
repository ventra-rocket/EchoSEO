import { Link, rootRouteId, useMatch, useRouter } from "@tanstack/react-router";
import type { ErrorComponentProps } from "@tanstack/react-router";
import { TriangleAlert } from "lucide-react";
import * as React from "react";
import { useIntl } from "react-intl";
import { shouldCaptureAppErrorCode } from "@/shared/error-codes";
import {
  getErrorCode,
  getLocalizedErrorMessage,
} from "@/client/lib/error-messages";
import { AuthConfigErrorCard } from "@/client/components/AuthConfigErrorCard";
import { Button, buttonClass } from "@/client/ui/button";
import { Empty } from "@/client/ui/empty";
import { captureClientError } from "@/client/lib/posthog";
import { UnauthenticatedErrorCard } from "@/client/components/UnauthenticatedErrorCard";
import { I18nProvider } from "@/client/i18n/I18nProvider";
import { getRouteOwnedLocale } from "@/client/i18n/config";

export function DefaultCatchBoundary(props: ErrorComponentProps) {
  // Root-route and public-route errors replace the subtree that normally owns
  // I18nProvider. Keep the boundary self-sufficient so translating its copy
  // cannot turn an original routing error into a missing-intl-context crash.
  const router = useRouter();
  const pathname = router.state.location.pathname;
  const routeLocale = getRouteOwnedLocale(pathname);

  return (
    <I18nProvider locale={routeLocale}>
      <DefaultCatchBoundaryContent {...props} />
    </I18nProvider>
  );
}

function DefaultCatchBoundaryContent({ error }: ErrorComponentProps) {
  const intl = useIntl();
  const router = useRouter();
  const isRoot = useMatch({
    strict: false,
    select: (state) => state.id === rootRouteId,
  });
  const pathname = router.state.location.pathname;

  const message = getLocalizedErrorMessage(
    intl,
    error,
    intl.formatMessage({ id: "common.error.default" }),
  );
  const errorCode = getErrorCode(error);

  React.useEffect(() => {
    if (!shouldCaptureAppErrorCode(errorCode)) {
      return;
    }

    captureClientError(error, {
      errorCode,
      path: pathname,
    });
  }, [error, errorCode, pathname]);

  const showAuthConfigHelp = errorCode === "AUTH_CONFIG_MISSING";
  const showSignInHelp = errorCode === "UNAUTHENTICATED";

  if (showAuthConfigHelp) {
    return (
      <div className="min-w-0 flex-1 p-4 flex items-center justify-center">
        <AuthConfigErrorCard
          message={message}
          onRetry={() => {
            void router.invalidate();
          }}
        />
      </div>
    );
  }

  if (showSignInHelp) {
    return (
      <div className="min-w-0 flex-1 p-4 flex items-center justify-center">
        <UnauthenticatedErrorCard
          message={message}
          onRetry={() => {
            void router.invalidate();
          }}
        />
      </div>
    );
  }

  return (
    <div className="flex min-h-[60vh] min-w-0 flex-1 items-center justify-center p-4">
      <Empty
        size="lg"
        role="alert"
        icon={<TriangleAlert />}
        title={message}
        actions={
          <>
            <Button
              variant="primary"
              onClick={() => {
                void router.invalidate();
              }}
            >
              {intl.formatMessage({ id: "common.action.retry" })}
            </Button>
            {isRoot ? (
              <Link to="/" className={buttonClass("secondary")}>
                {intl.formatMessage({ id: "common.action.home" })}
              </Link>
            ) : (
              <Button
                variant="secondary"
                onClick={() => {
                  window.history.back();
                }}
              >
                {intl.formatMessage({ id: "common.action.back" })}
              </Button>
            )}
          </>
        }
      />
    </div>
  );
}
