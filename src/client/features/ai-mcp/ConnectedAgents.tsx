import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Plug } from "lucide-react";
import { FormattedMessage, useIntl } from "react-intl";
import { toast } from "sonner";
import { z } from "zod";
import { Section } from "@/client/components/Page";
import { QueryErrorAlert } from "@/client/components/QueryErrorAlert";
import { Button } from "@/client/ui/button";
import { Empty } from "@/client/ui/empty";
import { SkeletonList } from "@/client/ui/skeleton";

// The OAuth grants this account has given MCP clients (served by
// oauth-provider.ts, hosted mode only). Each connect creates one grant, bound
// to the workspace that was active at consent; disconnecting deletes it and
// every token issued under it, so that agent has to sign in again.

const connectionsSchema = z.object({
  connections: z.array(
    z.object({
      id: z.string(),
      clientName: z.string().nullable(),
      createdAt: z.number(),
      expiresAt: z.number().nullable(),
    }),
  ),
});

const CONNECTIONS_QUERY_KEY = ["mcpConnections"] as const;

async function fetchConnections() {
  const response = await fetch("/api/oauth/connections");
  if (!response.ok) {
    throw new Error(`Listing connected agents failed with ${response.status}`);
  }
  return connectionsSchema.parse(await response.json()).connections;
}

async function disconnect(grantId: string) {
  const response = await fetch("/api/oauth/connections/revoke", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ grantId }),
  });
  if (!response.ok) {
    throw new Error(`Disconnecting an agent failed with ${response.status}`);
  }
}

export function ConnectedAgents() {
  const intl = useIntl();
  const queryClient = useQueryClient();
  const connections = useQuery({
    queryKey: CONNECTIONS_QUERY_KEY,
    queryFn: fetchConnections,
  });
  // Disconnecting is a two-step click on the row itself: the first arms it,
  // the second confirms. It is reversible (connect again), so no dialog.
  const [armedId, setArmedId] = useState<string | null>(null);
  const revoke = useMutation({
    mutationFn: disconnect,
    onSuccess: async () => {
      setArmedId(null);
      toast.success(
        intl.formatMessage({ id: "aiWorkspace.connectedAgents.disconnected" }),
      );
      await queryClient.invalidateQueries({ queryKey: CONNECTIONS_QUERY_KEY });
    },
    onError: () => {
      toast.error(
        intl.formatMessage({
          id: "aiWorkspace.connectedAgents.disconnectFailed",
        }),
      );
    },
  });

  return (
    <Section
      flush
      title={<FormattedMessage id="aiWorkspace.connectedAgents.heading" />}
      description={
        <FormattedMessage id="aiWorkspace.connectedAgents.subtitle" />
      }
    >
      {connections.isPending ? (
        <SkeletonList
          rows={2}
          className="p-5"
          label={intl.formatMessage({
            id: "aiWorkspace.connectedAgents.loading",
          })}
        />
      ) : connections.isError ? (
        <div className="p-5">
          <QueryErrorAlert
            message={intl.formatMessage({
              id: "aiWorkspace.connectedAgents.loadFailed",
            })}
            onRetry={() => void connections.refetch()}
            isRetrying={connections.isFetching}
          />
        </div>
      ) : connections.data.length === 0 ? (
        <Empty
          size="sm"
          icon={<Plug />}
          title={<FormattedMessage id="aiWorkspace.connectedAgents.empty" />}
        />
      ) : (
        <ul className="divide-y divide-border">
          {connections.data.map((connection) => {
            const isArmed = armedId === connection.id;
            const isRevoking =
              revoke.isPending && revoke.variables === connection.id;
            return (
              <li
                key={connection.id}
                className="flex items-center justify-between gap-3 px-5 py-3"
              >
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium">
                    {connection.clientName ??
                      intl.formatMessage({
                        id: "aiWorkspace.connectedAgents.unnamedClient",
                      })}
                  </div>
                  <div className="text-[13px] text-muted-foreground">
                    <FormattedMessage
                      id="aiWorkspace.connectedAgents.connectedOn"
                      values={{
                        date: intl.formatDate(connection.createdAt, {
                          dateStyle: "medium",
                        }),
                      }}
                    />
                    {connection.expiresAt ? (
                      <>
                        {" · "}
                        <FormattedMessage
                          id="aiWorkspace.connectedAgents.expiresOn"
                          values={{
                            date: intl.formatDate(connection.expiresAt, {
                              dateStyle: "medium",
                            }),
                          }}
                        />
                      </>
                    ) : null}
                  </div>
                </div>
                <div className="flex shrink-0 gap-1.5">
                  {isArmed ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={isRevoking}
                      onClick={() => setArmedId(null)}
                    >
                      <FormattedMessage id="aiWorkspace.connectedAgents.keep" />
                    </Button>
                  ) : null}
                  <Button
                    variant={isArmed ? "destructive" : "secondary"}
                    size="sm"
                    loading={isRevoking}
                    onClick={() =>
                      isArmed
                        ? revoke.mutate(connection.id)
                        : setArmedId(connection.id)
                    }
                  >
                    <FormattedMessage
                      id={
                        isArmed
                          ? "aiWorkspace.connectedAgents.confirmDisconnect"
                          : "aiWorkspace.connectedAgents.disconnect"
                      }
                    />
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Section>
  );
}
