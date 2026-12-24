import * as React from "react";
import { useNavigate } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { FormattedMessage, useIntl } from "react-intl";
import { toast } from "sonner";
import { getLocalizedErrorMessage } from "@/client/lib/error-messages";
import { setLastProjectId } from "@/client/lib/active-project";
import { Alert } from "@/client/ui/alert";
import { Button } from "@/client/ui/button";
import { Dialog } from "@/client/ui/dialog";
import { Field, Input } from "@/client/ui/input";
import { createProject } from "@/serverFunctions/projects";

export function CreateProjectModal({ onClose }: { onClose: () => void }) {
  const intl = useIntl();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [name, setName] = React.useState("");
  const [nameMissing, setNameMissing] = React.useState(false);
  const [domain, setDomain] = React.useState("");

  const createMutation = useMutation({
    mutationFn: () =>
      createProject({
        data: { name: name.trim(), domain: domain.trim() || undefined },
      }),
    onSuccess: async (created) => {
      setLastProjectId(created.id);
      await queryClient.invalidateQueries({ queryKey: ["projects"] });
      onClose();
      toast.success(
        intl.formatMessage({ id: "projectsSettings.createProject.success" }),
      );
      // Land on the new project's settings so they can connect Search Console
      // and finish setting up the workspace.
      void navigate({
        to: "/p/$projectId/settings",
        params: { projectId: created.id },
      });
    },
  });

  const isPending = createMutation.isPending;

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (isPending) return;
    if (!name.trim()) {
      setNameMissing(true);
      return;
    }
    createMutation.mutate();
  };

  return (
    <Dialog
      open
      sheet
      onOpenChange={() => {
        if (!isPending) onClose();
      }}
      title={intl.formatMessage({ id: "projectsSettings.newProject.action" })}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={isPending}>
            <FormattedMessage id="projectsSettings.action.cancel" />
          </Button>
          <Button type="submit" form="create-project" loading={isPending}>
            <FormattedMessage id="projectsSettings.createProject.submit" />
          </Button>
        </>
      }
    >
      <form
        id="create-project"
        onSubmit={handleSubmit}
        className="space-y-4 pb-2"
      >
        <Field
          id="new-project-name"
          label={intl.formatMessage({ id: "projectsSettings.field.name" })}
          error={
            nameMissing
              ? intl.formatMessage({
                  id: "projectsSettings.validation.nameRequired",
                })
              : undefined
          }
        >
          <Input
            id="new-project-name"
            size="lg"
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              setNameMissing(false);
            }}
            placeholder={intl.formatMessage({
              id: "projectsSettings.field.namePlaceholder",
            })}
            maxLength={120}
            data-autofocus
          />
        </Field>
        <Field
          id="new-project-domain"
          label={intl.formatMessage({ id: "projectsSettings.field.domain" })}
          optional={intl.formatMessage({
            id: "projectsSettings.field.domainOptional",
          })}
          hint={intl.formatMessage({
            id: "projectsSettings.createProject.hint",
          })}
        >
          <Input
            id="new-project-domain"
            size="lg"
            value={domain}
            onChange={(event) => setDomain(event.target.value)}
            placeholder={intl.formatMessage({
              id: "projectsSettings.field.domainPlaceholder",
            })}
            maxLength={255}
          />
        </Field>
        {createMutation.isError ? (
          <Alert tone="danger">
            {getLocalizedErrorMessage(
              intl,
              createMutation.error,
              intl.formatMessage({
                id: "projectsSettings.createProject.error",
              }),
            )}
          </Alert>
        ) : null}
      </form>
    </Dialog>
  );
}
