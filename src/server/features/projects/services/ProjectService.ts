import {
  archiveProject,
  createProject,
  getAccessibleProject,
  listArchivedProjects,
  listProjects,
  listProjectsEnsuringOne,
  restoreProject,
  updateProject,
} from "@/server/features/projects/services/projects";

export const ProjectService = {
  listProjects,
  listProjectsEnsuringOne,
  createProject,
  updateProject,
  archiveProject,
  restoreProject,
  listArchivedProjects,
  getAccessibleProject,
} as const;
