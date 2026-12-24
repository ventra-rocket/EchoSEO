import * as React from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { FormattedMessage, useIntl } from "react-intl";
import { toast } from "sonner";
import { Page, Section } from "@/client/components/Page";
import { QueryErrorAlert } from "@/client/components/QueryErrorAlert";
import { SearchConsoleConnectionCard } from "@/client/features/gsc/SearchConsoleConnectionCard";
import { getLocalizedErrorMessage } from "@/client/lib/error-messages";
import {
  clearLastProjectId,
  getLastProjectId,
} from "@/client/lib/active-project";
import { Button, buttonClass } from "@/client/ui/button";
import { Dialog } from "@/client/ui/dialog";
import { Input } from "@/client/ui/input";
import { SettingsFooter, SettingsRow } from "@/client/ui/settings-row";
import { Skeleton } from "@/client/ui/skeleton";
import {
  archiveProject,
  getProjects,
  updateProject,
} from "@/serverFunctions/projects";
import type { ProjectSummary } from "./types";

export function ProjectSettings({ projectId }: { projectId: string }) {
  const intl = useIntl();
  const projectsQuery = useQuery({
    queryKey: ["projects"],
    queryFn: () => getProjects(),
  });
  const projects = projectsQuery.data ?? [];
  const project = projects.find((entry) => entry.id === projectId) ?? null;

  const back = (
    <Link to="/projects" className={buttonClass("ghost", "sm", false, "-ml-3")}>
      <ArrowLeft />
      <FormattedMessage id="projectsSettings.page.title" />
    </Link>
  );
  const title = intl.formatMessage({ id: "projectsSettings.route.heading" });

  if (!project) {
    return (
      <Page width="narrow" title={title} back={back}>
        {projectsQuery.isError ? (
          <QueryErrorAlert
            message={getLocalizedErrorMessage(
              intl,
              projectsQuery.error,
              intl.formatMessage({ id: "common.error.default" }),
            )}
            onRetry={() => void projectsQuery.refetch()}
            isRetrying={projectsQuery.isFetching}
          />
        ) : (
          <>
            <Skeleton className="h-52 rounded-2xl" />
            <Skeleton className="h-40 rounded-2xl" />
          </>
        )}
      </Page>
    );
  }

  return (
    <Page
      width="narrow"
      title={title}
      description={<span data-ph-mask>{project.name}</span>}
      back={back}
    >
      {/* key resets the form's local state when switching between projects */}
      <GeneralSection key={project.id} project={project} />

      <div id="search-console" className="scroll-mt-6">
        <SearchConsoleConnectionCard projectId={projectId} />
      </div>

      <DangerSection project={project} canArchive={projects.length > 1} />
    </Page>
  );
}

function GeneralSection({ project }: { project: ProjectSummary }) {
  const intl = useIntl();
  const queryClient = useQueryClient();
  const [name, setName] = React.useState(project.name);
  const [domain, setDomain] = React.useState(project.domain ?? "");

  const updateMutation = useMutation({
    mutationFn: () =>
      updateProject({
        data: {
          projectId: project.id,
          name: name.trim(),
          domain: domain.trim() || undefined,
        },
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["projects"] });
      toast.success(
        intl.formatMessage({ id: "projectsSettings.general.updateSuccess" }),
      );
    },
    onError: (error) =>
      toast.error(
        getLocalizedErrorMessage(
          intl,
          error,
          intl.formatMessage({ id: "projectsSettings.general.updateError" }),
        ),
      ),
  });

  const isDirty =
    name.trim() !== project.name ||
    (domain.trim() || "") !== (project.domain ?? "");

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (updateMutation.isPending) return;
    if (!name.trim()) {
      toast.error(
        intl.formatMessage({
          id: "projectsSettings.validation.nameRequired",
        }),
      );
      return;
    }
    updateMutation.mutate();
  };

  return (
    <Section
      title={intl.formatMessage({ id: "projectsSettings.section.general" })}
    >
      <form onSubmit={handleSubmit}>
        <div className="divide-y divide-border">
          <SettingsRow
            htmlFor="project-name"
            label={intl.formatMessage({ id: "projectsSettings.field.name" })}
          >
            <Input
              id="project-name"
              className="sm:w-80"
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={120}
            />
          </SettingsRow>
          <SettingsRow
            htmlFor="project-domain"
            label={
              <>
                <FormattedMessage id="projectsSettings.field.domain" />{" "}
                <span className="font-normal text-muted-foreground">
                  <FormattedMessage id="projectsSettings.field.domainOptional" />
                </span>
              </>
            }
          >
            <Input
              id="project-domain"
              className="sm:w-80"
              value={domain}
              onChange={(event) => setDomain(event.target.value)}
              placeholder={intl.formatMessage({
                id: "projectsSettings.field.domainPlaceholder",
              })}
              maxLength={255}
            />
          </SettingsRow>
        </div>
        <SettingsFooter>
          <Button
            type="submit"
            loading={updateMutation.isPending}
            disabled={!isDirty}
          >
            <FormattedMessage id="projectsSettings.general.save" />
          </Button>
        </SettingsFooter>
      </form>
    </Section>
  );
}

function DangerSection({
  project,
  canArchive,
}: {
  project: ProjectSummary;
  canArchive: boolean;
}) {
  const intl = useIntl();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [confirming, setConfirming] = React.useState(false);

  const archiveMutation = useMutation({
    mutationFn: () => archiveProject({ data: { projectId: project.id } }),
    onSuccess: async () => {
      if (getLastProjectId() === project.id) clearLastProjectId();
      await queryClient.invalidateQueries({ queryKey: ["projects"] });
      toast.success(
        intl.formatMessage({ id: "projectsSettings.danger.archiveSuccess" }),
      );
      // Re-resolve to a remaining project via the landing redirect.
      void navigate({ to: "/" });
    },
    onError: (error) => {
      setConfirming(false);
      toast.error(
        getLocalizedErrorMessage(
          intl,
          error,
          intl.formatMessage({ id: "projectsSettings.danger.archiveError" }),
        ),
      );
    },
  });

  return (
    <>
      <Section>
        <SettingsRow
          label={intl.formatMessage({ id: "projectsSettings.danger.title" })}
          description={intl.formatMessage({
            id: canArchive
              ? "projectsSettings.danger.canArchiveHint"
              : "projectsSettings.danger.cannotArchiveHint",
          })}
        >
          <Button
            variant="destructive"
            onClick={() => setConfirming(true)}
            disabled={!canArchive}
          >
            <FormattedMessage id="projectsSettings.danger.title" />
          </Button>
        </SettingsRow>
      </Section>
      <Dialog
        open={confirming}
        onOpenChange={setConfirming}
        title={intl.formatMessage({ id: "projectsSettings.danger.title" })}
        description={
          <FormattedMessage
            id="projectsSettings.danger.confirmBody"
            values={{
              name: project.name,
              b: (chunks) => (
                <span className="font-medium text-foreground">{chunks}</span>
              ),
            }}
          />
        }
        footer={
          <>
            <Button
              variant="ghost"
              onClick={() => setConfirming(false)}
              disabled={archiveMutation.isPending}
            >
              <FormattedMessage id="projectsSettings.action.cancel" />
            </Button>
            <Button
              variant="destructive"
              loading={archiveMutation.isPending}
              onClick={() => archiveMutation.mutate()}
            >
              <FormattedMessage id="projectsSettings.danger.confirmButton" />
            </Button>
          </>
        }
      />
    </>
  );
}
