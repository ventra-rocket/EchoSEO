import { Monitor, Smartphone } from "lucide-react";
import { useIntl } from "react-intl";
import type { MessageId } from "@/client/i18n/messages";
import { SegmentedControl } from "@/client/ui/segmented-control";
import { Select } from "@/client/ui/select";
import type { ComparePeriod } from "@/types/schemas/rank-tracking";

const COMPARE_PERIODS: readonly { value: ComparePeriod; id: MessageId }[] = [
  { value: "1d", id: "rank.config.detail.comparePeriod.1d" },
  { value: "7d", id: "rank.config.detail.comparePeriod.7d" },
  { value: "30d", id: "rank.config.detail.comparePeriod.30d" },
  { value: "90d", id: "rank.config.detail.comparePeriod.90d" },
];

/** The device and the comparison every number on the page is read for. */
export function RankTrackingViewControls({
  hasBothDevices,
  activeDevice,
  onActiveDeviceChange,
  comparePeriod,
  onComparePeriodChange,
}: {
  hasBothDevices: boolean;
  activeDevice: "desktop" | "mobile";
  onActiveDeviceChange: (device: "desktop" | "mobile") => void;
  comparePeriod: ComparePeriod;
  onComparePeriodChange: (period: ComparePeriod) => void;
}) {
  const intl = useIntl();
  return (
    <div className="flex min-w-0 items-center gap-2">
      {hasBothDevices && (
        <SegmentedControl
          aria-label={intl.formatMessage({
            id: "rank.config.form.devicesLabel",
          })}
          options={[
            {
              value: "desktop",
              icon: <Monitor />,
              label: intl.formatMessage({ id: "rank.config.device.desktop" }),
            },
            {
              value: "mobile",
              icon: <Smartphone />,
              label: intl.formatMessage({ id: "rank.config.device.mobile" }),
            },
          ]}
          value={activeDevice}
          onValueChange={(value) =>
            onActiveDeviceChange(value === "mobile" ? "mobile" : "desktop")
          }
        />
      )}
      <Select
        className="w-auto min-w-0"
        aria-label={intl.formatMessage({
          id: "rank.config.detail.comparePeriod.title",
        })}
        options={COMPARE_PERIODS.map(({ value, id }) => ({
          value,
          label: intl.formatMessage({ id }),
        }))}
        value={comparePeriod}
        onChange={(event) => {
          const picked = COMPARE_PERIODS.find(
            ({ value }) => value === event.target.value,
          );
          if (picked) onComparePeriodChange(picked.value);
        }}
      />
    </div>
  );
}
