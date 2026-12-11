import type {
  ArchiveProjectInput,
  CreateProjectInput,
  RestoreProjectInput,
  UpdateProjectInput,
} from "@/types/schemas/projects";
import {
  ProjectRepository,
  type ProjectAccess,
} from "@/server/features/projects/repositories/ProjectRepository";
import { isLimitedToPickedProjects } from "@/server/auth/team-access";
import { AppError } from "@/server/lib/errors";

// Creating, archiving and restoring change the whole workspace's project list,
// so a teammate limited to picked projects cannot do them.
async function assertMayManageProjectList(access: ProjectAccess) {
  if (await isLimitedToPickedProjects(access)) {
    throw new AppError(
      "FORBIDDEN",
      "Your access is limited to specific projects.",
    );
  }
}

function mapProject(project: {
  id: string;
  name: string;
  domain: string | null;
  createdAt: string;
}) {
  return {
    id: project.id,
    name: project.name,
    domain: project.domain,
    createdAt: project.createdAt,
  };
}

// The projects table's only unique index guards the auto-created ("Default",
// null) singleton. A UNIQUE violation while writing exactly that name/domain
// therefore means one already exists — gating on the input (not just the error
// string) keeps this from misclassifying any unrelated failure.
function isReservedDefaultConflict(
  error: unknown,
  input: { name: string; domain?: string },
) {
  return (
    input.name === "Default" &&
    !input.domain &&
    error instanceof Error &&
    error.message.includes("UNIQUE constraint failed")
  );
}

const RESERVED_DEFAULT_MESSAGE =
  'A project named "Default" with no domain already exists. Pick a different name or add a domain.';

export async function listProjects(access: ProjectAccess) {
  const rows = await ProjectRepository.listProjects(access);
  return rows.map(mapProject);
}

// Source of truth for "which projects can this caller open", guaranteeing the
// org at least one. Count-based — never matches on the "Default" name — so
// renaming the last project does not cause a spurious second Default to be
// created on next visit. A teammate limited to picked projects gets only those
// (possibly none) and never mints a Default for the whole workspace.
export async function listProjectsEnsuringOne(access: ProjectAccess) {
  const existing = await listProjects(access);
  if (existing.length > 0 || (await isLimitedToPickedProjects(access))) {
    return existing;
  }

  await ProjectRepository.tryCreateDefaultProject(access.organizationId);
  return listProjects(access);
}

export async function createProject(
  access: ProjectAccess,
  input: CreateProjectInput,
) {
  await assertMayManageProjectList(access);
  try {
    const row = await ProjectRepository.createProject(
      access.organizationId,
      input.name,
      input.domain,
    );
    return mapProject(row);
  } catch (error) {
    if (isReservedDefaultConflict(error, input)) {
      throw new AppError("CONFLICT", RESERVED_DEFAULT_MESSAGE);
    }
    throw error;
  }
}

export async function updateProject(
  organizationId: string,
  input: UpdateProjectInput,
) {
  try {
    const row = await ProjectRepository.updateProject(
      input.projectId,
      organizationId,
      { name: input.name, domain: input.domain },
    );
    return mapProject(row);
  } catch (error) {
    if (isReservedDefaultConflict(error, input)) {
      throw new AppError("CONFLICT", RESERVED_DEFAULT_MESSAGE);
    }
    throw error;
  }
}

export async function archiveProject(
  access: ProjectAccess,
  input: ArchiveProjectInput,
) {
  await assertMayManageProjectList(access);
  const remaining = await ProjectRepository.countProjects(
    access.organizationId,
  );
  if (remaining <= 1) {
    throw new AppError("CONFLICT", "You can't archive your only project.");
  }

  await ProjectRepository.archiveProject(
    input.projectId,
    access.organizationId,
  );
  return { success: true };
}

// Archived projects are outside every pick, so a limited teammate sees none.
export async function listArchivedProjects(access: ProjectAccess) {
  if (await isLimitedToPickedProjects(access)) return [];
  const rows = await ProjectRepository.listArchivedProjects(
    access.organizationId,
  );
  return rows.map(mapProject);
}

export async function restoreProject(
  access: ProjectAccess,
  input: RestoreProjectInput,
) {
  await assertMayManageProjectList(access);
  try {
    await ProjectRepository.restoreProject(
      input.archivedProjectId,
      access.organizationId,
    );
  } catch (error) {
    // The Default singleton index is the only unique index on projects, and
    // restore only writes archived_at — so a UNIQUE failure can only mean an
    // active Default/no-domain project already exists.
    if (
      error instanceof Error &&
      error.message.includes("UNIQUE constraint failed")
    ) {
      throw new AppError(
        "CONFLICT",
        'An active project named "Default" with no domain already exists. Rename it first, then restore this one.',
      );
    }
    throw error;
  }
  return { success: true };
}

/** The project if this caller may open it; NOT_FOUND otherwise. */
export async function getAccessibleProject(
  access: ProjectAccess,
  projectId: string,
) {
  const project = await ProjectRepository.getAccessibleProject(
    projectId,
    access,
  );
  if (!project) {
    throw new AppError("NOT_FOUND");
  }

  return mapProject(project);
}
