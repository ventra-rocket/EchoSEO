import { useId, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2, Upload } from "lucide-react";
import { FormattedMessage, useIntl } from "react-intl";
import { toast } from "sonner";
import { LocationSelect } from "@/client/components/LocationSelect";
import { Modal } from "@/client/components/Modal";
import { getLocalizedErrorMessage } from "@/client/lib/error-messages";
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
export function ImportKeywordsButton({ projectId }: { projectId: string }) {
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
      <button
        type="button"
        className="btn btn-ghost btn-sm gap-1.5"
        onClick={() => setOpen(true)}
      >
        <Upload className="size-4" />
        <FormattedMessage id="saved.importModal.trigger" />
      </button>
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
  const titleId = useId();
  const listId = useId();
  const tagId = useId();

  const keywords = parseKeywordList(text);
  const tooMany = keywords.length > MAX_IMPORT_KEYWORDS;
  const canImport = !isPending && keywords.length > 0 && !tooMany;

  return (
    <Modal
      maxWidth="max-w-lg"
      onClose={isPending ? undefined : onClose}
      labelledBy={titleId}
    >
      <div className="space-y-4">
        <div>
          <h3 id={titleId} className="text-lg font-semibold">
            <FormattedMessage id="saved.importModal.title" />
          </h3>
          <p className="text-sm text-base-content/65">
            <FormattedMessage id="saved.importModal.subtitle" />
          </p>
        </div>

        <div className="space-y-1.5">
          <label htmlFor={listId} className="text-sm font-medium">
            <FormattedMessage id="saved.importModal.keywordsLabel" />
          </label>
          <textarea
            id={listId}
            rows={8}
            className="textarea textarea-bordered w-full text-sm"
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder={intl.formatMessage({
              id: "saved.importModal.keywordsPlaceholder",
            })}
          />
          <p
            className={`text-xs ${tooMany ? "text-error" : "text-base-content/60"}`}
          >
            {tooMany ? (
              <FormattedMessage
                id="saved.importModal.tooMany"
                values={{ count: keywords.length, max: MAX_IMPORT_KEYWORDS }}
              />
            ) : (
              <FormattedMessage
                id="saved.importModal.count"
                values={{ count: keywords.length }}
              />
            )}
          </p>
        </div>

        <div className="space-y-1.5">
          <span className="text-sm font-medium">
            <FormattedMessage id="saved.importModal.countryLabel" />
          </span>
          <LocationSelect value={locationCode} onChange={setLocationCode} />
        </div>

        <div className="space-y-1.5">
          <label htmlFor={tagId} className="text-sm font-medium">
            <FormattedMessage id="saved.importModal.tagLabel" />
          </label>
          <input
            id={tagId}
            className="input input-bordered input-sm w-full"
            value={tag}
            maxLength={64}
            onChange={(event) => setTag(event.target.value)}
            placeholder={intl.formatMessage({
              id: "saved.importModal.tagPlaceholder",
            })}
          />
        </div>

        <label className="flex items-start gap-2 text-sm">
          <input
            type="checkbox"
            className="checkbox checkbox-sm mt-0.5"
            checked={fetchStats}
            onChange={(event) => setFetchStats(event.target.checked)}
          />
          <span>
            <FormattedMessage id="saved.importModal.fetchStats" />
          </span>
        </label>

        <div className="flex justify-end gap-2">
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onClose}
            disabled={isPending}
          >
            <FormattedMessage id="saved.importModal.cancel" />
          </button>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={!canImport}
            onClick={() =>
              onImport({
                keywords,
                locationCode,
                tag: tag.trim() || null,
                fetchStats,
              })
            }
          >
            {isPending ? <Loader2 className="size-4 animate-spin" /> : null}
            {isPending ? (
              <FormattedMessage id="saved.importModal.importing" />
            ) : (
              <FormattedMessage id="saved.importModal.submit" />
            )}
          </button>
        </div>
      </div>
    </Modal>
  );
}
