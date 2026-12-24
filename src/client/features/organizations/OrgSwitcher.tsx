import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useIntl } from "react-intl";
import { toast } from "sonner";
import { authClient, useSession } from "@/lib/auth-client";
import { getActiveOrganizationId } from "@/lib/auth-session";
import type { MenuSection } from "@/client/ui/menu";
import { Spinner } from "@/client/ui/spinner";

interface OrgOption {
  id: string;
  name: string;
}

/**
 * Hosted-only workspace switcher, as a section of the account menu. `select`
 * takes any picked row and ignores the ones that are not a workspace.
 *
 * Better Auth pins each new session's active organization to the user's own
 * (earliest) org, and `acceptInvitation` only sets the invited org active on the
 * current session — so after the next sign-in an invited member would lose the
 * shared workspace. Listing the organizations the user belongs to and calling
 * `setActive` makes each one reachable again every session.
 *
 * The section is null unless the user has more than one organization (a solo
 * user has nothing to switch to). `list()` returns only orgs the user is a member of, and
 * `setActive` re-checks membership server-side, so this cannot reach a workspace
 * the user was removed from.
 */
export function useOrgMenuSection(enabled: boolean): {
  section: MenuSection | null;
  select: (itemId: string) => void;
} {
  const intl = useIntl();
  const queryClient = useQueryClient();
  const { data: session } = useSession();
  const activeOrganizationId = getActiveOrganizationId(session);

  const orgsQuery = useQuery({
    queryKey: ["org-list"],
    enabled,
    queryFn: async (): Promise<OrgOption[]> => {
      const result = await authClient.organization.list();
      if (result.error) throw new Error(result.error.message ?? "load failed");
      return (result.data ?? []).map((org) => ({ id: org.id, name: org.name }));
    },
  });

  const switchOrg = useMutation({
    mutationFn: async (organizationId: string) => {
      const result = await authClient.organization.setActive({
        organizationId,
      });
      if (result.error)
        throw new Error(result.error.message ?? "switch failed");
    },
    // The active org is a stored session field the server reads to scope every
    // org-owned view, so a hard reload re-resolves all of it — and drops any
    // project id still in the URL that belonged to the previous org.
    onSuccess: () => window.location.assign("/"),
    // A failed setActive has an unknown outcome — the server may have committed
    // the new active org before the response was lost. Re-sync every cached read
    // against the authoritative session so the UI can't keep showing (or writing
    // to) the previous org while the server has resolved a different one.
    onError: () => {
      void queryClient.invalidateQueries();
      toast.error(intl.formatMessage({ id: "account.workspaceSwitchError" }));
    },
  });

  const orgs = orgsQuery.data ?? [];
  const switching = switchOrg.isPending || switchOrg.isSuccess;

  return {
    section:
      orgs.length <= 1
        ? null
        : {
            id: "workspaces",
            label: intl.formatMessage({ id: "account.workspaces" }),
            items: orgs.map((org) => {
              const isActive = org.id === activeOrganizationId;
              return {
                id: `org:${org.id}`,
                kind: "radio",
                checked: isActive,
                label: org.name,
                disabled: switching,
                // Stays open while the switch runs, so its progress shows.
                keepOpen: !isActive,
                trailing:
                  switchOrg.isPending && switchOrg.variables === org.id ? (
                    <Spinner />
                  ) : undefined,
              };
            }),
          },
    select: (itemId) => {
      const org = orgs.find((entry) => `org:${entry.id}` === itemId);
      if (org && org.id !== activeOrganizationId) switchOrg.mutate(org.id);
    },
  };
}
