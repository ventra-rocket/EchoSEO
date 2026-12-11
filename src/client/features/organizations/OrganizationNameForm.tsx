import { useState } from "react";
import { useIntl } from "react-intl";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { authClient, useSession } from "@/lib/auth-client";
import { getActiveOrganizationId } from "@/lib/auth-session";

const MAX_NAME_LENGTH = 120;

/**
 * Rename the active workspace (owners and admins; Better Auth's
 * organization:update permission authorizes it server-side). Reads the name from
 * the same organization list the workspace switcher uses, so a rename shows up
 * there too.
 */
export function OrganizationNameForm() {
  const { data: session } = useSession();
  const activeOrganizationId = getActiveOrganizationId(session);

  const orgsQuery = useQuery({
    queryKey: ["org-list"],
    queryFn: async () => {
      const result = await authClient.organization.list();
      if (result.error) throw new Error(result.error.message ?? "load failed");
      return (result.data ?? []).map((org) => ({ id: org.id, name: org.name }));
    },
  });

  const active = (orgsQuery.data ?? []).find(
    (org) => org.id === activeOrganizationId,
  );
  if (!active) return null;
  // Keyed so switching workspace resets the draft to the new name.
  return <NameForm key={active.id} id={active.id} name={active.name} />;
}

function NameForm({ id, name }: { id: string; name: string }) {
  const intl = useIntl();
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState(name);
  const trimmed = draft.trim();

  const rename = useMutation({
    mutationFn: async (newName: string) => {
      const result = await authClient.organization.update({
        organizationId: id,
        data: { name: newName },
      });
      if (result.error)
        throw new Error(result.error.message ?? "rename failed");
    },
    onSuccess: () => {
      toast.success(intl.formatMessage({ id: "members.org.saved" }));
      void queryClient.invalidateQueries({ queryKey: ["org-list"] });
    },
    onError: (error) =>
      toast.error(
        error instanceof Error && error.message
          ? error.message
          : intl.formatMessage({ id: "members.org.error" }),
      ),
  });

  return (
    <form
      className="space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        if (trimmed && trimmed !== name) rename.mutate(trimmed);
      }}
    >
      <h2 className="text-sm font-medium text-base-content/50">
        {intl.formatMessage({ id: "members.org.title" })}
      </h2>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          type="text"
          required
          maxLength={MAX_NAME_LENGTH}
          value={draft}
          onChange={(event) => setDraft(event.currentTarget.value)}
          className="input input-bordered flex-1"
          aria-label={intl.formatMessage({ id: "members.org.nameLabel" })}
        />
        <button
          type="submit"
          className="btn btn-outline"
          disabled={rename.isPending || !trimmed || trimmed === name}
        >
          {rename.isPending ? (
            <Loader2 className="size-4 animate-spin" />
          ) : null}
          {intl.formatMessage({ id: "members.org.save" })}
        </button>
      </div>
    </form>
  );
}
