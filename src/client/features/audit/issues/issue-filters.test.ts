/**
 * The All Issues tab states in words which groups it has no rules for, because
 * rendering them with a count of zero would read as "we checked and found
 * nothing". That sentence is hand-written, so it can drift the moment a rule is
 * mapped into one of those groups — this pins it to the actual mapping.
 */
import { describe, expect, it } from "vitest";
import { createIntl } from "react-intl";
import {
  compareSeverity,
  groupLabel,
  translatedGroupLabel,
  UNCOVERED_GROUPS,
  UNCOVERED_GROUPS_NOTE,
} from "./issue-filters";
import {
  AUDIT_ISSUE_GROUPS,
  getIssueGroup,
} from "@/server/features/audit/issues/audit-issue-groups";
import { LITE_RULES } from "@/server/lib/seo-rules";
import { CORE_WEB_VITALS_RULES } from "@/server/lib/seo-rules/rules/core-web-vitals";
import { CROSS_PAGE_RULES } from "@/server/lib/audit/rules/cross-page";
import { MESSAGES } from "@/client/i18n/messages";
import { identity, sort, sortBy } from "remeda";

function groupsWithNoRules(): string[] {
  const covered = new Set(
    [...LITE_RULES, ...CORE_WEB_VITALS_RULES, ...CROSS_PAGE_RULES].flatMap(
      (rule) => {
        const group = getIssueGroup(rule.id);
        return group === null ? [] : [group];
      },
    ),
  );

  return AUDIT_ISSUE_GROUPS.filter((group) => !covered.has(group));
}

describe("uncovered groups", () => {
  it("matches the groups no rule actually maps to", () => {
    // Mapping a rule into redirects or AI/GEO must fail here, so nobody can
    // leave the tab telling readers the audit does not cover something it now
    // checks — or hide a group that really is empty.
    expect(sortBy(groupsWithNoRules(), identity())).toEqual(
      sortBy([...UNCOVERED_GROUPS], identity()),
    );
  });

  it("says something about the gap rather than showing a zero", () => {
    expect(UNCOVERED_GROUPS_NOTE.length).toBeGreaterThan(0);
    expect(UNCOVERED_GROUPS_NOTE).not.toMatch(/\b0\b/);
  });
});

describe("group presentation", () => {
  it("labels every known group", () => {
    for (const group of AUDIT_ISSUE_GROUPS) {
      expect(groupLabel(group)).not.toBe(group);
    }
  });

  it("falls back to the raw slug for an unknown group", () => {
    expect(groupLabel("brand-new-group")).toBe("brand-new-group");
  });

  it("orders severities worst first and sinks unknown ones", () => {
    expect(sort(["low", "critical", "high"], compareSeverity)).toEqual([
      "critical",
      "high",
      "low",
    ]);
    expect(compareSeverity("mystery", "low")).toBeGreaterThan(0);
  });
});

describe("translatedGroupLabel", () => {
  it("resolves a locale-aware label for every known group", () => {
    const en = createIntl({ locale: "en", messages: MESSAGES.en });
    const vi = createIntl({ locale: "vi", messages: MESSAGES.vi });
    for (const group of AUDIT_ISSUE_GROUPS) {
      const enLabel = translatedGroupLabel(en, group);
      const viLabel = translatedGroupLabel(vi, group);
      expect(enLabel).not.toBe(group);
      expect(viLabel).not.toBe(group);
      // English catalog copy must stay in lockstep with the English fallback
      // dictionary `groupLabel` reads — this pins the two from drifting apart.
      expect(enLabel).toBe(groupLabel(group));
    }
  });

  it("falls back to the raw slug for an unknown group, same as groupLabel", () => {
    const intl = createIntl({ locale: "vi", messages: MESSAGES.vi });
    expect(translatedGroupLabel(intl, "brand-new-group")).toBe(
      "brand-new-group",
    );
  });
});
