import { useId } from "react";
import { useIntl, type IntlShape } from "react-intl";

export interface PickableProject {
  id: string;
  name: string;
  domain: string | null;
}

/**
 * Every project (null) or only the picked ones. Used for an invitation and for
 * an existing editor/viewer; owners and admins always open every project.
 *
 * `min-w-0` + `truncate` keep a long project name from widening the form (a
 * fieldset never shrinks below its content otherwise).
 */
export function ProjectAccessPicker({
  projects,
  value,
  onChange,
  disabled,
}: {
  projects: PickableProject[];
  value: string[] | null;
  onChange: (value: string[] | null) => void;
  disabled?: boolean;
}) {
  const intl = useIntl();
  const name = useId();
  const picked = new Set(value ?? []);

  return (
    <fieldset className="min-w-0 space-y-3" disabled={disabled}>
      <legend className="mb-2 text-[13px] font-medium">
        {intl.formatMessage({ id: "members.access.label" })}
      </legend>
      <div className="flex flex-wrap gap-x-5 gap-y-2 text-[13.5px]">
        <label className="flex cursor-pointer items-center gap-2">
          <input
            type="radio"
            className="radio radio-sm"
            name={name}
            checked={value === null}
            onChange={() => onChange(null)}
          />
          {intl.formatMessage({ id: "members.access.all" })}
        </label>
        <label className="flex cursor-pointer items-center gap-2">
          <input
            type="radio"
            className="radio radio-sm"
            name={name}
            checked={value !== null}
            onChange={() => onChange(value ?? [])}
          />
          {intl.formatMessage({ id: "members.access.selected" })}
        </label>
      </div>
      {value !== null ? (
        projects.length === 0 ? (
          <p className="text-[13px] text-muted-foreground">
            {intl.formatMessage({ id: "members.access.none" })}
          </p>
        ) : (
          <ul className="max-h-52 min-w-0 divide-y divide-border overflow-y-auto rounded-xl border border-border">
            {projects.map((project) => (
              <li key={project.id} className="min-w-0">
                <label className="flex min-w-0 cursor-pointer items-center gap-3 px-3.5 py-2.5 text-[13.5px] transition-colors hover:bg-muted/50">
                  <input
                    type="checkbox"
                    className="checkbox checkbox-sm"
                    checked={picked.has(project.id)}
                    onChange={(event) => {
                      const next = new Set(picked);
                      if (event.currentTarget.checked) next.add(project.id);
                      else next.delete(project.id);
                      onChange(
                        projects
                          .map((option) => option.id)
                          .filter((id) => next.has(id)),
                      );
                    }}
                  />
                  <span className="min-w-0 truncate" title={project.name}>
                    {project.name}
                  </span>
                  {project.domain ? (
                    <span className="ml-auto min-w-0 truncate text-[13px] text-muted-foreground">
                      {project.domain}
                    </span>
                  ) : null}
                </label>
              </li>
            ))}
          </ul>
        )
      ) : null}
    </fieldset>
  );
}

/** "All projects" or "N projects", for a member or invitation row. */
export function projectAccessSummary(
  intl: IntlShape,
  projectIds: string[] | null,
) {
  return projectIds === null
    ? intl.formatMessage({ id: "members.access.all" })
    : intl.formatMessage(
        { id: "members.access.count" },
        { count: projectIds.length },
      );
}
