import { createFileRoute } from "@tanstack/react-router";
import { Users } from "lucide-react";
import { useIntl } from "react-intl";
import { Page } from "@/client/components/Page";
import { MembersManager } from "@/client/features/members/MembersManager";
import { Empty } from "@/client/ui/empty";
import { isHostedClientAuthMode } from "@/lib/auth-mode";

export const Route = createFileRoute("/_app/members")({
  component: MembersPage,
});

function MembersPage() {
  const intl = useIntl();
  return (
    <Page
      width="narrow"
      title={intl.formatMessage({ id: "members.title" })}
      description={intl.formatMessage({ id: "members.subtitle" })}
    >
      {isHostedClientAuthMode() ? (
        <MembersManager />
      ) : (
        <Empty
          bordered
          icon={<Users />}
          title={intl.formatMessage({ id: "members.hostedOnly" })}
        />
      )}
    </Page>
  );
}
