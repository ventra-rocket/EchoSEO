import { Link } from "@tanstack/react-router";
import { KeyRound } from "lucide-react";
import { useIntl } from "react-intl";
import { dataforseoHelpLinkOptions } from "@/client/navigation/items";
import { buttonClass } from "@/client/ui/button";
import { Empty } from "@/client/ui/empty";

/**
 * The one state for "this surface needs DataForSEO and the workspace has no
 * key". Every DataForSEO-backed query composes `enabled: ...configured === true`,
 * so with no key nothing is requested — and each surface used to fill the gap
 * with its own "no results", "enter a domain" or "request failed" copy, which
 * reports absence of evidence as evidence of absence.
 *
 * Deliberately offers no retry: a retry cannot send a request the key gate is
 * blocking, so the only action that can help is adding the key.
 */
export function DataforseoKeyMissingState() {
  const intl = useIntl();
  return (
    <Empty
      bordered
      icon={<KeyRound />}
      title={intl.formatMessage({ id: "seoProvider.keyMissing.title" })}
      description={intl.formatMessage({
        id: "seoProvider.keyMissing.description",
      })}
      actions={
        <Link
          {...dataforseoHelpLinkOptions}
          className={buttonClass("secondary", "lg")}
        >
          {intl.formatMessage({ id: "seoProvider.keyMissing.helpLink" })}
        </Link>
      }
    />
  );
}
