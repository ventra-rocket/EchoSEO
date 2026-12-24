import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useIntl } from "react-intl";
import { getProjects } from "@/serverFunctions/projects";
import {
  clearLastProjectId,
  getLastProjectId,
} from "@/client/lib/active-project";
import {
  getErrorCode,
  getLocalizedErrorMessage,
} from "@/client/lib/error-messages";
import { AuthConfigErrorCard } from "@/client/components/AuthConfigErrorCard";
import { QueryErrorAlert } from "@/client/components/QueryErrorAlert";
import { UnauthenticatedErrorCard } from "@/client/components/UnauthenticatedErrorCard";
import { Spinner } from "@/client/ui/spinner";
import { SUBSCRIBE_ROUTE } from "@/shared/billing";

export const Route = createFileRoute("/_app/")({
  component: IndexRedirect,
});

function IndexRedirect() {
  const intl = useIntl();
  const navigate = useNavigate();

  const { data, error, isError, isFetching, refetch } = useQuery({
    queryKey: ["projects"],
    queryFn: () => getProjects(),
    retry: false,
  });

  useEffect(() => {
    if (!data) return;

    // An org with no projects (e.g. a member who switched to their own empty
    // workspace) has nothing to open — send them to Projects to create one
    // instead of leaving them on an endless spinner.
    if (data.length === 0) {
      void navigate({ to: "/projects" });
      return;
    }

    // localStorage is untrusted — only honor the remembered project if it's
    // actually in the org's list; otherwise fall back to the most recent and
    // clear the stale id.
    const lastProjectId = getLastProjectId();
    const target = data.find((project) => project.id === lastProjectId);
    if (lastProjectId && !target) {
      clearLastProjectId();
    }

    void navigate({
      to: "/p/$projectId",
      params: { projectId: (target ?? data[0]).id },
    });
  }, [data, navigate]);

  useEffect(() => {
    if (getErrorCode(error) !== "PAYMENT_REQUIRED") {
      return;
    }

    void navigate({ href: SUBSCRIBE_ROUTE });
  }, [error, navigate]);

  if (isError) {
    const errorCode = getErrorCode(error);

    if (errorCode === "AUTH_CONFIG_MISSING") {
      return (
        <div className="flex items-center justify-center h-full p-4">
          <AuthConfigErrorCard
            message={getLocalizedErrorMessage(
              intl,
              error,
              intl.formatMessage({ id: "common.error.code.internal" }),
            )}
            onRetry={() => {
              void refetch();
            }}
          />
        </div>
      );
    }

    if (errorCode === "UNAUTHENTICATED") {
      return (
        <div className="flex items-center justify-center h-full p-4">
          <UnauthenticatedErrorCard
            message={intl.formatMessage({
              id: "common.error.code.unauthenticated",
            })}
            onRetry={() => {
              void refetch();
            }}
          />
        </div>
      );
    }

    if (errorCode === "PAYMENT_REQUIRED") {
      return (
        <div className="flex items-center justify-center h-full p-4">
          <p className="max-w-xl text-center text-sm text-muted-foreground">
            {intl.formatMessage({ id: "common.auth.redirectingBilling" })}
          </p>
        </div>
      );
    }

    return (
      <div className="flex items-center justify-center h-full p-4">
        <div className="w-full max-w-xl">
          <QueryErrorAlert
            message={getLocalizedErrorMessage(
              intl,
              error,
              intl.formatMessage({ id: "common.error.code.internal" }),
            )}
            onRetry={() => {
              void refetch();
            }}
            isRetrying={isFetching}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-center h-full">
      <Spinner className="size-5 text-muted-foreground" />
    </div>
  );
}
