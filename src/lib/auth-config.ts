import { env } from "cloudflare:workers";
import { genericOAuth, organization } from "better-auth/plugins";
import { baseAuthOptions } from "@/lib/auth-options";
import { roles } from "@/lib/auth-access-control";
import {
  assertInviteWithinThrottle,
  assertNotLastOwnerDemotion,
  assertNotLastOwnerRemoval,
  repairOrphanedOwnership,
} from "@/lib/auth-organization-hooks";
import {
  applyInvitationProjectScope,
  clearInvitationProjectScope,
  clearMemberProjectScope,
  roleOpensEveryProject,
} from "@/server/auth/team-access";
import { sendHostedInvitationEmail } from "@/server/email/loops";
import { GSC_OAUTH_PROVIDER_ID, GSC_OAUTH_SCOPES } from "@/shared/gsc";

export function createBaseAuthConfig() {
  const googleOAuthConfig = getGoogleOAuthConfig();

  return {
    ...baseAuthOptions,
    // These list a workspace's invitations, with the ids that accept them, to
    // any member (viewer included) or to anyone signed in with an invited
    // address — and where sign-up skips email verification
    // (BYPASS_EMAIL_VERIFICATION) someone could register as an invitee and
    // accept an admin seat. The members screen reads invitations through
    // listWorkspaceInvitations, which shows them only to owners and admins;
    // server-side auth.api calls don't go through these routes.
    disabledPaths: [
      "/organization/get-full-organization",
      "/organization/list-invitations",
      "/organization/list-user-invitations",
      // The Search Console grant is linked by our own OAuth flow
      // (features/gsc/gscOAuth.ts); the genericOAuth plugin below stays only so
      // auth.api.getAccessToken can refresh it. Its HTTP routes are closed:
      // through them Better Auth treats a linked Google account as a login
      // identity — whoever controls a Google account linked for Search Console
      // could sign in to the EchoSEO user who linked it — and its link flow
      // refuses a Google account another EchoSEO user already linked.
      "/sign-in/oauth2",
      "/oauth2/link",
      `/oauth2/callback/${GSC_OAUTH_PROVIDER_ID}`,
    ],
    advanced: {
      // Better Auth writes the OAuth state verification row with a 10-minute
      // expiry but sets the matching signed cookie with maxAge 300, and checks
      // the cookie first — so the intended 10-minute window is unreachable for
      // a Google sign-in that takes over 5 minutes, which fails with "State
      // mismatch". The row's expiry still enforces the real 10-minute window
      // and the state stays single-use.
      cookies: { state: { attributes: { maxAge: 600 } } },
    },
    account: {
      // Encrypt OAuth access/refresh tokens at rest in D1. Also covers the
      // google social-login tokens; the key derives from BETTER_AUTH_SECRET.
      encryptOAuthTokens: true,
      accountLinking: {
        // Preserve linking a Google sign-in account whose email differs from
        // the logged-in user's. Search Console grants use their own flow.
        allowDifferentEmails: true,
      },
    },
    plugins: [
      // Block user-initiated org creation: each org is its own Autumn customer
      // with its own onboarding-plan credit grant, so an authenticated user
      // hitting POST /api/auth/organization/create could mint unlimited fresh
      // grants. The app gives every user exactly one workspace, created
      // server-side at signup via `auth.api.createOrganization({ body: { userId }})`
      // — that's a "system action" (no session + userId in body) which better-auth
      // exempts from this flag, so the bootstrap keeps working.
      organization({
        allowUserToCreateOrganization: false,
        // editor/viewer are assignable seats; the audit matrix governs what they
        // can do in-product (see auth-access-control.ts).
        roles,
        // Defense-in-depth: Better Auth already blocks removing/demoting the last
        // owner at its endpoints; re-assert it here so an upstream regression
        // can't strand a workspace with no one able to manage it.
        organizationHooks: {
          // Rate-limit invite creation (hosted only). Blocks before the invite
          // row + email, so cancel+reinvite can't spam arbitrary addresses.
          beforeCreateInvitation: async ({
            invitation,
            organization: org,
          }: {
            invitation: { email: string };
            organization: { id: string };
          }) => {
            await assertInviteWithinThrottle({
              organizationId: org.id,
              email: invitation.email,
            });
          },
          beforeRemoveMember: async ({
            member,
            organization: org,
          }: {
            member: { role: string };
            organization: { id: string };
          }) => {
            await assertNotLastOwnerRemoval({
              role: member.role,
              organizationId: org.id,
            });
          },
          beforeUpdateMemberRole: async ({
            member,
            newRole,
            organization: org,
          }: {
            member: { role: string };
            newRole: string;
            organization: { id: string };
          }) => {
            await assertNotLastOwnerDemotion({
              role: member.role,
              newRole,
              organizationId: org.id,
            });
          },
          // A limited invitation's project scope is copied onto the user
          // before Better Auth creates their member row, so the acceptance
          // fails (rather than yielding an unscoped member) if this write does.
          beforeAcceptInvitation: async ({
            invitation,
            user,
          }: {
            invitation: {
              organizationId: string;
              email: string;
              role: string | null;
            };
            user: { id: string };
          }) => {
            await applyInvitationProjectScope({
              organizationId: invitation.organizationId,
              email: invitation.email,
              userId: user.id,
              role: invitation.role,
            });
          },
          // Housekeeping only: the staged scope was already applied above.
          afterAcceptInvitation: async ({
            invitation,
          }: {
            invitation: { organizationId: string; email: string };
          }) => {
            try {
              await clearInvitationProjectScope(
                invitation.organizationId,
                invitation.email,
              );
            } catch (error) {
              console.error("[team-access] staged scope cleanup failed", error);
            }
          },
          // The before-guards can't be atomic against Better Auth's write, so a
          // concurrent double removal/demotion could still strand an org with no
          // owner. These repair that rare slip after the fact. Best-effort: the
          // mutation already committed, so a repair failure must not fail the
          // response — the next mutation on this org re-runs the repair.
          // They also drop a project scope that no longer applies: a removed
          // member's scope (re-applied from any later invitation anyway), and
          // the scope of a teammate promoted to admin or owner, who open every
          // project. A failed scope clear errs toward less access, never more.
          afterRemoveMember: async ({
            member,
            organization: org,
          }: {
            member: { userId: string };
            organization: { id: string };
          }) => {
            try {
              await repairOrphanedOwnership(org.id);
            } catch (error) {
              console.error("[org-integrity] repair failed", error);
            }
            try {
              await clearMemberProjectScope(org.id, member.userId);
            } catch (error) {
              console.error("[team-access] scope cleanup failed", error);
            }
          },
          afterUpdateMemberRole: async ({
            member,
            organization: org,
          }: {
            member: { userId: string; role: string };
            organization: { id: string };
          }) => {
            try {
              await repairOrphanedOwnership(org.id);
            } catch (error) {
              console.error("[org-integrity] repair failed", error);
            }
            if (!roleOpensEveryProject(member.role)) return;
            try {
              await clearMemberProjectScope(org.id, member.userId);
            } catch (error) {
              console.error("[team-access] scope cleanup failed", error);
            }
          },
        },
        // Never throws — an invite must survive a missing template or Loops
        // outage. No-ops in non-hosted mode (no LOOPS_* / BETTER_AUTH_URL).
        sendInvitationEmail: async (data) => {
          const baseUrl = env.BETTER_AUTH_URL?.trim() ?? "";
          try {
            await sendHostedInvitationEmail({
              email: data.email,
              // Names are user-controlled and go into an email to an arbitrary
              // recipient — cap them to blunt the phishing/overflow surface.
              inviterName: (
                data.inviter.user.name?.trim() ||
                data.inviter.user.email ||
                "A teammate"
              ).slice(0, 120),
              organizationName: (
                data.organization.name || "your workspace"
              ).slice(0, 120),
              acceptUrl: `${baseUrl}/accept-invitation/${data.id}`,
            });
          } catch (error) {
            console.error("Failed to send workspace invitation email", error);
          }
        },
      }),
      ...(googleOAuthConfig
        ? [genericOAuth({ config: [googleOAuthConfig] })]
        : []),
    ],
  };
}

function getGoogleOAuthConfig() {
  const clientId = env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = env.GOOGLE_CLIENT_SECRET?.trim();

  if (!clientId || !clientSecret) return null;

  // Used only to refresh stored Search Console grants (see disabledPaths).
  return {
    providerId: GSC_OAUTH_PROVIDER_ID,
    clientId,
    clientSecret,
    discoveryUrl:
      "https://accounts.google.com/.well-known/openid-configuration",
    scopes: [...GSC_OAUTH_SCOPES],
    accessType: "offline" as const,
    pkce: true,
  };
}
