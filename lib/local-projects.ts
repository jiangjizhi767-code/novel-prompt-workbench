import {
  STORAGE_ACTIVE_PROJECT_KEY,
  STORAGE_PROJECTS_KEY,
  createEmptyProject,
  normalizeProject,
  serializeProjectsState
} from "./prompt-assembler";
import type { ExportPayload, PromptProject } from "./types";

export type StoredProjectsState = {
  projects: PromptProject[];
  activeProjectId: string;
};

function fallbackState(): StoredProjectsState {
  const defaultProject = createEmptyProject("新项目");
  return {
    projects: [defaultProject],
    activeProjectId: defaultProject.id
  };
}

export function loadStoredProjects(): StoredProjectsState {
  if (typeof window === "undefined") {
    return fallbackState();
  }

  try {
    const rawProjects = window.localStorage.getItem(STORAGE_PROJECTS_KEY);
    const activeProjectId = window.localStorage.getItem(STORAGE_ACTIVE_PROJECT_KEY);
    if (!rawProjects) {
      return fallbackState();
    }

    const parsed = JSON.parse(rawProjects) as unknown;
    if (!Array.isArray(parsed)) {
      return fallbackState();
    }

    const projects = parsed.map((item) => normalizeProject(item as Partial<PromptProject>));
    if (!projects.length) {
      return fallbackState();
    }

    const resolvedActiveId =
      activeProjectId && projects.some((project) => project.id === activeProjectId)
        ? activeProjectId
        : projects[0].id;

    return {
      projects,
      activeProjectId: resolvedActiveId
    };
  } catch {
    return fallbackState();
  }
}

export function persistStoredProjects(state: StoredProjectsState) {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(STORAGE_PROJECTS_KEY, JSON.stringify(state.projects));
  window.localStorage.setItem(STORAGE_ACTIVE_PROJECT_KEY, state.activeProjectId);
}

export function buildExportPayload(project: PromptProject): ExportPayload {
  return {
    schemaVersion: "v1",
    project
  };
}

export function parseImportedProjectPayload(text: string) {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text) as unknown;
  } catch {
    return { ok: false as const, message: "导入失败：JSON 格式无效。" };
  }

  if (!parsed || typeof parsed !== "object") {
    return { ok: false as const, message: "导入失败：项目结构不合法。" };
  }

  const payload = parsed as Partial<ExportPayload>;
  if (payload.schemaVersion !== "v1") {
    return { ok: false as const, message: "导入失败：暂不支持该版本。" };
  }

  if (!payload.project || typeof payload.project !== "object") {
    return { ok: false as const, message: "导入失败：缺少项目数据。" };
  }

  const imported = normalizeProject(payload.project);
  const freshProject = createEmptyProject(imported.sharedFields.projectName || imported.name || "导入项目");
  freshProject.name = imported.name;
  freshProject.sharedFields = { ...imported.sharedFields };
  freshProject.sharedFields.projectName = imported.sharedFields.projectName || imported.name || "";
  freshProject.templateValues = imported.templateValues;
  freshProject.libraryFields = imported.libraryFields;
  freshProject.templateLibrarySelections = imported.templateLibrarySelections;
  freshProject.uiPreferences = imported.uiPreferences;

  return { ok: true as const, project: freshProject };
}

export function serializeForSnapshot(state: StoredProjectsState) {
  return serializeProjectsState(state.projects, state.activeProjectId);
}
