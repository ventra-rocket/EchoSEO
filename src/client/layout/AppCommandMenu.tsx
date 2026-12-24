import { useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { FolderKanban } from "lucide-react";
import { useIntl } from "react-intl";
import { getProjectNavGroups } from "@/client/navigation/items";
import {
  CommandMenu,
  type CommandItem,
} from "@/client/ui/command-menu/command-menu";
import { getProjects } from "@/serverFunctions/projects";
import { stripVietnameseAccents } from "@/shared/keyword-ideas";

/** Cmd+K or Ctrl+K: jump to any page of the project, or to another project. */
export function AppCommandMenu({
  projectId,
  open,
  onOpenChange,
}: {
  projectId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const intl = useIntl();
  const navigate = useNavigate();
  const { data: projects = [] } = useQuery({
    queryKey: ["projects"],
    queryFn: () => getProjects(),
  });

  const pagesGroup = intl.formatMessage({ id: "shell.search.pages" });
  const projectsGroup = intl.formatMessage({ id: "shell.search.projects" });
  const items: CommandItem[] = [
    ...getProjectNavGroups(projectId, { hasDataforseo: true })
      .flatMap((entry) => (entry.type === "group" ? entry.items : [entry.item]))
      .map(({ icon: Icon, labelId, matchSegment, ...link }) => {
        const label = intl.formatMessage({ id: labelId });
        return {
          id: matchSegment,
          label,
          // Many people type Vietnamese without accents.
          keywords: [stripVietnameseAccents(label), matchSegment],
          icon: <Icon />,
          group: pagesGroup,
          onSelect: () => void navigate(link),
        };
      }),
    ...projects
      .filter((project) => project.id !== projectId)
      .map((project) => ({
        id: `project:${project.id}`,
        label: project.name,
        description: project.domain ?? undefined,
        keywords: [stripVietnameseAccents(project.name), project.domain ?? ""],
        icon: <FolderKanban />,
        group: projectsGroup,
        onSelect: () =>
          void navigate({
            to: "/p/$projectId",
            params: { projectId: project.id },
          }),
      })),
  ];

  return (
    <CommandMenu
      items={items}
      groups={[pagesGroup, projectsGroup]}
      open={open}
      onOpenChange={onOpenChange}
      labels={{
        title: intl.formatMessage({ id: "shell.search.title" }),
        placeholder: intl.formatMessage({ id: "shell.search.placeholder" }),
        search: intl.formatMessage({ id: "shell.search.placeholder" }),
        recent: intl.formatMessage({ id: "shell.search.recent" }),
        noResults: (query) =>
          intl.formatMessage({ id: "shell.search.noResults" }, { query }),
        move: intl.formatMessage({ id: "shell.search.move" }),
        run: intl.formatMessage({ id: "shell.search.open" }),
        results: (count) =>
          intl.formatMessage({ id: "shell.search.results" }, { count }),
      }}
    />
  );
}
