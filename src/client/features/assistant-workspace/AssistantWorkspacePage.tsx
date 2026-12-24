import type { ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { KeyRound, Plug } from "lucide-react";
import { FormattedMessage, useIntl } from "react-intl";
import { Page, Section } from "@/client/components/Page";
import { QueryErrorAlert } from "@/client/components/QueryErrorAlert";
import { buttonClass } from "@/client/ui/button";
import { Empty } from "@/client/ui/empty";
import { SkeletonText } from "@/client/ui/skeleton";
import { isHostedClientAuthMode } from "@/lib/auth-mode";
import { getProjectAccess } from "@/serverFunctions/projects";
import { getAssistantWorkspaceIdentity } from "@/serverFunctions/assistant-workspace";
import { AssistantWorkspaceConversation } from "./AssistantWorkspaceConversation";

export function AssistantWorkspacePage({ projectId }: { projectId: string }) {
  const intl = useIntl();
  const project = useQuery({
    queryKey: ["project-access", projectId],
    queryFn: () => getProjectAccess({ data: { projectId } }),
  });
  const identity = useQuery({
    queryKey: ["assistant-workspace-identity", projectId],
    queryFn: () => getAssistantWorkspaceIdentity({ data: { projectId } }),
  });

  if (project.isLoading || identity.isLoading) {
    return (
      <WorkspacePage>
        <Section>
          <SkeletonText
            lines={6}
            className="max-w-2xl py-2"
            label={intl.formatMessage({ id: "ui.loading" })}
          />
        </Section>
      </WorkspacePage>
    );
  }
  if (project.isError || identity.isError || !project.data || !identity.data) {
    return (
      <WorkspacePage>
        <QueryErrorAlert
          message={intl.formatMessage({
            id: "aiWorkspace.workspace.unavailable",
          })}
          onRetry={() => {
            void project.refetch();
            void identity.refetch();
          }}
          isRetrying={project.isFetching || identity.isFetching}
        />
      </WorkspacePage>
    );
  }
  return (
    <WorkspacePage
      description={
        <FormattedMessage
          id="aiWorkspace.workspace.privateTo"
          values={{ projectName: project.data.name }}
        />
      }
      actions={
        identity.data.available ? (
          <Link to="/ai" className={buttonClass("secondary", "lg")}>
            <Plug />
            <FormattedMessage id="aiWorkspace.workspace.mcpSetupLink" />
          </Link>
        ) : null
      }
    >
      {identity.data.available ? (
        <Section flush>
          <AssistantWorkspaceConversation
            projectId={projectId}
            userId={identity.data.userId}
          />
        </Section>
      ) : (
        <Empty
          bordered
          size="lg"
          icon={<KeyRound />}
          title={
            <FormattedMessage id="aiWorkspace.workspace.setupRequired.title" />
          }
          description={
            <FormattedMessage
              id={
                isHostedClientAuthMode()
                  ? "aiWorkspace.workspace.setupRequired.hostedReason"
                  : "aiWorkspace.workspace.setupRequired.missingKeyReason"
              }
            />
          }
          actions={
            <Link to="/ai" className={buttonClass("primary", "lg")}>
              <FormattedMessage id="aiWorkspace.workspace.setupRequired.openLink" />
            </Link>
          }
        />
      )}
    </WorkspacePage>
  );
}

function WorkspacePage({
  description,
  actions,
  children,
}: {
  description?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Page
      title={<FormattedMessage id="nav.assistantWorkspace" />}
      description={description}
      actions={actions}
    >
      {children}
    </Page>
  );
}
