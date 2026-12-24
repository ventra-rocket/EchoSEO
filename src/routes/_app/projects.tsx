import * as React from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FolderPlus, Plus } from "lucide-react";
import { FormattedMessage, useIntl } from "react-intl";
import { toast } from "sonner";
import {
  getArchivedProjects,
  getProjects,
  restoreProject,
} from "@/serverFunctions/projects";
import { getSiteCards } from "@/serverFunctions/audit";
import { getLocalizedErrorMessage } from "@/client/lib/error-messages";
import { getLastProjectId } from "@/client/lib/active-project";
import { Page, Section } from "@/client/components/Page";
import { QueryErrorAlert } from "@/client/components/QueryErrorAlert";
import { CreateProjectModal } from "@/client/features/projects/CreateProjectModal";
import { GscImportModal } from "@/client/features/gsc/GscImportModal";
import { GoogleGlyph } from "@/client/features/gsc/GoogleGlyph";
import { SiteCard } from "@/client/features/audit/cards/SiteCard";
import { Button } from "@/client/ui/button";
import { Empty } from "@/client/ui/empty";
import { Skeleton } from "@/client/ui/skeleton";

export const Route = createFileRoute("/_app/projects")({
  component: ProjectsPage,
});

function ProjectsPage() {
  const intl = useIntl();
  const [creating, setCreating] = React.useState(false);
  const [importing, setImporting] = React.useState(false);
  // Read after mount to keep SSR/first render stable.
  const [currentProjectId, setCurrentProjectId] = React.useState<string | null>(
    null,
  );
  React.useEffect(() => {
    setCurrentProjectId(getLastProjectId());
  }, []);
  const projectsQuery = useQuery({
    queryKey: ["projects"],
    queryFn: () => getProjects(),
  });
  const projects = projectsQuery.data ?? [];
  // Its own query, not part of `getProjects`: the crawl summary is heavier than
  // the project list and the list must render before it arrives.
  const cardsQuery = useQuery({
    queryKey: ["siteCards"],
    queryFn: () => getSiteCards(),
  });

  // Ahrefs' own onboarding is this button. A user who has connected Google
  // should not have to retype domains this app can already read from their
  // verified properties.
  const actions = (
    <>
      <Button
        variant="secondary"
        size="lg"
        icon={<GoogleGlyph />}
        onClick={() => setImporting(true)}
      >
        <FormattedMessage id="gsc.import.title" />
      </Button>
      <Button size="lg" icon={<Plus />} onClick={() => setCreating(true)}>
        <FormattedMessage id="projectsSettings.newProject.action" />
      </Button>
    </>
  );

  return (
    <Page
      title={intl.formatMessage({ id: "projectsSettings.page.title" })}
      description={intl.formatMessage({ id: "projectsSettings.page.subtitle" })}
      actions={projects.length > 0 ? actions : null}
    >
      {projectsQuery.isLoading ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <Skeleton className="h-44 rounded-2xl" />
          <Skeleton className="h-44 rounded-2xl" />
        </div>
      ) : projectsQuery.isError ? (
        <QueryErrorAlert
          message={getLocalizedErrorMessage(
            intl,
            projectsQuery.error,
            intl.formatMessage({ id: "common.error.default" }),
          )}
          onRetry={() => void projectsQuery.refetch()}
          isRetrying={projectsQuery.isFetching}
        />
      ) : projects.length === 0 ? (
        <Empty
          bordered
          size="lg"
          icon={<FolderPlus />}
          title={intl.formatMessage({ id: "projectsSettings.empty.title" })}
          description={intl.formatMessage({
            id: "projectsSettings.empty.body",
          })}
          actions={actions}
        />
      ) : (
        <ul className="grid gap-4 lg:grid-cols-2">
          {projects.map((project) => (
            <li key={project.id} className="min-w-0">
              <SiteCard
                projectId={project.id}
                projectName={project.name}
                domain={project.domain}
                // A project with no audit target has no card row at all; the
                // component renders the "run the first audit" state for it.
                card={
                  cardsQuery.data?.find(
                    (entry) => entry.projectId === project.id,
                  ) ?? null
                }
                isCurrent={project.id === currentProjectId}
              />
            </li>
          ))}
        </ul>
      )}

      <ArchivedProjects />

      {creating ? (
        <CreateProjectModal onClose={() => setCreating(false)} />
      ) : null}
      {importing ? (
        <GscImportModal onClose={() => setImporting(false)} />
      ) : null}
    </Page>
  );
}

function ArchivedProjects() {
  const intl = useIntl();
  const queryClient = useQueryClient();
  const archivedQuery = useQuery({
    queryKey: ["projects", "archived"],
    queryFn: () => getArchivedProjects(),
  });
  const archived = archivedQuery.data ?? [];

  const restoreMutation = useMutation({
    mutationFn: (projectId: string) =>
      restoreProject({ data: { archivedProjectId: projectId } }),
    onSuccess: async () => {
      // Prefix match invalidates both the active and archived lists.
      await queryClient.invalidateQueries({ queryKey: ["projects"] });
      toast.success(
        intl.formatMessage({ id: "projectsSettings.archived.restoreSuccess" }),
      );
    },
    onError: (error) =>
      toast.error(
        getLocalizedErrorMessage(
          intl,
          error,
          intl.formatMessage({
            id: "projectsSettings.archived.restoreError",
          }),
        ),
      ),
  });

  if (archived.length === 0) return null;

  return (
    <Section
      flush
      title={intl.formatMessage({ id: "projectsSettings.archived.heading" })}
    >
      <ul className="divide-y divide-border">
        {archived.map((project) => (
          <li
            key={project.id}
            className="flex items-center justify-between gap-4 px-5 py-3.5"
          >
            <span className="min-w-0">
              <span className="block truncate text-sm font-medium">
                {project.name}
              </span>
              <span className="block truncate text-[13px] text-muted-foreground">
                {project.domain ??
                  intl.formatMessage({
                    id: "projectsSettings.archived.noDomain",
                  })}
              </span>
            </span>
            <Button
              variant="secondary"
              loading={
                restoreMutation.isPending &&
                restoreMutation.variables === project.id
              }
              disabled={restoreMutation.isPending}
              onClick={() => restoreMutation.mutate(project.id)}
            >
              <FormattedMessage id="projectsSettings.archived.restore" />
            </Button>
          </li>
        ))}
      </ul>
    </Section>
  );
}
