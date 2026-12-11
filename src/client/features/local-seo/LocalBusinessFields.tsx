import { useId, useState } from "react";
import { FormattedMessage, useIntl } from "react-intl";
import { parseGoogleMapsLink } from "@/shared/local-seo-maps-link";
import type { LocalTrackerDraft } from "./localTrackerDraft";

/**
 * Who the tracker follows: the business's name, its Google CID and website,
 * with a paste-a-Maps-link shortcut that fills them in without a paid lookup.
 */
export function LocalBusinessFields({
  draft,
  onChange,
}: {
  draft: LocalTrackerDraft;
  onChange: (patch: Partial<LocalTrackerDraft>) => void;
}) {
  const intl = useIntl();
  const fieldId = useId();
  const [mapsLink, setMapsLink] = useState("");
  const [linkStatus, setLinkStatus] = useState<"idle" | "read" | "unreadable">(
    "idle",
  );

  const readMapsLink = () => {
    const details = parseGoogleMapsLink(mapsLink);
    if (!details) {
      setLinkStatus("unreadable");
      return;
    }
    setLinkStatus("read");
    onChange({
      ...(details.name &&
        !draft.businessName && { businessName: details.name }),
      ...(details.cid && { cid: details.cid }),
      ...(details.latitude != null &&
        details.longitude != null && {
          latitude: String(details.latitude),
          longitude: String(details.longitude),
        }),
    });
  };

  return (
    <>
      <div className="rounded-lg bg-base-200/60 p-3">
        <label htmlFor={`${fieldId}-1`} className="form-control">
          <span className="label-text mb-1 text-xs font-medium">
            <FormattedMessage id="localSeo.form.mapsLink" />
          </span>
          <div className="flex gap-2">
            <input
              id={`${fieldId}-1`}
              className="input input-bordered input-sm w-full"
              value={mapsLink}
              placeholder="https://www.google.com/maps/place/…"
              onChange={(event) => {
                setMapsLink(event.target.value);
                setLinkStatus("idle");
              }}
            />
            <button
              type="button"
              className="btn btn-sm"
              disabled={!mapsLink.trim()}
              onClick={readMapsLink}
            >
              <FormattedMessage id="localSeo.form.mapsLinkRead" />
            </button>
          </div>
        </label>
        <p
          className={`mt-1 text-xs ${linkStatus === "unreadable" ? "text-error" : "text-base-content/60"}`}
          role="status"
        >
          <FormattedMessage
            id={
              linkStatus === "unreadable"
                ? "localSeo.form.mapsLinkUnreadable"
                : linkStatus === "read"
                  ? "localSeo.form.mapsLinkRead.done"
                  : "localSeo.form.mapsLinkHint"
            }
          />
        </p>
      </div>

      <fieldset className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <legend className="mb-1 text-sm font-semibold">
          <FormattedMessage id="localSeo.form.business.heading" />
        </legend>
        <label htmlFor={`${fieldId}-2`} className="form-control sm:col-span-2">
          <span className="label-text mb-1 text-xs">
            <FormattedMessage id="localSeo.form.businessName" />
          </span>
          <input
            id={`${fieldId}-2`}
            className="input input-bordered input-sm w-full"
            value={draft.businessName}
            onChange={(event) => onChange({ businessName: event.target.value })}
            maxLength={300}
            required
          />
        </label>
        <label htmlFor={`${fieldId}-3`} className="form-control">
          <span className="label-text mb-1 text-xs">
            <FormattedMessage id="localSeo.form.cid" />
          </span>
          <input
            id={`${fieldId}-3`}
            className="input input-bordered input-sm w-full font-mono"
            inputMode="numeric"
            value={draft.cid}
            onChange={(event) =>
              onChange({ cid: event.target.value.replace(/\D/g, "") })
            }
            maxLength={20}
          />
        </label>
        <label htmlFor={`${fieldId}-4`} className="form-control">
          <span className="label-text mb-1 text-xs">
            <FormattedMessage id="localSeo.form.domain" />
          </span>
          <input
            id={`${fieldId}-4`}
            className="input input-bordered input-sm w-full"
            value={draft.domain}
            placeholder={intl.formatMessage({
              id: "localSeo.form.domainPlaceholder",
            })}
            onChange={(event) => onChange({ domain: event.target.value })}
          />
        </label>
        <p className="text-xs text-base-content/60 sm:col-span-2">
          <FormattedMessage id="localSeo.form.matchHint" />
        </p>
        <label htmlFor={`${fieldId}-5`} className="form-control sm:col-span-2">
          <span className="label-text mb-1 text-xs">
            <FormattedMessage id="localSeo.form.address" />
          </span>
          <input
            id={`${fieldId}-5`}
            className="input input-bordered input-sm w-full"
            value={draft.address}
            onChange={(event) => onChange({ address: event.target.value })}
            maxLength={500}
          />
        </label>
      </fieldset>
    </>
  );
}
