import { useId, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Upload } from "lucide-react";
import { FormattedMessage, useIntl } from "react-intl";
import { toast } from "sonner";
import { LocationSelect } from "@/client/components/LocationSelect";
import { getLocalizedErrorMessage } from "@/client/lib/error-messages";
import { Button } from "@/client/ui/button";
import { Dialog } from "@/client/ui/dialog";
import { Field, Input } from "@/client/ui/input";
import { Textarea } from "@/client/ui/textarea";
import {
  DEFAULT_LOCATION_CODE,
  getLanguageCode,
} from "@/shared/keyword-locations";
import {
  refreshSavedKeywordMetrics,
  saveKeywords,
} from "@/serverFunctions/keywords";
import { MAX_IMPORT_KEYWORDS, parseKeywordList } from "./keywordListImport";

/** saveKeywords takes at most this many keywords per call. */
const SAVE_CHUNK_SIZE = 500;

type ImportInput = {
  keywords: string[];
  locationCode: number;
  tag: string | null;
  fetchStats: boolean;
};

/** "Import keywords" button and dialog for the Saved Keywords page. */
export function ImportKeywordsButton({
  projectId,
  variant = "primary",
}: {
  projectId: string;
  variant?: "primary" | "secondary";
}) {
  const intl = useIntl();
  const [open, setOpen] = useState(false);
  const queryClient = useQueryClient();

  const importMutation = useMutation({
    mutationFn: async (input: ImportInput) => {
      const languageCode = getLanguageCode(input.locationCode);
      const savedKeywordIds: string[] = [];
      for (let i = 0; i < input.keywords.length; i += SAVE_CHUNK_SIZE) {
        const result = await saveKeywords({
          data: {
            projectId,
            keywords: input.keywords.slice(i, i + SAVE_CHUNK_SIZE),
            locationCode: input.locationCode,
            languageCode,
            tags: input.tag ? [input.tag] : undefined,
          },
        });
        savedKeywordIds.push(...result.savedKeywordIds);
      }
      if (input.fetchStats && savedKeywordIds.length > 0) {
        await refreshSavedKeywordMetrics({
          data: { projectId, savedKeywordIds },
        });
      }
      return savedKeywordIds.length;
    },
    onSuccess: (count) => {
      setOpen(false);
      toast.success(
        intl.formatMessage({ id: "saved.importModal.success" }, { count }),
      );
    },
    onError: (error) => {
      toast.error(
        getLocalizedErrorMessage(
          intl,
          error,
          intl.formatMessage({ id: "saved.importModal.errorDefault" }),
        ),
      );
    },
    // Saved chunks stay saved when a later step fails, so refresh either way.
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: ["savedKeywords", projectId] }),
  });

  return (
    <>
      <Button
        variant={variant}
        size="lg"
        icon={<Upload />}
        onClick={() => setOpen(true)}
      >
        <FormattedMessage id="saved.importModal.trigger" />
      </Button>
      {open ? (
        <ImportKeywordsDialog
          isPending={importMutation.isPending}
          onClose={() => setOpen(false)}
          onImport={(input) => importMutation.mutate(input)}
        />
      ) : null}
    </>
  );
}

function ImportKeywordsDialog({
  isPending,
  onClose,
  onImport,
}: {
  isPending: boolean;
  onClose: () => void;
  onImport: (input: ImportInput) => void;
}) {
  const intl = useIntl();
  const [text, setText] = useState("");
  const [tag, setTag] = useState("");
  const [locationCode, setLocationCode] = useState(DEFAULT_LOCATION_CODE);
  const [fetchStats, setFetchStats] = useState(true);
  const listId = useId();
  const tagId = useId();

  const keywords = parseKeywordList(text);
  const tooMany = keywords.length > MAX_IMPORT_KEYWORDS;
  const canImport = !isPending && keywords.length > 0 && !tooMany;

  return (
    <Dialog
      sheet
      open
      onOpenChange={() => {
        if (!isPending) onClose();
      }}
      title={<FormattedMessage id="saved.importModal.title" />}
      description={<FormattedMessage id="saved.importModal.subtitle" />}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={isPending}>
            <FormattedMessage id="common.action.cancel" />
          </Button>
          <Button
            loading={isPending}
            disabled={!canImport && !isPending}
            onClick={() =>
              onImport({
                keywords,
                locationCode,
                tag: tag.trim() || null,
                fetchStats,
              })
            }
          >
            <FormattedMessage
              id={
                isPending
                  ? "saved.importModal.importing"
                  : "saved.importModal.submit"
              }
            />
          </Button>
        </>
      }
    >
      <div className="space-y-4 pb-2">
        <Field
          id={listId}
          label={<FormattedMessage id="saved.importModal.keywordsLabel" />}
          error={
            tooMany ? (
              <FormattedMessage
                id="saved.importModal.tooMany"
                values={{ count: keywords.length, max: MAX_IMPORT_KEYWORDS }}
              />
            ) : undefined
          }
          hint={
            <FormattedMessage
              id="saved.importModal.count"
              values={{ count: keywords.length }}
            />
          }
        >
          <Textarea
            id={listId}
            data-autofocus
            minRows={6}
            className="max-h-72 min-h-36"
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder={intl.formatMessage({
              id: "saved.importModal.keywordsPlaceholder",
            })}
          />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex min-w-0 flex-col gap-1.5">
            <span className="text-[13px] font-medium">
              <FormattedMessage id="saved.importModal.countryLabel" />
            </span>
            <LocationSelect value={locationCode} onChange={setLocationCode} />
          </div>
          <Field
            id={tagId}
            optional
            label={<FormattedMessage id="saved.importModal.tagLabel" />}
          >
            <Input
              id={tagId}
              size="lg"
              value={tag}
              maxLength={64}
              onChange={(event) => setTag(event.target.value)}
              placeholder={intl.formatMessage({
                id: "saved.importModal.tagPlaceholder",
              })}
            />
          </Field>
        </div>

        <label className="flex cursor-pointer items-start gap-2.5 text-[13.5px]">
          <input
            type="checkbox"
            className="checkbox checkbox-sm mt-px"
            checked={fetchStats}
            onChange={(event) => setFetchStats(event.target.checked)}
          />
          <span>
            <FormattedMessage id="saved.importModal.fetchStats" />
          </span>
        </label>
      </div>
    </Dialog>
  );
}
