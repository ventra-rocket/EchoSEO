import { useCallback, useEffect, useState } from "react";
import { z } from "zod";

const storageKey = (projectId: string) =>
  `keyword-preferred-grouping:${projectId}`;

export function loadPreferredGrouping(projectId: string): boolean {
  try {
    const raw = localStorage.getItem(storageKey(projectId));
    if (!raw) return false;
    return z.boolean().parse(JSON.parse(raw));
  } catch {
    return false;
  }
}

/** Grouping is a per-project preference; searches snapshot it when submitted. */
export function usePreferredKeywordGrouping(projectId: string) {
  const [preference, setPreference] = useState(() => ({
    projectId,
    groupKeywords: loadPreferredGrouping(projectId),
  }));
  const groupKeywords =
    preference.projectId === projectId
      ? preference.groupKeywords
      : loadPreferredGrouping(projectId);

  useEffect(() => {
    if (preference.projectId === projectId) return;
    setPreference({ projectId, groupKeywords });
  }, [groupKeywords, preference.projectId, projectId]);

  const setGroupKeywords = useCallback(
    (nextGroupKeywords: boolean) => {
      setPreference({ projectId, groupKeywords: nextGroupKeywords });
      try {
        localStorage.setItem(
          storageKey(projectId),
          JSON.stringify(nextGroupKeywords),
        );
      } catch {
        // Keep the current choice usable when browser storage is unavailable.
      }
    },
    [projectId],
  );

  return { groupKeywords, setGroupKeywords };
}
