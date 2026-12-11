import { createFileRoute, Outlet } from "@tanstack/react-router";
import { FormattedMessage } from "react-intl";

export const Route = createFileRoute("/_project/p/$projectId/local-seo")({
  component: LocalSeoLayout,
});

function LocalSeoLayout() {
  return (
    <div className="px-4 py-4 pb-24 overflow-auto md:px-6 md:py-6 md:pb-8">
      <div className="mx-auto max-w-7xl space-y-4">
        <div>
          <h1 className="text-2xl font-semibold">
            <FormattedMessage id="nav.localSeo" />
          </h1>
          <p className="text-sm text-base-content/70">
            <FormattedMessage id="localSeo.page.subtitle" />
          </p>
        </div>

        <Outlet />
      </div>
    </div>
  );
}
