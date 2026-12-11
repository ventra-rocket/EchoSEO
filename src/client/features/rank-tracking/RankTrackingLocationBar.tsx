import { Link } from "@tanstack/react-router";
import { MapPin, Plus } from "lucide-react";
import { FormattedMessage } from "react-intl";
import { LOCATIONS } from "@/client/features/keywords/locations";
import type { RankTrackingConfig } from "@/types/schemas/rank-tracking";
import { marketLabel } from "./RankTrackingMarketFields";
import { needsLanguageLabel } from "./rankTrackingMarkets";

/**
 * The countries and languages one domain is tracked in, as tabs that switch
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
  const locations = configs.filter((other) => other.domain === config.domain);
  return (
    <div className="flex flex-wrap items-center gap-1.5 px-1 pb-3">
      <MapPin className="size-3.5 text-base-content/50" aria-hidden />
      {locations.map((location) => (
        <Link
          key={location.id}
          to="/p/$projectId/rank-tracking/$configId"
          params={{ projectId, configId: location.id }}
          className={`btn btn-xs ${
            location.id === config.id ? "btn-active" : "btn-ghost"
          }`}
          aria-current={location.id === config.id ? "page" : undefined}
        >
          {needsLanguageLabel(location, locations)
            ? marketLabel(location)
            : (LOCATIONS[location.locationCode] ?? location.locationCode)}
        </Link>
      ))}
      <button
        type="button"
        className="btn btn-ghost btn-xs gap-1"
        onClick={onAddLocation}
      >
        <Plus className="size-3" />
        <FormattedMessage id="rank.config.addLocation.button" />
      </button>
    </div>
  );
}
