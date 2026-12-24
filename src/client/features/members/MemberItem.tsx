import { useState } from "react";
import { useIntl } from "react-intl";
import { Crown, Ellipsis, Trash2 } from "lucide-react";
import { MemberAvatar } from "@/client/features/members/MemberAvatar";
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
import { Badge } from "@/client/ui/badge";
import { Button } from "@/client/ui/button";
import { Dialog } from "@/client/ui/dialog";
import { Menu } from "@/client/ui/menu";
import { Select } from "@/client/ui/select";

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
  const [dialog, setDialog] = useState<"access" | "transfer" | "remove" | null>(
    null,
  );
  const [draft, setDraft] = useState<string[] | null>(projectIds);
  // An owner's role is not editable here, and you cannot remove or demote
  // yourself — the last-owner guard is enforced server-side regardless.
  const isOwner = member.role === "owner";
  const locked = isSelf || isOwner;
  const limitable = !locked && canBeLimited(member.role) && projects !== null;

  const label = member.name || member.email;

  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2.5 px-5 py-3.5">
      <MemberAvatar email={member.email} />
      <div className="min-w-0 flex-1 basis-40" data-ph-mask>
        <p className="flex items-center gap-2 text-sm font-medium">
          <span className="truncate">{label}</span>
          {isSelf ? (
            <Badge size="sm">{intl.formatMessage({ id: "members.you" })}</Badge>
          ) : null}
        </p>
        {member.name ? (
          <p className="truncate text-[13px] text-muted-foreground">
            {member.email}
          </p>
        ) : null}
      </div>

      <div className="flex items-center gap-2 max-sm:w-full max-sm:pl-12">
        {limitable ? (
          <Button
            variant="secondary"
            disabled={busy}
            aria-label={intl.formatMessage({ id: "members.access.edit" })}
            onClick={() => {
              setDraft(projectIds);
              setDialog("access");
            }}
          >
            {projectAccessSummary(intl, projectIds)}
          </Button>
        ) : null}
        {locked ? (
          <span className="text-[13px] text-muted-foreground">
            {roleLabel(intl, member.role)}
          </span>
        ) : (
          <>
            <Select
              className="w-36"
              value={assignableSelectValue(member.role)}
              disabled={busy}
              onChange={(event) => {
                const value = event.currentTarget.value;
                if (isAssignableRole(value)) onRoleChange(value);
              }}
              aria-label={intl.formatMessage({ id: "members.role.change" })}
              options={ASSIGNABLE_ROLES.map((option) => ({
                value: option,
                label: roleLabel(intl, option),
              }))}
            />
            <Menu
              align="end"
              aria-label={intl.formatMessage({ id: "members.actions" })}
              trigger={
                <Button
                  variant="ghost"
                  icon={<Ellipsis />}
                  disabled={busy}
                  aria-label={intl.formatMessage({ id: "members.actions" })}
                />
              }
              items={[
                ...(selfIsOwner
                  ? [
                      {
                        id: "transfer",
                        label: intl.formatMessage({
                          id: "members.transfer.label",
                        }),
                        icon: <Crown />,
                      },
                    ]
                  : []),
                {
                  id: "remove",
                  label: intl.formatMessage({ id: "members.remove.label" }),
                  icon: <Trash2 />,
                  danger: true,
                },
              ]}
              onSelect={(item) =>
                setDialog(item.id === "transfer" ? "transfer" : "remove")
              }
            />
          </>
        )}
      </div>

      {locked ? null : (
        <>
          <Dialog
            size="sm"
            open={dialog === "transfer"}
            onOpenChange={() => setDialog(null)}
            title={intl.formatMessage({ id: "members.transfer.label" })}
            description={intl.formatMessage(
              { id: "members.transfer.confirm" },
              { email: member.email },
            )}
            footer={
              <>
                <CancelButton onClick={() => setDialog(null)} />
                <Button
                  onClick={() => {
                    setDialog(null);
                    onTransfer();
                  }}
                >
                  {intl.formatMessage({ id: "members.transfer.label" })}
                </Button>
              </>
            }
          />
          <Dialog
            size="sm"
            open={dialog === "remove"}
            onOpenChange={() => setDialog(null)}
            title={intl.formatMessage({ id: "members.remove.label" })}
            description={intl.formatMessage(
              { id: "members.remove.confirm" },
              { email: member.email },
            )}
            footer={
              <>
                <CancelButton onClick={() => setDialog(null)} />
                <Button
                  variant="destructive"
                  onClick={() => {
                    setDialog(null);
                    onRemove();
                  }}
                >
                  {intl.formatMessage({ id: "members.remove.label" })}
                </Button>
              </>
            }
          />
          <Dialog
            sheet
            open={dialog === "access"}
            onOpenChange={() => setDialog(null)}
            title={intl.formatMessage({ id: "members.access.edit" })}
            description={label}
            footer={
              <>
                <CancelButton onClick={() => setDialog(null)} />
                <Button
                  loading={busy}
                  disabled={draft !== null && draft.length === 0}
                  onClick={() =>
                    // Closes on failure too: the error toast sits behind an
                    // open dialog.
                    onAccessChange(draft)
                      .catch(() => {})
                      .finally(() => setDialog(null))
                  }
                >
                  {intl.formatMessage({ id: "members.access.save" })}
                </Button>
              </>
            }
          >
            <ProjectAccessPicker
              projects={projects ?? []}
              value={draft}
              onChange={setDraft}
              disabled={busy}
            />
          </Dialog>
        </>
      )}
    </li>
  );
}

function CancelButton({ onClick }: { onClick: () => void }) {
  const intl = useIntl();
  return (
    <Button variant="ghost" onClick={onClick}>
      {intl.formatMessage({ id: "members.access.cancel" })}
    </Button>
  );
}
