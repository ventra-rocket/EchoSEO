import { Link } from "@tanstack/react-router";
import { MapPin, Plus } from "lucide-react";
import { FormattedMessage, useIntl } from "react-intl";
import { LOCATIONS } from "@/client/features/keywords/locations";
import { Button, buttonClass } from "@/client/ui/button";
import type { RankTrackingConfig } from "@/types/schemas/rank-tracking";
import { marketLabel } from "./RankTrackingMarketFields";
import { needsLanguageLabel } from "./rankTrackingMarkets";

/**
 * The countries and languages one domain is tracked in, as links that switch
 * between their trackers, plus the way to add another.
 */
export function RankTrackingLocationBar({
  config,
  configs,
  projectId,
  onAddLocation,
}: {
  config: RankTrackingConfig;
  /** Every active tracker in the project. */
  configs: RankTrackingConfig[];
  projectId: string;
  onAddLocation: () => void;
}) {
  const intl = useIntl();
  const locations = configs.filter((other) => other.domain === config.domain);
  return (
    <nav
      aria-label={intl.formatMessage({ id: "rank.config.market.label" })}
      className="flex min-w-0 flex-wrap items-center gap-1.5"
    >
      {locations.map((location) => {
        const current = location.id === config.id;
        return (
          <Link
            key={location.id}
            to="/p/$projectId/rank-tracking/$configId"
            params={{ projectId, configId: location.id }}
            className={buttonClass(current ? "secondary" : "ghost", "md")}
            aria-current={current ? "page" : undefined}
          >
            {current && (
              <MapPin className="size-3.5! text-primary" aria-hidden />
            )}
            {needsLanguageLabel(location, locations)
              ? marketLabel(location)
              : (LOCATIONS[location.locationCode] ?? location.locationCode)}
          </Link>
        );
      })}
      <Button variant="ghost" icon={<Plus />} onClick={onAddLocation}>
        <FormattedMessage id="rank.config.addLocation.button" />
      </Button>
    </nav>
  );
}
