import { useState } from "react";
import { useIntl } from "react-intl";
import { Crown, Trash2 } from "lucide-react";
import {
  ProjectAccessPicker,
  projectAccessSummary,
  type PickableProject,
} from "@/client/features/members/ProjectAccessPicker";
import {
  ASSIGNABLE_ROLES,
  assignableSelectValue,
  canBeLimited,
  isAssignableRole,
  roleLabel,
  type AssignableRole,
} from "@/client/features/members/memberRoles";

export interface MemberRow {
  id: string;
  userId: string;
  role: string;
  email: string;
  name: string | null;
}

export function MemberItem({
  member,
  isSelf,
  selfIsOwner,
  projects,
  projectIds,
  busy,
  onRoleChange,
  onAccessChange,
  onTransfer,
  onRemove,
}: {
  member: MemberRow;
  isSelf: boolean;
  selfIsOwner: boolean;
  /** Null while the workspace's project list is loading. */
  projects: PickableProject[] | null;
  projectIds: string[] | null;
  busy: boolean;
  onRoleChange: (role: AssignableRole) => void;
  onAccessChange: (projectIds: string[] | null) => Promise<unknown>;
  onTransfer: () => void;
  onRemove: () => void;
}) {
  const intl = useIntl();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<string[] | null>(projectIds);
  const [confirmingTransfer, setConfirmingTransfer] = useState(false);
  // An owner's role is not editable here, and you cannot remove or demote
  // yourself — the last-owner guard is enforced server-side regardless.
  const isOwner = member.role === "owner";
  const locked = isSelf || isOwner;
  const limitable = !locked && canBeLimited(member.role) && projects !== null;

  return (
    <li className="min-w-0 space-y-3 px-4 py-3 text-sm">
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="truncate">{member.email}</p>
          {member.name ? (
            <p className="truncate text-xs text-base-content/50">
              {member.name}
            </p>
          ) : null}
        </div>

        {limitable ? (
          <button
            type="button"
            className="btn btn-ghost btn-xs"
            disabled={busy}
            aria-label={intl.formatMessage({ id: "members.access.edit" })}
            onClick={() => {
              setDraft(projectIds);
              setEditing((open) => !open);
            }}
          >
            {projectAccessSummary(intl, projectIds)}
          </button>
        ) : null}

        {locked ? (
          <span className="text-base-content/50">
            {roleLabel(intl, member.role)}
            {isSelf ? ` · ${intl.formatMessage({ id: "members.you" })}` : ""}
          </span>
        ) : (
          <select
            value={assignableSelectValue(member.role)}
            disabled={busy}
            onChange={(event) => {
              const value = event.currentTarget.value;
              if (isAssignableRole(value)) onRoleChange(value);
            }}
            className="select select-bordered select-sm"
            aria-label={intl.formatMessage({ id: "members.role.change" })}
          >
            {ASSIGNABLE_ROLES.map((option) => (
              <option key={option} value={option}>
                {roleLabel(intl, option)}
              </option>
            ))}
          </select>
        )}

        {selfIsOwner && !locked ? (
          <button
            type="button"
            className="btn btn-ghost btn-xs btn-square"
            disabled={busy}
            aria-label={intl.formatMessage({ id: "members.transfer.label" })}
            title={intl.formatMessage({ id: "members.transfer.label" })}
            onClick={() => setConfirmingTransfer(true)}
          >
            <Crown className="size-4" />
          </button>
        ) : null}

        <button
          type="button"
          className="btn btn-ghost btn-xs btn-square text-error"
          disabled={locked || busy}
          aria-label={intl.formatMessage({ id: "members.remove.label" })}
          onClick={onRemove}
        >
          <Trash2 className="size-4" />
        </button>
      </div>

      {confirmingTransfer ? (
        <div className="flex flex-wrap items-center gap-2 rounded bg-base-200 px-3 py-2 text-xs">
          <span className="min-w-0 flex-1">
            {intl.formatMessage(
              { id: "members.transfer.confirm" },
              { email: member.email },
            )}
          </span>
          <button
            type="button"
            className="btn btn-warning btn-xs"
            disabled={busy}
            onClick={() => {
              setConfirmingTransfer(false);
              onTransfer();
            }}
          >
            {intl.formatMessage({ id: "members.transfer.label" })}
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-xs"
            onClick={() => setConfirmingTransfer(false)}
          >
            {intl.formatMessage({ id: "members.access.cancel" })}
          </button>
        </div>
      ) : null}

      {editing && limitable ? (
        <div className="min-w-0 space-y-2 rounded border border-base-300 p-3">
          <ProjectAccessPicker
            projects={projects}
            value={draft}
            onChange={setDraft}
            disabled={busy}
          />
          <div className="flex gap-2">
            <button
              type="button"
              className="btn btn-primary btn-xs"
              disabled={busy || (draft !== null && draft.length === 0)}
              onClick={() =>
                onAccessChange(draft).then(
                  () => setEditing(false),
                  () => {},
                )
              }
            >
              {intl.formatMessage({ id: "members.access.save" })}
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-xs"
              onClick={() => setEditing(false)}
            >
              {intl.formatMessage({ id: "members.access.cancel" })}
            </button>
          </div>
        </div>
      ) : null}
    </li>
  );
}
