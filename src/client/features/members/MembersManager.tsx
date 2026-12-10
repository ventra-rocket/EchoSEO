import { useIntl } from "react-intl";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Mail } from "lucide-react";
import { toast } from "sonner";
import { authClient, useSession } from "@/lib/auth-client";
import { getLocalizedErrorMessage } from "@/client/lib/error-messages";
import { OrganizationNameForm } from "@/client/features/organizations/OrganizationNameForm";
import {
  projectAccessSummary,
  type PickableProject,
} from "@/client/features/members/ProjectAccessPicker";
import { InviteForm } from "@/client/features/members/InviteForm";
import {
  MemberItem,
  type MemberRow,
} from "@/client/features/members/MemberItem";
import {
  canBeLimited,
  roleLabel,
  type AssignableRole,
} from "@/client/features/members/memberRoles";
import {
  getTeamProjectAccess,
  listWorkspaceInvitations,
  setMemberProjectAccess,
  stageInvitationProjectAccess,
  transferOwnership,
} from "@/serverFunctions/members";

interface InvitationRow {
  id: string;
  email: string;
  role: string;
  /** Past its expiry: still listed as pending by Better Auth, but no longer
   * acceptable, so it is shown as expired (and can be cancelled to clear it). */
  expired: boolean;
}

interface TeamProjectAccess {
  projects: PickableProject[];
  /** Picked projects by user id; absent means every project. */
  byUserId: Map<string, string[]>;
  /** Picked projects by lower-cased invitation email. */
  byEmail: Map<string, string[]>;
}

/**
 * Owner/admin surface for managing who can see a workspace: rename it, invite by
 * email with a role and project access, change a member's role or project access,
 * hand over ownership, remove a member, and cancel a pending invite. The server
 * (Better Auth's access-control roles, the last-owner guard, and the team-access
 * server functions) is the authority; the controls here only shape what an
 * operator can attempt.
 */
export function MembersManager() {
  const intl = useIntl();
  const { data: session } = useSession();
  const selfUserId = session?.user?.id ?? null;

  const membersQuery = useQuery({
    queryKey: ["org-members"],
    queryFn: async (): Promise<MemberRow[]> => {
      const result = await authClient.organization.listMembers();
      if (result.error) throw new Error(result.error.message ?? "load failed");
      return (result.data?.members ?? []).map((m) => ({
        id: m.id,
        userId: m.userId,
        role: m.role,
        email: m.user?.email ?? "",
        name: m.user?.name ?? null,
      }));
    },
  });

  if (membersQuery.isError) {
    return <ErrorNote id="members.list.error" />;
  }
  if (!membersQuery.data) return <Spinner />;

  const selfRole = membersQuery.data.find((m) => m.userId === selfUserId)?.role;
  // Defense-in-depth beside the gated menu link: only owner/admin manage members.
  // Better Auth and the team-access server functions authorize server-side.
  if (selfRole !== "owner" && selfRole !== "admin") {
    return (
      <p className="text-sm text-base-content/50">
        {intl.formatMessage({ id: "members.noAccess" })}
      </p>
    );
  }

  return (
    <MembersPanel
      members={membersQuery.data}
      selfUserId={selfUserId}
      selfIsOwner={selfRole === "owner"}
    />
  );
}

function MembersPanel({
  members,
  selfUserId,
  selfIsOwner,
}: {
  members: MemberRow[];
  selfUserId: string | null;
  selfIsOwner: boolean;
}) {
  const intl = useIntl();
  const queryClient = useQueryClient();

  const invitesQuery = useQuery({
    queryKey: ["org-invitations"],
    queryFn: async (): Promise<InvitationRow[]> =>
      (await listWorkspaceInvitations()).map((invite) => ({
        id: invite.id,
        email: invite.email,
        role: invite.role,
        expired: invite.expiresAt < Date.now(),
      })),
  });

  const accessQuery = useQuery({
    queryKey: ["team-project-access"],
    queryFn: async (): Promise<TeamProjectAccess> => {
      const result = await getTeamProjectAccess();
      return {
        projects: result.projects,
        byUserId: new Map(
          result.members.map((row) => [row.userId, row.projectIds]),
        ),
        byEmail: new Map(
          result.invitations.map((row) => [row.email, row.projectIds]),
        ),
      };
    },
  });

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["org-members"] });
    void queryClient.invalidateQueries({ queryKey: ["org-invitations"] });
    void queryClient.invalidateQueries({ queryKey: ["team-project-access"] });
  };

  const reportError = (fallbackId: string) => (error: unknown) =>
    toast.error(
      getLocalizedErrorMessage(
        intl,
        error,
        intl.formatMessage({ id: fallbackId }),
      ),
    );

  const invite = useMutation({
    mutationFn: async (input: {
      email: string;
      role: AssignableRole;
      projectIds: string[] | null;
    }) => {
      // Stage the project scope first: an invitation must never be
      // acceptable before the server knows which projects it opens.
      await stageInvitationProjectAccess({ data: input });
      const result = await authClient.organization.inviteMember({
        email: input.email,
        role: input.role,
      });
      if (result.error)
        throw new Error(result.error.message ?? "invite failed");
    },
    onSuccess: () => {
      toast.success(intl.formatMessage({ id: "members.invite.sent" }));
      invalidate();
    },
    onError: reportError("members.invite.error"),
  });

  const changeRole = useMutation({
    mutationFn: async (input: { memberId: string; role: AssignableRole }) => {
      const result = await authClient.organization.updateMemberRole(input);
      if (result.error)
        throw new Error(result.error.message ?? "update failed");
    },
    onSuccess: invalidate,
    onError: reportError("members.role.error"),
  });

  const changeAccess = useMutation({
    mutationFn: (input: { memberId: string; projectIds: string[] | null }) =>
      setMemberProjectAccess({ data: input }),
    onSuccess: () => {
      toast.success(intl.formatMessage({ id: "members.access.saved" }));
      invalidate();
    },
    onError: reportError("members.access.error"),
  });

  const transfer = useMutation({
    mutationFn: (memberId: string) => transferOwnership({ data: { memberId } }),
    onSuccess: () => {
      toast.success(intl.formatMessage({ id: "members.transfer.done" }));
      invalidate();
    },
    onError: reportError("members.transfer.error"),
  });

  const removeMember = useMutation({
    mutationFn: async (memberIdOrEmail: string) => {
      const result = await authClient.organization.removeMember({
        memberIdOrEmail,
      });
      if (result.error)
        throw new Error(result.error.message ?? "remove failed");
    },
    onSuccess: () => {
      toast.success(intl.formatMessage({ id: "members.remove.done" }));
      invalidate();
    },
    onError: reportError("members.remove.error"),
  });

  const cancelInvite = useMutation({
    mutationFn: async (invitationId: string) => {
      const result = await authClient.organization.cancelInvitation({
        invitationId,
      });
      if (result.error)
        throw new Error(result.error.message ?? "cancel failed");
    },
    onSuccess: invalidate,
    onError: reportError("members.invite.cancelError"),
  });

  const access = accessQuery.data;
  const busy =
    changeRole.isPending ||
    changeAccess.isPending ||
    transfer.isPending ||
    removeMember.isPending;

  return (
    <div className="space-y-10">
      <OrganizationNameForm />

      <InviteForm
        projects={access?.projects ?? []}
        pending={invite.isPending}
        isAlreadyInvited={(email) =>
          (invitesQuery.data ?? []).some(
            (row) => !row.expired && row.email === email.toLowerCase(),
          )
        }
        onInvite={(input) => invite.mutateAsync(input)}
      />

      <section className="space-y-3">
        <h2 className="text-sm font-medium text-base-content/50">
          {intl.formatMessage({ id: "members.list.title" })}
        </h2>
        <ul className="divide-y divide-base-300 rounded-lg border border-base-300">
          {members.map((member) => (
            <MemberItem
              key={member.id}
              member={member}
              isSelf={member.userId === selfUserId}
              selfIsOwner={selfIsOwner}
              projects={access?.projects ?? null}
              projectIds={access?.byUserId.get(member.userId) ?? null}
              busy={busy}
              onRoleChange={(role) =>
                changeRole.mutate({ memberId: member.id, role })
              }
              onAccessChange={(projectIds) =>
                changeAccess.mutateAsync({ memberId: member.id, projectIds })
              }
              onTransfer={() => transfer.mutate(member.id)}
              onRemove={() => removeMember.mutate(member.id)}
            />
          ))}
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-medium text-base-content/50">
          {intl.formatMessage({ id: "members.invites.title" })}
        </h2>
        {invitesQuery.isLoading ? (
          <Spinner />
        ) : invitesQuery.isError ? (
          <ErrorNote id="members.invites.error" />
        ) : (invitesQuery.data ?? []).length === 0 ? (
          <p className="text-sm text-base-content/50">
            {intl.formatMessage({ id: "members.invites.empty" })}
          </p>
        ) : (
          <ul className="divide-y divide-base-300 rounded-lg border border-base-300">
            {(invitesQuery.data ?? []).map((invitation) => (
              <li
                key={invitation.id}
                className="flex items-center gap-3 px-4 py-3 text-sm"
              >
                <Mail className="size-4 shrink-0 text-base-content/40" />
                <span className="min-w-0 flex-1 truncate">
                  {invitation.email}
                </span>
                <span
                  className={
                    invitation.expired ? "text-warning" : "text-base-content/50"
                  }
                >
                  {invitation.expired
                    ? intl.formatMessage({ id: "members.invites.expired" })
                    : roleLabel(intl, invitation.role)}
                </span>
                {!invitation.expired &&
                access &&
                canBeLimited(invitation.role) ? (
                  <span className="text-xs text-base-content/50">
                    {projectAccessSummary(
                      intl,
                      access.byEmail.get(invitation.email.toLowerCase()) ??
                        null,
                    )}
                  </span>
                ) : null}
                <button
                  type="button"
                  className="btn btn-ghost btn-xs"
                  disabled={cancelInvite.isPending}
                  onClick={() => cancelInvite.mutate(invitation.id)}
                >
                  {intl.formatMessage({ id: "members.invites.cancel" })}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function Spinner() {
  return (
    <div className="flex justify-center py-6">
      <span className="loading loading-spinner loading-md" />
    </div>
  );
}

function ErrorNote({ id }: { id: string }) {
  const intl = useIntl();
  return (
    <div className="alert alert-error alert-sm">
      <span>{intl.formatMessage({ id })}</span>
    </div>
  );
}
