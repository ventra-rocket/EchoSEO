import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  type ColumnDef,
  type RowSelectionState,
  type SortingState,
} from "@tanstack/react-table";
import { AlertCircle, ListPlus, SearchX } from "lucide-react";
import { sort } from "remeda";
import { toast } from "sonner";
import { FormattedMessage, useIntl } from "react-intl";
import { getDomainKeywordSuggestions } from "@/serverFunctions/domain";
import type { MessageId } from "@/client/i18n/messages";
import { addTrackingKeywords } from "@/serverFunctions/rank-tracking";
import { isLabsLocationCode } from "@/client/features/keywords/locations";
import { Alert } from "@/client/ui/alert";
import { Button } from "@/client/ui/button";
import { Dialog } from "@/client/ui/dialog";
import { Empty } from "@/client/ui/empty";
import { SkeletonList } from "@/client/ui/skeleton";
import { getLocalizedErrorMessage } from "@/client/lib/error-messages";
import {
  AppDataTable,
  makeSelectionColumn,
  useAppTable,
} from "@/client/components/table/AppDataTable";
import {
  buildKeywordSuggestionColumns,
  type SuggestedKeyword,
} from "./KeywordSuggestionColumns";
import {
  applyShiftRangeSelection,
  type SelectionAnchor,
} from "@/client/components/table/tableSelection";

const PRE_SELECT_COUNT = 20;

type Props = {
  configId: string;
  projectId: string;
  domain: string;
  locationCode: number;
  languageCode: string;
  onDone: (configId: string) => void;
  onClose: () => void;
};

export function KeywordSuggestionStep({
  configId,
  projectId,
  domain,
  locationCode,
  languageCode,
  onDone,
  onClose,
}: Props) {
  const intl = useIntl();
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({});
  const [hasInitialized, setHasInitialized] = useState(false);
  const [sorting, setSorting] = useState<SortingState>([
    { id: "traffic", desc: true },
  ]);
  const selectAnchorRef = useRef<SelectionAnchor | null>(null);

  const columns = useMemo<ColumnDef<SuggestedKeyword>[]>(
    () => [
      makeSelectionColumn<SuggestedKeyword>(selectAnchorRef),
      ...buildKeywordSuggestionColumns(intl),
    ],
    [intl],
  );

  // Ranked-keyword suggestions are Labs-backed; countries served from Google
  // Ads keyword data (e.g. Iceland) have no ranking data to suggest from.
  const labsSupported = isLabsLocationCode(locationCode);
  const suggestionsQuery = useQuery({
    queryKey: [
      "domainKeywordSuggestions",
      projectId,
      domain,
      locationCode,
      languageCode,
    ],
    queryFn: () =>
      getDomainKeywordSuggestions({
        data: { projectId, domain, locationCode, languageCode },
      }),
    enabled: labsSupported,
  });

  const data = suggestionsQuery.data ?? [];

  // Pre-select top 20 by traffic once data loads.
  useEffect(() => {
    const items = suggestionsQuery.data;
    if (items && items.length > 0 && !hasInitialized) {
      const indexed = sort(
        items.map((item, i) => ({ index: i, traffic: item.traffic ?? 0 })),
        (a, b) => b.traffic - a.traffic,
      );
      const initial: RowSelectionState = {};
      for (let i = 0; i < Math.min(PRE_SELECT_COUNT, indexed.length); i++) {
        initial[indexed[i].index] = true;
      }
      setRowSelection(initial);
      setHasInitialized(true);
    }
  }, [suggestionsQuery.data, hasInitialized]);

  const table = useAppTable({
    data,
    columns,
    state: { rowSelection, sorting },
    onRowSelectionChange: setRowSelection,
    onSortingChange: setSorting,
    withSorting: true,
    enableRowSelection: true,
  });

  const selectedCount = Object.keys(rowSelection).filter(
    (k) => rowSelection[k],
  ).length;

  const addMutation = useMutation({
    mutationFn: (keywords: string[]) =>
      addTrackingKeywords({ data: { projectId, configId, keywords } }),
    // `keywords` is what this call was made with, so its length vs
    // `result.added` reports what the server silently dropped (duplicates or
    // over the per-config limit) — see AddKeywordsPanel for the same check.
    onSuccess: (result, keywords) => {
      if (result.added < keywords.length) {
        toast.info(
          intl.formatMessage(
            { id: "rank.config.addKeywords.skippedToast" },
            { skipped: keywords.length - result.added },
          ),
        );
      }
      toast.success(
        intl.formatMessage(
          { id: "rank.config.keywordSuggestions.addedToast" },
          { count: result.added },
        ),
      );
      onDone(configId);
    },
  });

  const handleAdd = () => {
    const selectedKeywords = table
      .getSelectedRowModel()
      .rows.map((row) => row.original.keyword);
    if (selectedKeywords.length > 0) {
      addMutation.mutate(selectedKeywords);
    }
  };

  const closeButton = (id: MessageId) => (
    <Button size="lg" onClick={onClose}>
      <FormattedMessage id={id} />
    </Button>
  );

  // Ranked-keyword suggestions are not available for this country.
  if (!labsSupported) {
    return (
      <SuggestionDialog
        titleId="rank.config.keywordSuggestions.title.manual"
        onClose={onClose}
      >
        <Empty
          icon={<ListPlus />}
          title={
            <FormattedMessage id="rank.config.keywordSuggestions.notSupportedTitle" />
          }
          description={
            <FormattedMessage id="rank.config.keywordSuggestions.notSupportedBody" />
          }
          actions={closeButton("rank.config.keywordSuggestions.continue")}
        />
      </SuggestionDialog>
    );
  }

  if (suggestionsQuery.isLoading) {
    return (
      <SuggestionDialog
        titleId="rank.config.keywordSuggestions.title.loading"
        descriptionId="rank.config.keywordSuggestions.loadingHint"
        onClose={onClose}
      >
        <SkeletonList
          className="pt-3 pb-5"
          rows={6}
          label={intl.formatMessage({ id: "ui.loading" })}
        />
      </SuggestionDialog>
    );
  }

  if (suggestionsQuery.isError) {
    return (
      <SuggestionDialog
        titleId="rank.config.keywordSuggestions.title.choose"
        onClose={onClose}
      >
        <Empty
          icon={<AlertCircle />}
          title={
            <FormattedMessage id="rank.config.keywordSuggestions.title.error" />
          }
          description={
            <FormattedMessage id="rank.config.keywordSuggestions.errorBody" />
          }
          actions={closeButton("rank.config.keywordSuggestions.skip")}
        />
      </SuggestionDialog>
    );
  }

  if (data.length === 0) {
    return (
      <SuggestionDialog
        titleId="rank.config.keywordSuggestions.title.choose"
        onClose={onClose}
      >
        <Empty
          icon={<SearchX />}
          title={
            <FormattedMessage id="rank.config.keywordSuggestions.title.empty" />
          }
          description={
            <FormattedMessage
              id="rank.config.keywordSuggestions.emptyBody"
              values={{ domain }}
            />
          }
          actions={closeButton("rank.config.keywordSuggestions.skip")}
        />
      </SuggestionDialog>
    );
  }

  return (
    <Dialog
      open
      sheet
      size="lg"
      onOpenChange={onClose}
      title={intl.formatMessage({
        id: "rank.config.keywordSuggestions.title.choose",
      })}
      description={intl.formatMessage(
        { id: "rank.config.keywordSuggestions.foundSummary" },
        { count: data.length, domain },
      )}
      footer={
        <>
          <p className="mr-auto self-center text-[13px] text-muted-foreground tabular-nums">
            <FormattedMessage
              id="rank.config.keywordSuggestions.selectedCount"
              values={{ selected: selectedCount, total: data.length }}
            />
          </p>
          <Button variant="ghost" onClick={onClose}>
            <FormattedMessage id="rank.config.keywordSuggestions.skip" />
          </Button>
          <Button
            onClick={handleAdd}
            loading={addMutation.isPending}
            disabled={selectedCount === 0}
          >
            <FormattedMessage
              id="rank.config.keywordSuggestions.saveKeywords"
              values={{ count: selectedCount }}
            />
          </Button>
        </>
      }
    >
      <AppDataTable
        table={table}
        className="table table-sm table-pin-rows w-full [&_tr>*:first-child]:w-11 [&_tr>*:first-child]:pl-4"
        wrapperClassName="max-h-[min(26rem,55dvh)] overflow-auto rounded-xl border border-border"
        stickyHeader
        getRowProps={(row) => ({
          className: "cursor-pointer",
          onClick: (event) => {
            if (applyShiftRangeSelection(event, row, table, selectAnchorRef)) {
              return;
            }

            row.toggleSelected();
          },
        })}
      />
      {addMutation.isError && (
        <Alert tone="danger" className="mt-3">
          {getLocalizedErrorMessage(
            intl,
            addMutation.error,
            intl.formatMessage({ id: "rank.config.addKeywords.errorDefault" }),
          )}
        </Alert>
      )}
    </Dialog>
  );
}

function SuggestionDialog({
  titleId,
  descriptionId,
  onClose,
  children,
}: {
  titleId: MessageId;
  descriptionId?: MessageId;
  onClose: () => void;
  children: ReactNode;
}) {
  const intl = useIntl();
  return (
    <Dialog
      open
      sheet
      size="lg"
      onOpenChange={onClose}
      title={intl.formatMessage({ id: titleId })}
      description={
        descriptionId ? intl.formatMessage({ id: descriptionId }) : undefined
      }
    >
      {children}
    </Dialog>
  );
}
