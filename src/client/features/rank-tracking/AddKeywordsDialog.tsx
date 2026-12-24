import { useId, useState } from "react";
import { toast } from "sonner";
import { useMutation } from "@tanstack/react-query";
import { FormattedMessage, useIntl } from "react-intl";
import { addTrackingKeywords } from "@/serverFunctions/rank-tracking";
import { getLocalizedErrorMessage } from "@/client/lib/error-messages";
import { Alert } from "@/client/ui/alert";
import { Button } from "@/client/ui/button";
import { Dialog } from "@/client/ui/dialog";
import { Field, Textarea } from "@/client/ui/input";

export function AddKeywordsDialog({
  open,
  onOpenChange,
  configId,
  projectId,
  onSuccess,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  configId: string;
  projectId: string;
  onSuccess: (result: {
    added: number;
    checkTriggered: boolean;
    checkScheduledSoon: boolean;
  }) => void;
}) {
  const intl = useIntl();
  const id = useId();
  const [keywordInput, setKeywordInput] = useState("");
  const [matchCase, setMatchCase] = useState(false);
  const mutation = useMutation({
    mutationFn: (kws: string[]) =>
      addTrackingKeywords({
        data: { projectId, configId, keywords: kws, matchCase },
      }),
    // `variables` is the keyword list this call was made with, so comparing
    // its length against `result.added` tells us how many the server dropped
    // (already-tracked duplicates or over the MAX_KEYWORDS_PER_CONFIG limit)
    // without needing the server to report which reason applied.
    onSuccess: (result, keywords) => {
      setKeywordInput("");
      if (result.added < keywords.length) {
        toast.info(
          intl.formatMessage(
            { id: "rank.config.addKeywords.skippedToast" },
            { skipped: keywords.length - result.added },
          ),
        );
      }
      onSuccess(result);
    },
  });
  const keywords = keywordInput
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  return (
    <Dialog
      sheet
      open={open}
      onOpenChange={onOpenChange}
      title={intl.formatMessage({ id: "rank.config.detail.addKeywords" })}
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            <FormattedMessage id="rank.config.action.cancel" />
          </Button>
          <Button
            type="submit"
            form={`${id}-form`}
            loading={mutation.isPending}
            disabled={keywords.length === 0}
          >
            <FormattedMessage
              id="rank.config.addKeywords.add"
              values={{ count: keywords.length }}
            />
          </Button>
        </>
      }
    >
      <form
        id={`${id}-form`}
        className="space-y-4 pb-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (keywords.length > 0 && !mutation.isPending)
            mutation.mutate(keywords);
        }}
      >
        <Field
          id={`${id}-keywords`}
          label={intl.formatMessage({
            id: "rank.config.domainList.row.keywordsLabel",
          })}
        >
          <Textarea
            id={`${id}-keywords`}
            data-autofocus
            className="min-h-40"
            placeholder={intl.formatMessage({
              id: "rank.config.addKeywords.placeholder",
            })}
            value={keywordInput}
            onChange={(e) => setKeywordInput(e.target.value)}
          />
        </Field>
        <label className="flex cursor-pointer items-start gap-2.5">
          <input
            type="checkbox"
            className="checkbox checkbox-sm mt-0.5"
            aria-describedby={`${id}-match-hint`}
            checked={matchCase}
            onChange={(e) => setMatchCase(e.target.checked)}
          />
          <span>
            <span className="font-medium">
              <FormattedMessage id="rank.config.addKeywords.matchCase" />
            </span>
            <span
              id={`${id}-match-hint`}
              className="mt-0.5 block text-xs text-pretty text-muted-foreground"
            >
              <FormattedMessage id="rank.config.addKeywords.matchCaseHint" />
            </span>
          </span>
        </label>
        {mutation.isError && (
          <Alert tone="danger">
            {getLocalizedErrorMessage(
              intl,
              mutation.error,
              intl.formatMessage({
                id: "rank.config.addKeywords.errorDefault",
              }),
            )}
          </Alert>
        )}
      </form>
    </Dialog>
  );
}
