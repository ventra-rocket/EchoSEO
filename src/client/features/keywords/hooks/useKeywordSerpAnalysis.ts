import { useQuery } from "@tanstack/react-query";
import { useCallback, useState } from "react";
import { useIntl } from "react-intl";
import {
  useSeoApiKeyStatus,
  useSerpSource,
} from "@/client/features/access-gate/useSeoApiKeyStatus";
import { getLocalizedErrorMessage } from "@/client/lib/error-messages";
import { getLanguageCode } from "@/client/features/keywords/utils";
import { getSerpAnalysis } from "@/serverFunctions/keywords";
import { maxSerpDepth } from "@/shared/serp-source";

const SERP_PAGE_SIZE = 10;
/** Depth every SERP panel opens at — two Google pages of results. */
const SERP_INITIAL_DEPTH = 20;

export function useKeywordSerpAnalysis(
  projectId: string,
  locationCode: number,
) {
  const intl = useIntl();
  const [serpKeyword, setSerpKeywordState] = useState<string | null>(null);
  const [serpPage, setSerpPageState] = useState(0);
  // Depth bought when a user pages past what's loaded. Google has no offset, so
  // this re-crawls the top of the SERP: the deeper snapshot replaces the
  // shallow one instead of extending it, at several times the pages.
  const serpDeepDepth = maxSerpDepth(useSerpSource()) === 30 ? 30 : 100;
  const [requestedDepth, setRequestedDepth] = useState<
    typeof SERP_INITIAL_DEPTH | typeof serpDeepDepth
  >(SERP_INITIAL_DEPTH);
  const seoApiKeyStatus = useSeoApiKeyStatus();

  // Everything but the depth identifies the snapshot; the depth decides how
  // deep it goes.
  const snapshotKey = ["serpAnalysis", projectId, serpKeyword, locationCode];

  const serpQuery = useQuery({
    queryKey: [...snapshotKey, requestedDepth],
    queryFn: () =>
      getSerpAnalysis({
        data: {
          projectId,
          keyword: serpKeyword!,
          locationCode,
          languageCode: getLanguageCode(locationCode),
          depth: requestedDepth,
        },
      }),
    // Keep the shallow snapshot on screen while the deeper refetch runs — but
    // only when nothing except the depth changed, so a new keyword or market
    // shows the loading state instead of the previous SERP.
    placeholderData: (previous, previousQuery) => {
      const previousKey = previousQuery?.queryKey;
      const sameSnapshot = snapshotKey.every(
        (part, index) => previousKey?.[index] === part,
      );
      return sameSnapshot ? previous : undefined;
    },
    // Every fetch here is a billed crawl, and a timed-out one may
    // already be billed upstream. Never replay one without the user asking:
    // the card offers an explicit retry.
    retry: false,
    refetchOnReconnect: false,
    refetchOnWindowFocus: false,
    enabled: !!serpKeyword && seoApiKeyStatus.data?.serpSource != null,
  });

  const { refetch: refetchSerp } = serpQuery;
  const serpResults = serpQuery.data?.items ?? [];
  const activeSerpKeyword =
    serpKeyword ?? serpQuery.data?.requestedKeyword ?? null;
  const serpLoading = serpQuery.isLoading;
  const serpError = serpQuery.isError
    ? getLocalizedErrorMessage(
        intl,
        serpQuery.error,
        intl.formatMessage({ id: "keywordUi.serp.errorDefault" }),
      )
    : null;

  // A deeper fetch is available until the loaded snapshot is the deep one.
  const canLoadMoreSerp =
    (serpQuery.data?.depth ?? serpDeepDepth) < serpDeepDepth;
  const serpLoadingMore = serpQuery.isPlaceholderData;
  const deepFetchFailed = serpQuery.isError && requestedDepth === serpDeepDepth;

  // Retrying a failed deep crawl would re-buy the expensive call that just
  // failed. Drop back to the shallow snapshot instead: it is still cached, so
  // the user gets their results back for free and can ask for the deep one again.
  const retrySerp = useCallback(() => {
    if (requestedDepth === serpDeepDepth) {
      setRequestedDepth(SERP_INITIAL_DEPTH);
      return;
    }
    void refetchSerp();
  }, [refetchSerp, requestedDepth, serpDeepDepth]);

  const setSerpKeyword = useCallback((keyword: string | null) => {
    setSerpKeywordState(keyword);
    setRequestedDepth(SERP_INITIAL_DEPTH);
  }, []);

  const loadedPages = Math.max(
    1,
    Math.ceil(serpResults.length / SERP_PAGE_SIZE),
  );
  // While the deeper snapshot loads the user stays on the page they asked for;
  // once it lands, a SERP too small to fill that page falls back to the last.
  const visiblePage = serpLoadingMore
    ? serpPage
    : Math.min(serpPage, loadedPages - 1);

  const setSerpPage = useCallback(
    (nextPage: number) => {
      // Paging forward past the loaded results buys the deepest snapshot;
      // the user lands on the requested page once it arrives.
      if (
        nextPage > visiblePage &&
        nextPage >= loadedPages &&
        canLoadMoreSerp
      ) {
        setRequestedDepth(serpDeepDepth);
      }
      setSerpPageState(nextPage);
    },
    [canLoadMoreSerp, loadedPages, serpDeepDepth, visiblePage],
  );

  return {
    serpKeyword,
    setSerpKeyword,
    retrySerp,
    serpPage: visiblePage,
    setSerpPage,
    SERP_PAGE_SIZE,
    serpQuery,
    serpResults,
    activeSerpKeyword,
    serpLoading,
    serpLoadingMore,
    canLoadMoreSerp,
    serpDeepDepth,
    deepFetchFailed,
    serpError,
  };
}
