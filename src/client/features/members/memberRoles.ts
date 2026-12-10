import type { IntlShape } from "react-intl";

/** Roles an owner/admin may assign through the UI. `owner` is deliberately not
 * assignable here — ownership moves only through "Make owner". */
export const ASSIGNABLE_ROLES = ["admin", "editor", "viewer"] as const;
export type AssignableRole = (typeof ASSIGNABLE_ROLES)[number];

export function isAssignableRole(value: string): value is AssignableRole {
  return (ASSIGNABLE_ROLES as readonly string[]).includes(value);
}

/** Which option to preselect for a member. A plain Better Auth `member` maps to
 * editor in the audit matrix, so show that rather than a misleading fallback. */
export function assignableSelectValue(role: string): AssignableRole {
  if (isAssignableRole(role)) return role;
  return role === "member" ? "editor" : "viewer";
}

/** Owners and admins always open every project; others can be limited. */
export function canBeLimited(role: string) {
  return role !== "owner" && role !== "admin";
}

export function roleLabel(intl: IntlShape, role: string): string {
  const known = ["owner", "admin", "editor", "viewer"];
  return known.includes(role)
    ? intl.formatMessage({ id: `members.role.${role}` })
    : role;
}
