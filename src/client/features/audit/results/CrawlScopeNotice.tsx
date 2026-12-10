import { Info } from "lucide-react";
import { FormattedMessage } from "react-intl";

/** What part of the site this audit was launched to cover, when not all of it. */
export function CrawlScopeNotice({
  config,
}: {
  config: { pathPrefix?: string; excludePaths?: string[] };
}) {
  const { pathPrefix, excludePaths = [] } = config;
  if (!pathPrefix && excludePaths.length === 0) return null;
  return (
    <div className="alert items-start" role="status">
      <Info className="size-5 shrink-0" />
      <div className="space-y-1 text-sm">
        {pathPrefix ? (
          <p className="font-medium">
            <FormattedMessage
              id="audit.results.scopeNotice.subfolder"
              values={{ path: pathPrefix }}
            />
          </p>
        ) : null}
        {excludePaths.length > 0 ? (
          <p>
            <FormattedMessage
              id="audit.results.scopeNotice.excluded"
              values={{ paths: excludePaths.join(", ") }}
            />
          </p>
        ) : null}
        <p className="text-base-content/70">
          <FormattedMessage id="audit.results.scopeNotice.note" />
        </p>
      </div>
    </div>
  );
}
