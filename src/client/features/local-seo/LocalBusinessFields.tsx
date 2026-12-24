import { useId, useState } from "react";
import { FormattedMessage, useIntl } from "react-intl";
import { Button } from "@/client/ui/button";
import { Field, Input } from "@/client/ui/input";
import { cn } from "@/client/ui/lib/utils";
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
      <div className="rounded-xl bg-muted/70 p-4">
        <Field
          id={`${fieldId}-1`}
          label={intl.formatMessage({ id: "localSeo.form.mapsLink" })}
          optional
        >
          <div className="flex gap-2">
            <Input
              id={`${fieldId}-1`}
              value={mapsLink}
              placeholder="https://www.google.com/maps/place/…"
              aria-describedby={`${fieldId}-link-status`}
              invalid={linkStatus === "unreadable"}
              onChange={(event) => {
                setMapsLink(event.target.value);
                setLinkStatus("idle");
              }}
            />
            <Button
              variant="secondary"
              disabled={!mapsLink.trim()}
              onClick={readMapsLink}
            >
              <FormattedMessage id="localSeo.form.mapsLinkRead" />
            </Button>
          </div>
        </Field>
        <p
          id={`${fieldId}-link-status`}
          className={cn(
            "mt-2 text-xs",
            linkStatus === "unreadable"
              ? "text-red-600 dark:text-red-400"
              : linkStatus === "read"
                ? "text-emerald-700 dark:text-emerald-400"
                : "text-muted-foreground",
          )}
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

      <fieldset className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <legend className="mb-3 text-sm font-semibold">
          <FormattedMessage id="localSeo.form.business.heading" />
        </legend>
        <Field
          id={`${fieldId}-2`}
          className="sm:col-span-2"
          label={intl.formatMessage({ id: "localSeo.form.businessName" })}
          required
        >
          <Input
            id={`${fieldId}-2`}
            value={draft.businessName}
            onChange={(event) => onChange({ businessName: event.target.value })}
            maxLength={300}
            required
          />
        </Field>
        <Field
          id={`${fieldId}-3`}
          label={intl.formatMessage({ id: "localSeo.form.cid" })}
        >
          <Input
            id={`${fieldId}-3`}
            inputMode="numeric"
            value={draft.cid}
            onChange={(event) =>
              onChange({ cid: event.target.value.replace(/\D/g, "") })
            }
            maxLength={20}
          />
        </Field>
        <Field
          id={`${fieldId}-4`}
          label={intl.formatMessage({ id: "localSeo.form.domain" })}
          optional
        >
          <Input
            id={`${fieldId}-4`}
            value={draft.domain}
            placeholder={intl.formatMessage({
              id: "localSeo.form.domainPlaceholder",
            })}
            onChange={(event) => onChange({ domain: event.target.value })}
          />
        </Field>
        <p className="-mt-1 text-xs text-muted-foreground sm:col-span-2">
          <FormattedMessage id="localSeo.form.matchHint" />
        </p>
        <Field
          id={`${fieldId}-5`}
          className="sm:col-span-2"
          label={intl.formatMessage({ id: "localSeo.form.address" })}
          optional
        >
          <Input
            id={`${fieldId}-5`}
            value={draft.address}
            onChange={(event) => onChange({ address: event.target.value })}
            maxLength={500}
          />
        </Field>
      </fieldset>
    </>
  );
}
