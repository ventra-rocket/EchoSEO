import { useState } from "react";
import { useIntl } from "react-intl";
import { UserPlus } from "lucide-react";
import { toast } from "sonner";
import { Section } from "@/client/components/Page";
import {
  ProjectAccessPicker,
  type PickableProject,
} from "@/client/features/members/ProjectAccessPicker";
import {
  ASSIGNABLE_ROLES,
  canBeLimited,
  isAssignableRole,
  roleLabel,
  type AssignableRole,
} from "@/client/features/members/memberRoles";
import { Button } from "@/client/ui/button";
import { Field, Input } from "@/client/ui/input";
import { Select } from "@/client/ui/select";
import { SettingsFooter } from "@/client/ui/settings-row";

export function InviteForm({
  projects,
  pending,
  isAlreadyInvited,
  onInvite,
}: {
  projects: PickableProject[];
  pending: boolean;
  isAlreadyInvited: (email: string) => boolean;
  onInvite: (input: {
    email: string;
    role: AssignableRole;
    projectIds: string[] | null;
  }) => Promise<void>;
}) {
  const intl = useIntl();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<AssignableRole>("editor");
  const [projectIds, setProjectIds] = useState<string[] | null>(null);

  return (
    <Section title={intl.formatMessage({ id: "members.invite.title" })}>
      <form
        className="min-w-0"
        onSubmit={(event) => {
          event.preventDefault();
          const trimmed = email.trim();
          if (!trimmed) return;
          // A re-invite would keep the pending invitation's role, so changing its
          // role or projects means cancelling it first.
          if (isAlreadyInvited(trimmed)) {
            toast.error(
              intl.formatMessage({ id: "members.invite.alreadyPending" }),
            );
            return;
          }
          const scope = canBeLimited(role) ? projectIds : null;
          if (scope !== null && scope.length === 0) {
            toast.error(intl.formatMessage({ id: "members.access.pickOne" }));
            return;
          }
          // Clear only after a successful send, so a failed invite keeps the typed
          // address for a retry.
          onInvite({ email: trimmed, role, projectIds: scope }).then(
            () => {
              setEmail("");
              setProjectIds(null);
            },
            () => {},
          );
        }}
      >
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_11rem]">
          <Field
            id="invite-email"
            label={intl.formatMessage({ id: "members.invite.emailLabel" })}
          >
            <Input
              id="invite-email"
              type="email"
              size="lg"
              required
              value={email}
              onChange={(event) => setEmail(event.currentTarget.value)}
            />
          </Field>
          <Field
            id="invite-role"
            label={intl.formatMessage({ id: "members.invite.roleLabel" })}
          >
            <Select
              id="invite-role"
              size="lg"
              value={role}
              onChange={(event) => {
                const value = event.currentTarget.value;
                if (isAssignableRole(value)) setRole(value);
              }}
              options={ASSIGNABLE_ROLES.map((option) => ({
                value: option,
                label: roleLabel(intl, option),
              }))}
            />
          </Field>
        </div>
        {canBeLimited(role) ? (
          <div className="mt-4">
            <ProjectAccessPicker
              projects={projects}
              value={projectIds}
              onChange={setProjectIds}
              disabled={pending}
            />
          </div>
        ) : null}
        <SettingsFooter
          hint={
            canBeLimited(role)
              ? null
              : intl.formatMessage({ id: "members.access.adminNote" })
          }
        >
          <Button type="submit" icon={<UserPlus />} loading={pending}>
            {intl.formatMessage({ id: "members.invite.submit" })}
          </Button>
        </SettingsFooter>
      </form>
    </Section>
  );
}
