import { useRouterState } from "@tanstack/react-router";
import { FileQuestion } from "lucide-react";
import { useIntl } from "react-intl";
import { getRouteOwnedLocale } from "@/client/i18n/config";
import { buttonClass } from "@/client/ui/button";
import { Empty } from "@/client/ui/empty";
import { I18nProvider } from "@/client/i18n/I18nProvider";

export function LocalizedNotFound() {
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  });

  return (
    <I18nProvider locale={getRouteOwnedLocale(pathname)}>
      <NotFound />
    </I18nProvider>
  );
}

export function NotFound({ children }: { children?: React.ReactNode }) {
  const intl = useIntl();
  return (
    <div className="flex min-h-[70vh] w-full items-center justify-center p-4">
      <Empty
        size="lg"
        icon={<FileQuestion />}
        title={<h1>404</h1>}
        description={
          children || intl.formatMessage({ id: "common.notFound.body" })
        }
        actions={
          <a href="/" className={buttonClass("secondary")}>
            {intl.formatMessage({ id: "common.action.home" })}
          </a>
        }
      />
    </div>
  );
}
