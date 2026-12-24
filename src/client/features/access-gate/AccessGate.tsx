import type { ReactNode } from "react";
import { Wrench } from "lucide-react";
import { Section } from "@/client/components/Page";
import { Alert } from "@/client/ui/alert";
import { Button, buttonClass } from "@/client/ui/button";
import { Empty } from "@/client/ui/empty";
import { Skeleton } from "@/client/ui/skeleton";

export function AccessGateLoadingState() {
  return (
    <Section>
      <div className="space-y-4">
        <Skeleton className="h-5 w-48" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-4/5" />
        <Skeleton className="h-9 w-40" />
      </div>
    </Section>
  );
}

export function AccessGate({
  title,
  bodyText,
  helperText,
  buttonLabel,
  refetchingLabel = "Confirming...",
  externalUrl,
  externalLabel,
  errorMessage,
  isRefetching,
  onRetry,
}: {
  title: string;
  bodyText: ReactNode;
  helperText?: ReactNode;
  buttonLabel: string;
  refetchingLabel?: string;
  externalUrl: string;
  externalLabel: string;
  errorMessage: string | null;
  isRefetching: boolean;
  onRetry: () => void;
}) {
  return (
    <Empty
      bordered
      size="lg"
      className="max-sm:p-8"
      icon={<Wrench />}
      title={title}
      description={bodyText}
      actions={
        <>
          <Button
            size="lg"
            onClick={onRetry}
            disabled={isRefetching}
            loading={isRefetching}
          >
            {isRefetching ? refetchingLabel : buttonLabel}
          </Button>
          <a
            className={buttonClass("secondary", "lg")}
            href={externalUrl}
            target="_blank"
            rel="noreferrer"
          >
            {externalLabel}
          </a>
        </>
      }
    >
      {helperText ? (
        <div className="max-w-sm text-[13px] text-muted-foreground">
          {helperText}
        </div>
      ) : null}
      {errorMessage ? (
        <Alert tone="warning" className="max-w-lg text-left">
          {errorMessage}
        </Alert>
      ) : null}
    </Empty>
  );
}
