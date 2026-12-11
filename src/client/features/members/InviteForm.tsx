import { useState } from "react";
import { useIntl } from "react-intl";
import { Loader2, UserPlus } from "lucide-react";
import { toast } from "sonner";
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
    <form
      className="min-w-0 space-y-3"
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
      <h2 className="text-sm font-medium text-base-content/50">
        {intl.formatMessage({ id: "members.invite.title" })}
      </h2>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          type="email"
          required
          value={email}
          onChange={(event) => setEmail(event.currentTarget.value)}
          placeholder={intl.formatMessage({ id: "members.invite.emailLabel" })}
          className="input input-bordered flex-1"
          aria-label={intl.formatMessage({ id: "members.invite.emailLabel" })}
        />
        <select
          value={role}
          onChange={(event) => {
            const value = event.currentTarget.value;
            if (isAssignableRole(value)) setRole(value);
          }}
          className="select select-bordered"
          aria-label={intl.formatMessage({ id: "members.invite.roleLabel" })}
        >
          {ASSIGNABLE_ROLES.map((option) => (
            <option key={option} value={option}>
              {roleLabel(intl, option)}
            </option>
          ))}
        </select>
        <button type="submit" className="btn btn-primary" disabled={pending}>
          {pending ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <UserPlus className="size-4" />
          )}
          {intl.formatMessage({ id: "members.invite.submit" })}
        </button>
      </div>
      {canBeLimited(role) ? (
        <ProjectAccessPicker
          projects={projects}
          value={projectIds}
          onChange={setProjectIds}
          disabled={pending}
        />
      ) : (
        <p className="text-xs text-base-content/50">
          {intl.formatMessage({ id: "members.access.adminNote" })}
        </p>
      )}
    </form>
  );
}
