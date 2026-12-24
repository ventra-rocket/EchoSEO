import { KeyRound, Server } from "lucide-react";
import { FormattedMessage, useIntl } from "react-intl";
import { Section } from "@/client/components/Page";
import { DataforseoKeyMissingState } from "@/client/features/access-gate/DataforseoKeyMissingState";
import { buttonClass } from "@/client/ui/button";
import { isHostedClientAuthMode } from "@/lib/auth-mode";
import {
  BRIGHTDATA_FREE_REQUESTS_PER_MONTH,
  BRIGHTDATA_USD_PER_1000_REQUESTS,
  estimateLocalRunUsd,
  type LocalRankSource,
} from "@/shared/local-seo";
import { formatUsd } from "./localSeoLabels";

const SETUP_GUIDE_URL =
  "https://github.com/ventra-rocket/EchoSEO/blob/main/docs/SELF_HOSTING_DOCKER.md#local-rank-grid-without-dataforseo";

/** What one run takes from the service that will make its searches. */
export function LocalRunCost({
  source,
  dataforseoUsd,
}: {
  source: LocalRankSource;
  dataforseoUsd: number;
}) {
  const intl = useIntl();
  const brightData = useBrightDataPrice();
  return source === "brightdata" ? (
    <FormattedMessage id="localSeo.cost.brightdata" values={brightData} />
  ) : (
    <FormattedMessage
      id="localSeo.cost.dataforseo"
      values={{
        cost: (
          <span className="font-semibold text-foreground tabular-nums">
            {formatUsd(intl, dataforseoUsd)}
          </span>
        ),
      }}
    />
  );
}

/** Shown when no connected service can search Google Maps. */
export function LocalSourceMissing() {
  const intl = useIntl();
  const brightData = useBrightDataPrice();
  // Hosted workspaces cannot set server keys; their way in is DataForSEO.
  if (isHostedClientAuthMode()) return <DataforseoKeyMissingState />;
  return (
    <Section
      flush
      title={intl.formatMessage({ id: "localSeo.source.missing.title" })}
      description={intl.formatMessage({ id: "localSeo.source.missing.body" })}
      actions={
        <a
          href={SETUP_GUIDE_URL}
          target="_blank"
          rel="noreferrer"
          className={buttonClass("secondary")}
        >
          <FormattedMessage id="localSeo.source.missing.docs" />
        </a>
      }
    >
      <ul className="grid divide-border text-[13px] leading-relaxed text-muted-foreground max-md:divide-y md:grid-cols-2 md:divide-x">
        <li className="flex min-w-0 gap-3 px-5 py-4">
          <Server className="mt-0.5 size-4 shrink-0 text-foreground" />
          <span className="min-w-0 break-words">
            <FormattedMessage
              id="localSeo.source.missing.brightdata"
              values={brightData}
            />
          </span>
        </li>
        <li className="flex min-w-0 gap-3 px-5 py-4">
          <KeyRound className="mt-0.5 size-4 shrink-0 text-foreground" />
          <span className="min-w-0 break-words">
            <FormattedMessage
              id="localSeo.source.missing.dataforseo"
              values={{
                price: formatUsd(intl, estimateLocalRunUsd(1, 1).costUsd),
              }}
            />
          </span>
        </li>
      </ul>
    </Section>
  );
}

function useBrightDataPrice() {
  const intl = useIntl();
  return {
    free: BRIGHTDATA_FREE_REQUESTS_PER_MONTH,
    price: intl.formatNumber(BRIGHTDATA_USD_PER_1000_REQUESTS, {
      style: "currency",
      currency: "USD",
    }),
  };
}
