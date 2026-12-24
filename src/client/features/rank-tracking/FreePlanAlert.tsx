import { Link } from "@tanstack/react-router";
import { FormattedMessage } from "react-intl";
import { Alert } from "@/client/ui/alert";
import { SUBSCRIBE_ROUTE } from "@/shared/billing";

export function FreePlanAlert({ visible }: { visible: boolean }) {
  if (!visible) return null;

  return (
    <Alert tone="warning">
      <FormattedMessage
        id="rank.config.freePlan.body"
        values={{
          link: (chunks) => (
            <Link
              to={SUBSCRIBE_ROUTE}
              search={{ upgrade: true }}
              className="font-medium underline underline-offset-2"
            >
              {chunks}
            </Link>
          ),
        }}
      />
    </Alert>
  );
}
