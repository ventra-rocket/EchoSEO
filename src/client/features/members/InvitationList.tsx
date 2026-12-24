import { useIntl } from "react-intl";
import { Mail } from "lucide-react";
import { Section } from "@/client/components/Page";
import { canBeLimited, roleLabel } from "@/client/features/members/memberRoles";
import { projectAccessSummary } from "@/client/features/members/ProjectAccessPicker";
import { Alert } from "@/client/ui/alert";
import { Badge } from "@/client/ui/badge";
import { Button } from "@/client/ui/button";
import { SkeletonList } from "@/client/ui/skeleton";

export interface InvitationRow {
  id: string;
  email: string;
  role: string;
  /** Past its expiry: still listed as pending by Better Auth, but no longer
   * acceptable, so it is shown as expired (and can be cancelled to clear it). */
  expired: boolean;
}

export function InvitationList({
  invitations,
  isError,
  projectsByEmail,
  cancelling,
  onCancel,
}: {
  invitations: InvitationRow[] | undefined;
  isError: boolean;
  /** Picked projects by lower-cased email; null while they load. */
  projectsByEmail: Map<string, string[]> | null;
  cancelling: boolean;
  onCancel: (invitationId: string) => void;
}) {
  const intl = useIntl();
  const hasRows = !!invitations?.length;

  return (
    <Section
      flush={hasRows}
      title={intl.formatMessage({ id: "members.invites.title" })}
    >
      {isError ? (
        <Alert tone="danger">
          {intl.formatMessage({ id: "members.invites.error" })}
        </Alert>
      ) : !invitations ? (
        <SkeletonList rows={2} />
      ) : !hasRows ? (
        <p className="text-[13px] text-muted-foreground">
          {intl.formatMessage({ id: "members.invites.empty" })}
        </p>
      ) : (
        <ul className="divide-y divide-border">
          {invitations.map((invitation) => (
            <li
              key={invitation.id}
              className="flex items-center gap-3 px-5 py-3.5"
            >
              <span
                aria-hidden
                className="grid size-9 shrink-0 place-items-center rounded-full border border-dashed border-foreground/25 text-muted-foreground"
              >
                <Mail className="size-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium" data-ph-mask>
                  {invitation.email}
                </p>
                <p className="text-[13px] text-muted-foreground">
                  {roleLabel(intl, invitation.role)}
                  {!invitation.expired &&
                  projectsByEmail &&
                  canBeLimited(invitation.role)
                    ? ` · ${projectAccessSummary(
                        intl,
                        projectsByEmail.get(invitation.email.toLowerCase()) ??
                          null,
                      )}`
                    : null}
                </p>
              </div>
              {invitation.expired ? (
                <Badge tone="warning">
                  {intl.formatMessage({ id: "members.invites.expired" })}
                </Badge>
              ) : null}
              <Button
                variant="secondary"
                size="sm"
                disabled={cancelling}
                onClick={() => onCancel(invitation.id)}
              >
                {intl.formatMessage({ id: "members.invites.cancel" })}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}
