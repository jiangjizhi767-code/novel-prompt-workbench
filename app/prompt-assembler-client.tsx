"use client";

import { startTransition, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import {
  PROJECT_LIBRARY_FIELDS,
  SHARED_FIELDS,
  TEMPLATE_DEFINITIONS,
  compilePrompt,
  createEmptyProject,
  getLibraryAliasForField,
  isFieldSatisfiedByLibrary
} from "@/lib/prompt-assembler";
import {
  buildExportPayload,
  loadStoredProjects,
  parseImportedProjectPayload,
  persistStoredProjects,
  serializeForSnapshot,
  type StoredProjectsState
} from "@/lib/local-projects";
import type {
  DensityMode,
  ProjectLibraryKey,
  PromptProject,
  TemplateField,
  TemplateId
} from "@/lib/types";

const AUTO_SAVE_DELAY_MS = 700;

const TEMPLATE_GROUPS = [
  { stage: "projectSetup", label: "项目搭建" },
  { stage: "planning", label: "策划生成" },
  { stage: "drafting", label: "正文生产" }
] as const;

const SECTION_META = [
  { id: "required", title: "本模板必填项" },
  { id: "optional", title: "本模板选填项" },
  { id: "supplement", title: "其他补充项" }
] as const;

const DEFAULT_OPEN_LIBRARY_KEYS_BY_TEMPLATE: Record<TemplateId, ProjectLibraryKey[]> = {
  worldBaseGenerate: [],
  worldRuntimeFoundationGenerate: ["worldBase"],
  worldFoundationReview: ["worldBase", "worldRuntimeFoundation"],
  protagonistFinalize: ["worldBase", "worldRuntimeFoundation"],
  coreAbilityFinalize: ["worldBase", "worldRuntimeFoundation", "protagonistProfile"],
  volumeOnePlan: ["worldBase", "worldRuntimeFoundation", "protagonistProfile", "coreAbilityProfile"],
  outline30: ["worldBase", "worldRuntimeFoundation", "protagonistProfile", "coreAbilityProfile", "volumeOnePlan"],
  dailyThreeChapterPlan: [
    "worldBase",
    "worldRuntimeFoundation",
    "protagonistProfile",
    "coreAbilityProfile",
    "currentVolumeGoal",
    "recentTenChapterSummary",
    "currentResources",
    "currentRelationships",
    "currentForeshadowing"
  ],
  singleChapterDraft: [
    "worldBase",
    "worldRuntimeFoundation",
    "protagonistProfile",
    "coreAbilityProfile",
    "currentVolumeGoal",
    "recentTenChapterSummary",
    "currentResources",
    "currentRelationships",
    "currentForeshadowing"
  ],
  chapterReview: [
    "worldBase",
    "worldRuntimeFoundation",
    "protagonistProfile",
    "currentVolumeGoal",
  ],
  entityAdditionCheck: [
    "worldBase",
    "worldRuntimeFoundation",
    "protagonistProfile",
    "currentVolumeGoal",
    "currentResources",
    "currentRelationships",
    "currentForeshadowing"
  ],
  problemChapterRewrite: [
    "recentTenChapterSummary",
    "currentResources",
    "currentRelationships",
    "currentForeshadowing",
    "currentVolumeGoal"
  ]
};

const TEMPORARY_FIELD_KEYS = new Set(["taskSupplement", "globalForbidden"]);

const TEMPLATE_OUTPUT_LIBRARY_TARGETS: Partial<Record<TemplateId, ProjectLibraryKey>> = {
  worldBaseGenerate: "worldBase",
  worldRuntimeFoundationGenerate: "worldRuntimeFoundation",
  protagonistFinalize: "protagonistProfile",
  coreAbilityFinalize: "coreAbilityProfile",
  volumeOnePlan: "volumeOnePlan",
  outline30: "outline30"
};

const TEMPLATE_OUTPUT_SIGNATURES: Partial<Record<TemplateId, string[]>> = {
  worldBaseGenerate: ["一、世界一句话", "二、世界构成"],
  worldRuntimeFoundationGenerate: ["一、世界运行一句话", "二、主角初始生态位"],
  protagonistFinalize: ["一、主角一句话", "四、行动模式"],
  coreAbilityFinalize: ["一、能力一句话", "五、阶段解锁"],
  volumeOnePlan: ["一、第一卷一句话", "八、本卷事件链"],
  outline30: ["第1章", "第30章"]
};

const FLOW_NAV = [
  { id: "worldBaseGenerate", label: "世界基础" },
  { id: "worldRuntimeFoundationGenerate", label: "运行底盘" },
  { id: "worldFoundationReview", label: "底盘审查" },
  { id: "protagonistFinalize", label: "主角" },
  { id: "coreAbilityFinalize", label: "能力" },
  { id: "volumeOnePlan", label: "第一卷" },
  { id: "outline30", label: "前30章" },
  { id: "dailyThreeChapterPlan", label: "三章小纲" },
  { id: "singleChapterDraft", label: "正文" },
  { id: "chapterReview", label: "审稿" },
  { id: "entityAdditionCheck", label: "实体检测" },
  { id: "problemChapterRewrite", label: "重写" }
] satisfies Array<{ id: TemplateId; label: string }>;

type FormSectionId = (typeof SECTION_META)[number]["id"];
type PreviewSectionId =
  | "motherRule"
  | "task"
  | "projectInfo"
  | "libraryReferences"
  | "templateInputs"
  | "outputFormat"
  | "requirements";

function isoNow() {
  return new Date().toISOString();
}

function fallbackProjectLabel(project: PromptProject | undefined | null) {
  return project?.name?.trim() || project?.sharedFields.projectName?.trim() || "未命名项目";
}

function downloadTextFile(filename: string, content: string) {
  const blob = new Blob([content], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

function sharedField(key: string) {
  return SHARED_FIELDS.find((field) => field.key === key);
}

function promptLengthLabel(length: number) {
  if (length < 4000) return "短";
  if (length < 9000) return "中";
  return "长";
}

function createLibraryCardOpenState(templateId: TemplateId) {
  const defaultOpenKeys = new Set(DEFAULT_OPEN_LIBRARY_KEYS_BY_TEMPLATE[templateId]);
  return PROJECT_LIBRARY_FIELDS.reduce(
    (state, item) => {
      state[item.key] = defaultOpenKeys.has(item.key);
      return state;
    },
    {} as Record<ProjectLibraryKey, boolean>
  );
}

function isTemporaryField(field: TemplateField) {
  return TEMPORARY_FIELD_KEYS.has(field.key) || field.section === "forbidden" || field.section === "supplement";
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function looksLikeTemplateOutput(templateId: TemplateId, text: string) {
  const signatures = TEMPLATE_OUTPUT_SIGNATURES[templateId];
  if (!signatures) return false;
  return signatures.every((signature) => text.includes(signature));
}

type PasteTarget =
  | { type: "shared"; key: string; label: string }
  | { type: "template"; key: string; label: string }
  | { type: "library"; key: ProjectLibraryKey; label: string };

function extractLabeledPasteBlocks(text: string, targets: PasteTarget[]) {
  const markers: Array<{ target: PasteTarget; markerStart: number; valueStart: number }> = [];

  for (const target of targets) {
    const pattern = new RegExp(`(^|\\n)\\s*(?:【)?${escapeRegExp(target.label)}(?:】)?\\s*[：:]\\s*`, "g");
    let match: RegExpExecArray | null;
    while ((match = pattern.exec(text))) {
      markers.push({
        target,
        markerStart: match.index + (match[1]?.length ?? 0),
        valueStart: pattern.lastIndex
      });
    }
  }

  markers.sort((left, right) => left.markerStart - right.markerStart);

  return markers
    .map((marker, index) => ({
      target: marker.target,
      value: text.slice(marker.valueStart, markers[index + 1]?.markerStart ?? text.length).trim()
    }))
    .filter((item) => item.value);
}

function compactLabelList(labels: string[]) {
  return Array.from(new Set(labels)).slice(0, 8).join("、");
}

function projectLibraryLabel(key: ProjectLibraryKey) {
  return PROJECT_LIBRARY_FIELDS.find((item) => item.key === key)?.label ?? key;
}

export default function PromptAssemblerClient() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const autoSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [projectsState, setProjectsState] = useState<StoredProjectsState | null>(null);
  const [activeTemplateId, setActiveTemplateId] = useState<TemplateId>("worldBaseGenerate");
  const [status, setStatus] = useState("正在加载本地项目...");
  const [smartPasteText, setSmartPasteText] = useState("");
  const [savedSnapshot, setSavedSnapshot] = useState("");
  const [openFormSections, setOpenFormSections] = useState<Record<FormSectionId, boolean>>({
    required: true,
    optional: true,
    supplement: false
  });
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [openLibraryCards, setOpenLibraryCards] = useState<Record<ProjectLibraryKey, boolean>>(
    createLibraryCardOpenState("worldBaseGenerate")
  );
  const [previewOpen, setPreviewOpen] = useState<Record<PreviewSectionId, boolean>>({
    motherRule: false,
    task: true,
    projectInfo: true,
    libraryReferences: true,
    templateInputs: true,
    outputFormat: true,
    requirements: true
  });
  const [isFullPreviewOpen, setIsFullPreviewOpen] = useState(false);

  useEffect(() => {
    const loadedState = loadStoredProjects();
    setProjectsState(loadedState);
    setSavedSnapshot(serializeForSnapshot(loadedState));
    setHydrated(true);
    setStatus("已加载本地项目。");
  }, []);

  const currentSnapshot = useMemo(() => {
    if (!projectsState) return "";
    return serializeForSnapshot(projectsState);
  }, [projectsState]);

  const hasUnsavedChanges = hydrated && savedSnapshot !== currentSnapshot;

  useEffect(() => {
    const nextOpenCards = createLibraryCardOpenState(activeTemplateId);
    setOpenLibraryCards(nextOpenCards);
    setLibraryOpen(Object.values(nextOpenCards).some(Boolean));
    setSmartPasteText("");
  }, [activeTemplateId]);

  useEffect(() => {
    if (!hydrated || !projectsState || !hasUnsavedChanges) return;

    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
    }

    autoSaveTimerRef.current = setTimeout(() => {
      persistStoredProjects(projectsState);
      setSavedSnapshot(serializeForSnapshot(projectsState));
      setStatus("已自动保存。");
    }, AUTO_SAVE_DELAY_MS);

    return () => {
      if (autoSaveTimerRef.current) {
        clearTimeout(autoSaveTimerRef.current);
      }
    };
  }, [hasUnsavedChanges, hydrated, projectsState]);

  const activeProject = useMemo(() => {
    if (!projectsState) return null;
    return (
      projectsState.projects.find((project) => project.id === projectsState.activeProjectId) ??
      projectsState.projects[0] ??
      null
    );
  }, [projectsState]);

  const deferredProject = useDeferredValue(activeProject);
  const activeTemplate = useMemo(
    () => TEMPLATE_DEFINITIONS.find((template) => template.id === activeTemplateId) ?? TEMPLATE_DEFINITIONS[0],
    [activeTemplateId]
  );
  const compiledResult = useMemo(() => {
    if (!deferredProject) {
      return {
        prompt: "",
        compactPrompt: "",
        missingFields: [],
        missingTemplateFields: [],
        missingLibraryReferences: [],
        sections: {
          motherRule: "",
          task: "",
          projectInfo: "",
          libraryReferences: "",
          templateInputs: "",
          outputFormat: "",
          requirements: ""
        }
      };
    }
    return compilePrompt(deferredProject, activeTemplateId);
  }, [deferredProject, activeTemplateId]);

  const density: DensityMode = activeProject?.uiPreferences?.density ?? "comfortable";
  const isCompact = density === "compact";

  const fieldGroups = useMemo(() => {
    return {
      required: activeTemplate.fields.filter((field) => field.required !== false),
      optional: activeTemplate.fields.filter((field) => field.required === false && !isTemporaryField(field)),
      supplement: [
        ...SHARED_FIELDS.filter((field) => TEMPORARY_FIELD_KEYS.has(field.key)),
        ...activeTemplate.fields.filter((field) => field.required === false && isTemporaryField(field))
      ]
    } satisfies Record<FormSectionId, TemplateField[]>;
  }, [activeTemplate]);

  const missingSet = useMemo(() => new Set(compiledResult.missingTemplateFields), [compiledResult.missingTemplateFields]);

  function updateState(nextState: StoredProjectsState) {
    startTransition(() => {
      setProjectsState(nextState);
    });
  }

  function mutateActiveProject(mutate: (project: PromptProject) => PromptProject, nextStatus?: string) {
    if (!projectsState || !activeProject) return;

    const timestamp = isoNow();
    const nextProjects = projectsState.projects.map((project) =>
      project.id === activeProject.id ? { ...mutate(project), updatedAt: timestamp } : project
    );

    updateState({ ...projectsState, projects: nextProjects });
    if (nextStatus) setStatus(nextStatus);
  }

  function persistState(nextState: StoredProjectsState, nextStatus: string) {
    persistStoredProjects(nextState);
    setSavedSnapshot(serializeForSnapshot(nextState));
    updateState(nextState);
    setStatus(nextStatus);
  }

  function handleFieldChange(field: TemplateField, value: string) {
    mutateActiveProject((project) => {
      if (field.shared) {
        return {
          ...project,
          name: field.key === "projectName" ? value : project.name,
          sharedFields: { ...project.sharedFields, [field.key]: value }
        };
      }

      return {
        ...project,
        templateValues: {
          ...project.templateValues,
          [activeTemplateId]: {
            ...project.templateValues[activeTemplateId],
            [field.key]: value
          }
        }
      };
    }, "正在自动保存...");
  }

  function applySmartPaste() {
    const source = smartPasteText.trim();
    if (!source) {
      setStatus("请先粘贴需要识别的内容。");
      return;
    }

    const targets: PasteTarget[] = [
      ...SHARED_FIELDS.map((field) => ({ type: "shared" as const, key: field.key, label: field.label })),
      ...activeTemplate.fields.map((field) => ({ type: "template" as const, key: field.key, label: field.label })),
      ...PROJECT_LIBRARY_FIELDS.map((field) => ({ type: "library" as const, key: field.key, label: field.label }))
    ];
    const blocks = extractLabeledPasteBlocks(source, targets);
    const outputLibraryTarget = TEMPLATE_OUTPUT_LIBRARY_TARGETS[activeTemplateId];
    const shouldStoreOutput = Boolean(outputLibraryTarget && looksLikeTemplateOutput(activeTemplateId, source));

    if (!blocks.length && !shouldStoreOutput) {
      setStatus("没有识别到字段标签。建议使用“字段名：内容”的格式，或粘贴当前模板生成出的完整定稿。");
      return;
    }

    const filledFieldLabels = blocks
      .filter((block) => block.target.type === "shared" || block.target.type === "template")
      .map((block) => block.target.label);
    const libraryLabels = [
      ...blocks.filter((block) => block.target.type === "library").map((block) => block.target.label),
      ...(shouldStoreOutput && outputLibraryTarget ? [projectLibraryLabel(outputLibraryTarget)] : [])
    ];
    const statusParts = [
      filledFieldLabels.length ? `已填入：${compactLabelList(filledFieldLabels)}` : "",
      libraryLabels.length ? `已写入资料库：${compactLabelList(libraryLabels)}` : ""
    ].filter(Boolean);

    mutateActiveProject((project) => {
      const nextSharedFields = { ...project.sharedFields };
      const nextTemplateValues = {
        ...project.templateValues,
        [activeTemplateId]: { ...project.templateValues[activeTemplateId] }
      };
      const nextLibraryFields = { ...project.libraryFields };

      for (const block of blocks) {
        if (block.target.type === "shared") {
          nextSharedFields[block.target.key] = block.value;
        }
        if (block.target.type === "template") {
          nextTemplateValues[activeTemplateId][block.target.key] = block.value;
        }
        if (block.target.type === "library") {
          nextLibraryFields[block.target.key] = block.value;
        }
      }

      if (shouldStoreOutput && outputLibraryTarget) {
        nextLibraryFields[outputLibraryTarget] = source;
      }

      return {
        ...project,
        name: nextSharedFields.projectName || project.name,
        sharedFields: nextSharedFields,
        templateValues: nextTemplateValues,
        libraryFields: nextLibraryFields
      };
    }, `${statusParts.join("；")}。正在自动保存...`);
    setSmartPasteText("");
  }

  function updateLibraryField(key: ProjectLibraryKey, value: string) {
    mutateActiveProject(
      (project) => ({
        ...project,
        libraryFields: { ...project.libraryFields, [key]: value }
      }),
      "资料库已更新，正在自动保存..."
    );
  }

  function updateLibrarySelection(key: ProjectLibraryKey, selected: boolean) {
    mutateActiveProject(
      (project) => ({
        ...project,
        templateLibrarySelections: {
          ...project.templateLibrarySelections,
          [activeTemplateId]: {
            ...project.templateLibrarySelections[activeTemplateId],
            [key]: selected
          }
        }
      }),
      "引用设置已更新，正在自动保存..."
    );
  }

  async function copyLibraryField(key: ProjectLibraryKey) {
    if (!activeProject) return;
    const label = projectLibraryLabel(key);
    const value = activeProject.libraryFields[key] ?? "";
    if (!value.trim()) {
      setStatus(`资料库「${label}」为空，无法复制。`);
      return;
    }
    await navigator.clipboard.writeText(value);
    setStatus(`资料库「${label}」复制成功，已复制 ${value.length} 字符。`);
  }

  function updatePreference(next: Partial<NonNullable<PromptProject["uiPreferences"]>>) {
    mutateActiveProject((project) => ({
      ...project,
      uiPreferences: {
        density: project.uiPreferences?.density ?? "comfortable",
        motherRuleCollapsed: project.uiPreferences?.motherRuleCollapsed ?? true,
        ...next
      }
    }));
  }

  function switchProject(projectId: string) {
    if (!projectsState || projectId === projectsState.activeProjectId) return;
    updateState({ ...projectsState, activeProjectId: projectId });
    setStatus("已切换项目。");
  }

  function createProject() {
    if (!projectsState) return;
    const nextProject = createEmptyProject(`新项目 ${projectsState.projects.length + 1}`);
    updateState({ projects: [nextProject, ...projectsState.projects], activeProjectId: nextProject.id });
    setStatus("已新建项目，正在自动保存...");
  }

  function renameProject() {
    if (!activeProject) return;
    const renamed = window.prompt("输入新的项目名称：", fallbackProjectLabel(activeProject));
    if (renamed === null) return;
    const trimmedName = renamed.trim();
    mutateActiveProject(
      (project) => ({
        ...project,
        name: trimmedName,
        sharedFields: { ...project.sharedFields, projectName: trimmedName }
      }),
      "已修改项目名称，正在自动保存..."
    );
  }

  function deleteProject() {
    if (!projectsState || !activeProject) return;
    const ok = window.confirm(`确定删除项目《${fallbackProjectLabel(activeProject)}》吗？此操作会立刻写入本地存储。`);
    if (!ok) return;

    const remainingProjects = projectsState.projects.filter((project) => project.id !== activeProject.id);
    const nextProjects = remainingProjects.length > 0 ? remainingProjects : [createEmptyProject("新项目")];
    persistState({ projects: nextProjects, activeProjectId: nextProjects[0].id }, "项目已删除。");
  }

  function saveProjects() {
    if (!projectsState || !activeProject) return;
    const timestamp = isoNow();
    const nextProjects = projectsState.projects.map((project) =>
      project.id === activeProject.id ? { ...project, updatedAt: timestamp } : project
    );
    persistState({ ...projectsState, projects: nextProjects }, "项目已手动保存到本地。");
  }

  function clearCurrentForm() {
    if (!activeProject) return;
    const ok = window.confirm("确定清空当前模板可见字段吗？公共字段和本模板专属字段都会被清空。");
    if (!ok) return;

    const visibleFieldKeys = new Set(Object.values(fieldGroups).flat().map((field) => field.key));
    mutateActiveProject(
      (project) => ({
        ...project,
        name: visibleFieldKeys.has("projectName") ? "" : project.name,
        sharedFields: Object.fromEntries(
          SHARED_FIELDS.map((field) => [
            field.key,
            visibleFieldKeys.has(field.key) ? "" : project.sharedFields[field.key] ?? ""
          ])
        ),
        templateValues: {
          ...project.templateValues,
          [activeTemplateId]: Object.fromEntries(
            activeTemplate.fields.map((field) => [
              field.key,
              visibleFieldKeys.has(field.key) ? "" : project.templateValues[activeTemplateId][field.key] ?? ""
            ])
          )
        }
      }),
      "已清空当前表单，正在自动保存..."
    );
  }

  async function copyPrompt({ content, label }: { content: string; label: string }) {
    const source = content;
    if (!source.trim()) {
      setStatus("当前没有可复制的提示词。");
      return;
    }
    const warningCount = compiledResult.missingTemplateFields.length + compiledResult.missingLibraryReferences.length;
    if (warningCount > 0) {
      const sections = [
        compiledResult.missingTemplateFields.length
          ? `模板必填缺失：\n- ${compiledResult.missingTemplateFields.join("\n- ")}`
          : "",
        compiledResult.missingLibraryReferences.length
          ? `引用资料缺失：\n- ${compiledResult.missingLibraryReferences.join("\n- ")}`
          : ""
      ].filter(Boolean);
      const ok = window.confirm(`${sections.join("\n\n")}\n\n生成质量可能下降。仍然复制${label}吗？`);
      if (!ok) return;
    }

    await navigator.clipboard.writeText(source);
    setStatus(`${label}复制成功，已复制 ${source.length} 字符。`);
  }

  function generatePrompt() {
    if (!activeProject) return;
    setStatus(
      compiledResult.missingFields.length > 0
        ? `提示词已刷新，还差 ${compiledResult.missingTemplateFields.length} 个当前模板必填项。`
        : "提示词已生成，可直接复制。"
    );
  }

  function exportProject() {
    if (!activeProject) return;
    const filename = `${fallbackProjectLabel(activeProject) || "novel-project"}.json`;
    downloadTextFile(filename, JSON.stringify(buildExportPayload(activeProject), null, 2));
    setStatus("当前项目已导出为 JSON。");
  }

  async function importProject(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file || !projectsState) return;

    const text = await file.text();
    const imported = parseImportedProjectPayload(text);
    if (!imported.ok) {
      setStatus(imported.message);
      event.target.value = "";
      return;
    }

    updateState({ projects: [imported.project, ...projectsState.projects], activeProjectId: imported.project.id });
    setStatus("项目已导入，正在自动保存...");
    event.target.value = "";
  }

  function toggleFormSection(id: FormSectionId) {
    setOpenFormSections((current) => ({ ...current, [id]: !current[id] }));
  }

  function togglePreviewSection(id: PreviewSectionId) {
    setPreviewOpen((current) => ({ ...current, [id]: !current[id] }));
    if (id === "motherRule") {
      updatePreference({ motherRuleCollapsed: previewOpen.motherRule });
    }
  }

  const libraryReferences = activeTemplate.libraryReferences ?? [];
  const templateLibrarySelections =
    activeProject?.templateLibrarySelections[activeTemplateId] ?? ({} as Record<ProjectLibraryKey, boolean>);

  if (!hydrated || !projectsState || !activeProject) {
    return (
      <main className="min-h-screen bg-[var(--paper-bg)] text-[var(--ink)]">
        <div className="mx-auto flex min-h-screen max-w-[1600px] items-center justify-center px-6">
          <div className="rounded-lg border border-[var(--line)] bg-white/80 px-8 py-6 text-sm text-[var(--muted)] shadow-[0_20px_60px_rgba(42,33,20,0.08)]">
            正在加载提示词工作台...
          </div>
        </div>
      </main>
    );
  }

  const densityClass = isCompact ? "text-[13px]" : "text-sm";
  const panelClass = isCompact ? "rounded-lg p-3" : "rounded-xl p-4";
  const missingCount = compiledResult.missingTemplateFields.length;
  const missingLibraryCount = compiledResult.missingLibraryReferences.length;

  return (
    <main className={`min-h-screen bg-[var(--paper-bg)] text-[var(--ink)] ${densityClass}`}>
      <input ref={fileInputRef} type="file" accept="application/json,.json" className="hidden" onChange={importProject} />

      <div className={`mx-auto flex min-h-screen max-w-[1800px] flex-col gap-3 ${isCompact ? "px-3 py-3" : "px-5 py-5"}`}>
        <header className={`${panelClass} border border-[var(--line)] bg-[var(--panel)] shadow-[0_12px_32px_rgba(42,33,20,0.07)] backdrop-blur`}>
          <div className="flex flex-col gap-3 xl:flex-row xl:items-start xl:justify-between">
            <div>
              <h1 className="font-display text-2xl leading-tight">网文提示词工作台</h1>
              <p className="mt-1 max-w-3xl text-[13px] leading-5 text-[var(--muted)]">
                本模板必填项优先填写；项目资料库用于后期复用。{missingCount > 0 ? `还差 ${missingCount} 项即可生成完整提示词。` : "当前模板必填项已完整。"}
                {missingLibraryCount > 0 ? ` 引用资料缺 ${missingLibraryCount} 项。` : ""}
              </p>
            </div>

            <div className="grid gap-2 md:grid-cols-[minmax(220px,1fr)_auto] xl:min-w-[720px]">
              <select
                value={projectsState.activeProjectId}
                onChange={(event) => switchProject(event.target.value)}
                className="h-10 rounded-md border border-[var(--line)] bg-white px-3 text-sm outline-none focus:border-[var(--accent)]"
              >
                {projectsState.projects.map((project) => (
                  <option key={project.id} value={project.id}>{fallbackProjectLabel(project)}</option>
                ))}
              </select>
              <div className="flex flex-wrap gap-2">
                <button className="tool-button" onClick={createProject}>新建</button>
                <button className="tool-button" onClick={renameProject}>重命名</button>
                <button className="tool-button text-[var(--danger)]" onClick={deleteProject}>删除</button>
                <button className="tool-button tool-button-primary" onClick={saveProjects}>手动保存</button>
                <button className="tool-button" onClick={() => updatePreference({ density: isCompact ? "comfortable" : "compact" })}>
                  {isCompact ? "舒适模式" : "紧凑模式"}
                </button>
                <button className="tool-button" onClick={exportProject}>导出</button>
                <button className="tool-button" onClick={() => fileInputRef.current?.click()}>导入</button>
              </div>
            </div>
          </div>

          <FlowNavigation activeTemplateId={activeTemplateId} onSelect={setActiveTemplateId} />

          <div className="mt-3 flex flex-col gap-2 border-t border-[var(--line)] pt-3 text-[13px] text-[var(--muted)] md:flex-row md:items-center md:justify-between">
            <div className="flex flex-wrap gap-x-4 gap-y-1">
              <span>当前项目：{fallbackProjectLabel(activeProject)}</span>
              <span>模板：{activeTemplate.order} {activeTemplate.name}</span>
              <span>{hasUnsavedChanges ? "正在自动保存" : "本地存储已同步"}</span>
              <span>提示词：{compiledResult.prompt.length} 字符，长度 {promptLengthLabel(compiledResult.prompt.length)}</span>
            </div>
            <span>{status}</span>
          </div>
        </header>

        <section className="grid min-h-0 flex-1 gap-3 xl:grid-cols-[260px_minmax(0,1fr)_minmax(480px,560px)]">
          <TemplateSidebar
            project={activeProject}
            activeTemplateId={activeTemplateId}
            onSelect={setActiveTemplateId}
          />

          <section className={`${panelClass} border border-[var(--line)] bg-[var(--panel)] shadow-[0_12px_32px_rgba(42,33,20,0.07)]`}>
            <div className="mb-3 border-b border-[var(--line)] pb-3">
              <div className="flex flex-col gap-2 md:flex-row md:items-start md:justify-between">
                <div>
                  <h2 className="font-display text-xl">{activeTemplate.name}</h2>
                  <p className="mt-1 text-[13px] leading-5 text-[var(--muted)]">{activeTemplate.description}</p>
                  <p className="mt-1 text-[13px] leading-5 text-[var(--accent)]">什么时候用：{activeTemplate.whenToUse}</p>
                </div>
                <span className={`rounded-full px-3 py-1 text-xs ${missingCount ? "bg-[#f7e7df] text-[var(--danger)]" : "bg-[var(--soft-accent)] text-[var(--accent)]"}`}>
                  {missingCount ? `缺 ${missingCount} 项` : "必填完整"}
                </span>
              </div>
            </div>

            <SmartPastePanel
              value={smartPasteText}
              onChange={setSmartPasteText}
              onApply={applySmartPaste}
              onClear={() => setSmartPasteText("")}
              activeTemplateName={activeTemplate.name}
              isCompact={isCompact}
            />

            <div className="grid gap-3">
              <TemplateReferencePanel
                project={activeProject}
                activeTemplateId={activeTemplateId}
                templateReferences={libraryReferences}
                selections={templateLibrarySelections}
                onSelectionChange={updateLibrarySelection}
              />

              {SECTION_META.filter((section) => section.id !== "supplement").map((section) => {
                const fields = fieldGroups[section.id];
                if (!fields.length) return null;
                const sectionMissing = fields.filter((field) => missingSet.has(field.label)).length;
                return (
                  <CollapsiblePanel
                    key={section.id}
                    title={section.title}
                    open={openFormSections[section.id]}
                    onToggle={() => toggleFormSection(section.id)}
                    badge={sectionMissing ? `缺 ${sectionMissing}` : undefined}
                  >
                    <div className="grid gap-3 md:grid-cols-2">
                      {fields.map((field) => (
                        <FieldEditor
                          key={`${section.id}-${field.key}`}
                          field={field}
                          value={field.shared ? activeProject.sharedFields[field.key] ?? "" : activeProject.templateValues[activeTemplateId]?.[field.key] ?? ""}
                          missing={missingSet.has(field.label)}
                          satisfiedByLibrary={!field.shared && isFieldSatisfiedByLibrary(activeProject, activeTemplateId, field.key)}
                          libraryLabel={projectLibraryLabel(getLibraryAliasForField(field.key) ?? "worldBase")}
                          onChange={handleFieldChange}
                          isCompact={isCompact}
                        />
                      ))}
                    </div>
                  </CollapsiblePanel>
                );
              })}

              <ProjectLibraryPanel
                open={libraryOpen}
                onToggle={() => setLibraryOpen((value) => !value)}
                project={activeProject}
                templateReferences={libraryReferences}
                selections={templateLibrarySelections}
                openCards={openLibraryCards}
                onToggleCard={(key) => setOpenLibraryCards((current) => ({ ...current, [key]: !current[key] }))}
                onChange={updateLibraryField}
                onCopy={copyLibraryField}
                isCompact={isCompact}
              />

              {(() => {
                const section = SECTION_META.find((item) => item.id === "supplement");
                if (!section) return null;
                const fields = fieldGroups[section.id];
                if (!fields.length) return null;
                const sectionMissing = fields.filter((field) => missingSet.has(field.label)).length;
                return (
                  <CollapsiblePanel
                    key={section.id}
                    title={section.title}
                    open={openFormSections[section.id]}
                    onToggle={() => toggleFormSection(section.id)}
                    badge={sectionMissing ? `缺 ${sectionMissing}` : undefined}
                  >
                    <div className="grid gap-3 md:grid-cols-2">
                      {fields.map((field) => (
                        <FieldEditor
                          key={`${section.id}-${field.key}`}
                          field={field}
                          value={field.shared ? activeProject.sharedFields[field.key] ?? "" : activeProject.templateValues[activeTemplateId]?.[field.key] ?? ""}
                          missing={missingSet.has(field.label)}
                          satisfiedByLibrary={false}
                          libraryLabel=""
                          onChange={handleFieldChange}
                          isCompact={isCompact}
                        />
                      ))}
                    </div>
                  </CollapsiblePanel>
                );
              })()}
            </div>
          </section>

          <PromptPreview
            compiledResult={compiledResult}
            previewOpen={previewOpen}
            onToggle={togglePreviewSection}
            onCopyFull={() => copyPrompt({ content: compiledResult.prompt, label: "完整提示词" })}
            onCopyCompact={() => copyPrompt({ content: compiledResult.compactPrompt, label: "精简提示词" })}
            onOpenFull={() => setIsFullPreviewOpen(true)}
            isCompact={isCompact}
          />
        </section>

        <footer className={`${panelClass} border border-[var(--line)] bg-[var(--panel)] shadow-[0_12px_32px_rgba(42,33,20,0.07)]`}>
          <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
            <div className="text-[13px] leading-5 text-[var(--muted)]">
              自动保存开启。导入导出为单项目 JSON；复制时允许缺项，但会提示质量风险。
            </div>
            <div className="flex flex-wrap gap-2">
              <button className="tool-button tool-button-primary" onClick={generatePrompt}>生成提示词</button>
              <button className="tool-button" onClick={() => setIsFullPreviewOpen(true)}>全屏查看</button>
              <button className="tool-button" onClick={clearCurrentForm}>清空当前表单</button>
              <button className="tool-button" onClick={saveProjects}>手动保存</button>
            </div>
          </div>
        </footer>
      </div>

      {isFullPreviewOpen ? (
        <FullPreviewModal
          compiledResult={compiledResult}
          previewOpen={previewOpen}
          onToggle={togglePreviewSection}
          onCopyFull={() => copyPrompt({ content: compiledResult.prompt, label: "完整提示词" })}
          onCopyCompact={() => copyPrompt({ content: compiledResult.compactPrompt, label: "精简提示词" })}
          onClose={() => setIsFullPreviewOpen(false)}
        />
      ) : null}
    </main>
  );
}

function TemplateSidebar({
  project,
  activeTemplateId,
  onSelect
}: {
  project: PromptProject;
  activeTemplateId: TemplateId;
  onSelect: (templateId: TemplateId) => void;
}) {
  return (
    <aside className="rounded-xl border border-[var(--line)] bg-[var(--panel)] p-3 shadow-[0_12px_32px_rgba(42,33,20,0.07)]">
      <h2 className="mb-2 font-display text-lg">模板列表</h2>
      <div className="space-y-3">
        {TEMPLATE_GROUPS.map((group) => (
          <section key={group.stage}>
            <div className="mb-1 px-1 text-xs font-semibold text-[var(--accent)]">{group.label}</div>
            <div className="space-y-1.5">
              {TEMPLATE_DEFINITIONS.filter((template) => template.stage === group.stage).map((template) => {
                const compiled = compilePrompt(project, template.id);
                const missing = compiled.missingTemplateFields.length;
                const missingReferences = compiled.missingLibraryReferences.length;
                const active = template.id === activeTemplateId;
                return (
                  <button
                    key={template.id}
                    onClick={() => onSelect(template.id)}
                    className={[
                      "w-full rounded-md border px-3 py-2 text-left transition",
                      active
                        ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                        : "border-[var(--line)] bg-white/80 hover:border-[var(--accent)]"
                    ].join(" ")}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold">{template.order} {template.name}</span>
                      <span className="flex shrink-0 items-center gap-1">
                        <span className={`rounded-full px-2 py-0.5 text-[11px] ${active ? "bg-white/20 text-white" : missing ? "bg-[#f7e7df] text-[var(--danger)]" : "bg-[var(--soft-accent)] text-[var(--accent)]"}`}>
                          {missing ? `缺 ${missing}` : "完整"}
                        </span>
                        {missingReferences ? (
                          <span className={`rounded-full px-2 py-0.5 text-[11px] ${active ? "bg-white/15 text-white" : "bg-[#fff1d7] text-[#9a5a16]"}`}>
                            引用缺 {missingReferences}
                          </span>
                        ) : null}
                      </span>
                    </div>
                    <p className={`mt-1 text-xs leading-5 ${active ? "text-white/80" : "text-[var(--muted)]"}`}>{template.whenToUse}</p>
                  </button>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </aside>
  );
}

function FlowNavigation({
  activeTemplateId,
  onSelect
}: {
  activeTemplateId: TemplateId;
  onSelect: (templateId: TemplateId) => void;
}) {
  return (
    <nav className="mt-3 overflow-x-auto border-t border-[var(--line)] pt-3">
      <div className="flex min-w-max items-center gap-1.5">
        {FLOW_NAV.map((item, index) => {
          const active = item.id === activeTemplateId;
          return (
            <div key={item.id} className="flex items-center gap-1.5">
              {index > 0 ? <span className="text-xs text-[var(--muted)]">→</span> : null}
              <button
                type="button"
                onClick={() => onSelect(item.id)}
                className={[
                  "h-8 rounded-full border px-3 text-xs font-semibold transition whitespace-nowrap",
                  active
                    ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                    : "border-[var(--line)] bg-white/70 text-[var(--muted)] hover:border-[var(--accent)] hover:text-[var(--accent)]"
                ].join(" ")}
              >
                {item.label}
              </button>
            </div>
          );
        })}
      </div>
    </nav>
  );
}

function SmartPastePanel({
  value,
  onChange,
  onApply,
  onClear,
  activeTemplateName,
  isCompact
}: {
  value: string;
  onChange: (value: string) => void;
  onApply: () => void;
  onClear: () => void;
  activeTemplateName: string;
  isCompact: boolean;
}) {
  return (
    <section className="mb-3 rounded-lg border border-[var(--line)] bg-[#fffaf0]">
      <div className="flex flex-col gap-2 px-3 py-2 md:flex-row md:items-center md:justify-between">
        <div>
          <h3 className="font-semibold">智能粘贴识别</h3>
          <p className="mt-0.5 text-xs leading-5 text-[var(--muted)]">
            可整段粘贴“字段名：内容”，自动填入当前模板；也可粘贴 {activeTemplateName} 的完整结果，自动写入对应资料库。
          </p>
        </div>
        <div className="flex shrink-0 gap-2">
          <button type="button" className="tool-button tool-button-primary" onClick={onApply}>识别并填入</button>
          <button type="button" className="tool-button" onClick={onClear}>清空</button>
        </div>
      </div>
      <div className="border-t border-[var(--line)] p-3">
        <textarea
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={"例如：\n项目名称：黑石仙途\n类型方向：底层修仙 / 猎户 / 县城测根\n世界类型：底层修仙县域社会\n力量来源：灵根、灵气、资源和手续资格\n\n或直接粘贴刚生成的世界基础、世界运行底盘、主角定稿、核心能力定稿等完整文本。"}
          className={`${isCompact ? "min-h-20" : "min-h-28"} w-full rounded-md border border-[var(--line)] bg-white px-3 py-2 text-[13px] leading-5 outline-none focus:border-[var(--accent)]`}
        />
      </div>
    </section>
  );
}

function TemplateReferencePanel({
  project,
  activeTemplateId,
  templateReferences,
  selections,
  onSelectionChange
}: {
  project: PromptProject;
  activeTemplateId: TemplateId;
  templateReferences: NonNullable<(typeof TEMPLATE_DEFINITIONS)[number]["libraryReferences"]>;
  selections: Record<ProjectLibraryKey, boolean>;
  onSelectionChange: (key: ProjectLibraryKey, selected: boolean) => void;
}) {
  if (!templateReferences.length) return null;

  return (
    <section className="rounded-lg border border-[var(--line)] bg-white/70 p-3">
      <div className="mb-2 flex flex-col gap-1 md:flex-row md:items-center md:justify-between">
        <h3 className="font-semibold">本模板引用资料</h3>
        <span className="text-xs text-[var(--muted)]">资料库有内容不等于写入提示词，只勾选本次需要引用的资料。</span>
      </div>
      <div className="grid gap-2 md:grid-cols-2">
        {templateReferences.map((reference) => {
          const meta = PROJECT_LIBRARY_FIELDS.find((item) => item.key === reference.key);
          const selected = selections[reference.key] ?? false;
          const hasValue = Boolean(project.libraryFields[reference.key]?.trim());
          return (
            <label key={`${activeTemplateId}-${reference.key}`} className="flex items-center justify-between gap-3 rounded-md border border-[var(--line)] bg-white px-3 py-2 text-[13px]">
              <span className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={selected}
                  onChange={(event) => onSelectionChange(reference.key, event.target.checked)}
                />
                <span>{meta?.label ?? reference.key}</span>
              </span>
              <span className={hasValue ? "text-[var(--accent)]" : "text-[var(--danger)]"}>
                {hasValue ? "已填" : "未填"}
              </span>
            </label>
          );
        })}
      </div>
    </section>
  );
}

function CollapsiblePanel({
  title,
  badge,
  open,
  onToggle,
  children
}: {
  title: string;
  badge?: string;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-lg border border-[var(--line)] bg-white/70">
      <button type="button" onClick={onToggle} className="flex w-full items-center justify-between px-3 py-2 text-left">
        <span className="font-semibold">{open ? "▾" : "▸"} {title}</span>
        {badge ? <span className="rounded-full bg-[#f7e7df] px-2 py-0.5 text-xs text-[var(--danger)]">{badge}</span> : null}
      </button>
      {open ? <div className="border-t border-[var(--line)] p-3">{children}</div> : null}
    </section>
  );
}

function ProjectLibraryPanel({
  open,
  onToggle,
  project,
  templateReferences,
  selections,
  openCards,
  onToggleCard,
  onChange,
  onCopy,
  isCompact
}: {
  open: boolean;
  onToggle: () => void;
  project: PromptProject;
  templateReferences: NonNullable<(typeof TEMPLATE_DEFINITIONS)[number]["libraryReferences"]>;
  selections: Record<ProjectLibraryKey, boolean>;
  openCards: Record<ProjectLibraryKey, boolean>;
  onToggleCard: (key: ProjectLibraryKey) => void;
  onChange: (key: ProjectLibraryKey, value: string) => void;
  onCopy: (key: ProjectLibraryKey) => void;
  isCompact: boolean;
}) {
  const filled = PROJECT_LIBRARY_FIELDS.filter((field) => project.libraryFields[field.key]?.trim()).length;
  const referenceKeys = new Set(templateReferences.map((reference) => reference.key));
  return (
    <section className="mb-3 rounded-lg border border-[var(--line)] bg-[#fbf8f1]">
      <button type="button" onClick={onToggle} className="flex w-full items-center justify-between px-3 py-2 text-left">
        <span className="font-semibold">{open ? "▾" : "▸"} 项目资料库</span>
        <span className="text-xs text-[var(--muted)]">已填 {filled}/{PROJECT_LIBRARY_FIELDS.length}</span>
      </button>
      {open ? (
        <div className="space-y-3 border-t border-[var(--line)] p-3">
          <div className="grid gap-3 md:grid-cols-2">
          {PROJECT_LIBRARY_FIELDS.map((field) => (
            <article key={field.key} className="rounded-lg border border-[var(--line)] bg-white/80">
              <div className="flex items-center justify-between gap-3 px-3 py-2">
                <button type="button" onClick={() => onToggleCard(field.key)} className="min-w-0 flex-1 text-left">
                  <span className="font-semibold">{openCards[field.key] ? "▾" : "▸"} {field.label}</span>
                </button>
                <span className="flex shrink-0 items-center gap-1.5 text-[11px]">
                  <span className={`rounded-full px-2 py-0.5 ${project.libraryFields[field.key]?.trim() ? "bg-[var(--soft-accent)] text-[var(--accent)]" : "bg-[#f7e7df] text-[var(--danger)]"}`}>
                    {project.libraryFields[field.key]?.trim() ? "已填" : "未填"}
                  </span>
                  <span className="rounded-full border border-[var(--line)] px-2 py-0.5 text-[var(--muted)]">
                    {(project.libraryFields[field.key] ?? "").length} 字符
                  </span>
                  {referenceKeys.has(field.key) ? (
                    <span className={`rounded-full px-2 py-0.5 ${selections[field.key] ? "bg-[#fff1d7] text-[#9a5a16]" : "bg-[#f3eee5] text-[var(--muted)]"}`}>
                      {selections[field.key] ? "本模板引用" : "可引用"}
                    </span>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => onCopy(field.key)}
                    className="rounded-full border border-[var(--line)] bg-white px-2 py-0.5 text-[11px] text-[var(--muted)] hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-45"
                    disabled={!project.libraryFields[field.key]?.trim()}
                  >
                    复制
                  </button>
                </span>
              </div>
              {openCards[field.key] ? (
                <div className="border-t border-[var(--line)] p-3">
                  <textarea
                    value={project.libraryFields[field.key] ?? ""}
                    onChange={(event) => onChange(field.key, event.target.value)}
                    placeholder={field.placeholder}
                    className={`${isCompact ? "min-h-24" : "min-h-32"} w-full rounded-md border border-[var(--line)] bg-white px-3 py-2 text-[13px] leading-5 outline-none focus:border-[var(--accent)]`}
                  />
                </div>
              ) : null}
            </article>
          ))}
          </div>
        </div>
      ) : null}
    </section>
  );
}

function FieldEditor({
  field,
  value,
  missing,
  satisfiedByLibrary,
  libraryLabel,
  onChange,
  isCompact
}: {
  field: TemplateField;
  value: string;
  missing: boolean;
  satisfiedByLibrary: boolean;
  libraryLabel: string;
  onChange: (field: TemplateField, value: string) => void;
  isCompact: boolean;
}) {
  const wrapperClass = field.inputType === "textarea" ? "md:col-span-2" : "";
  const inputClass = [
    "w-full rounded-md border bg-white px-3 py-2 text-[13px] outline-none focus:border-[var(--accent)]",
    missing ? "border-[var(--danger)] bg-[#fff7f3]" : "border-[var(--line)]"
  ].join(" ");

  return (
    <label className={`block space-y-1 ${wrapperClass}`}>
      <span className={`flex items-center justify-between gap-3 text-[13px] font-semibold ${missing ? "text-[var(--danger)]" : "text-[var(--ink)]"}`}>
        <span>{field.label}</span>
        <span className="flex items-center gap-1.5">
          {satisfiedByLibrary && !value.trim() ? (
            <span className="rounded-full border border-[#f0d49a] bg-[#fff1d7] px-2 py-0.5 text-[11px] text-[#9a5a16]">
              由{libraryLabel}满足
            </span>
          ) : null}
          {field.shared ? <span className="rounded-full border border-[var(--line)] px-2 py-0.5 text-[11px] text-[var(--muted)]">共享</span> : null}
          <span className={`rounded-full border px-2 py-0.5 text-[11px] ${field.required === false ? "border-[var(--line)] text-[var(--muted)]" : "border-[var(--accent-soft)] bg-[var(--soft-accent)] text-[var(--accent)]"}`}>
            {field.required === false ? "选填" : "必填"}
          </span>
        </span>
      </span>
      {satisfiedByLibrary && !value.trim() ? (
        <details className="rounded-md border border-[#f0d49a] bg-[#fffaf0] px-3 py-2 text-[13px] text-[#7a4a13]">
          <summary className="cursor-pointer font-semibold">已由项目资料库「{libraryLabel}」引用满足；如需手动覆盖，点击展开填写。</summary>
          <textarea
            value={value}
            onChange={(event) => onChange(field, event.target.value)}
            placeholder={field.placeholder}
            className={`${inputClass} mt-2 ${isCompact ? "min-h-20" : "min-h-28"} leading-5`}
          />
        </details>
      ) : field.inputType === "textarea" ? (
        <textarea
          value={value}
          onChange={(event) => onChange(field, event.target.value)}
          placeholder={field.placeholder}
          className={`${inputClass} ${isCompact ? "min-h-20" : "min-h-28"} leading-5`}
        />
      ) : (
        <input
          value={value}
          onChange={(event) => onChange(field, event.target.value)}
          placeholder={field.placeholder}
          className={`${inputClass} h-10`}
        />
      )}
    </label>
  );
}

function PromptPreview({
  compiledResult,
  previewOpen,
  onToggle,
  onCopyFull,
  onCopyCompact,
  onOpenFull,
  isCompact
}: {
  compiledResult: ReturnType<typeof compilePrompt>;
  previewOpen: Record<PreviewSectionId, boolean>;
  onToggle: (id: PreviewSectionId) => void;
  onCopyFull: () => void;
  onCopyCompact: () => void;
  onOpenFull: () => void;
  isCompact: boolean;
}) {
  return (
    <aside className="rounded-xl border border-[var(--line)] bg-[var(--panel)] p-3 shadow-[0_12px_32px_rgba(42,33,20,0.07)]">
      <div className="mb-3 flex flex-col gap-2 border-b border-[var(--line)] pb-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="font-display text-xl">完整提示词预览</h2>
            <p className="mt-1 text-[13px] text-[var(--muted)]">
              {compiledResult.prompt.length} 字符，长度 {promptLengthLabel(compiledResult.prompt.length)}
            </p>
          </div>
          <span className={`rounded-full px-2 py-1 text-xs ${compiledResult.missingFields.length ? "bg-[#f7e7df] text-[var(--danger)]" : "bg-[var(--soft-accent)] text-[var(--accent)]"}`}>
            {compiledResult.missingFields.length ? `缺 ${compiledResult.missingFields.length}` : "完整"}
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="tool-button tool-button-primary" onClick={onCopyFull}>复制完整提示词</button>
          <button className="tool-button" onClick={onCopyCompact}>复制精简提示词</button>
          <button className="tool-button" onClick={onOpenFull}>全屏预览</button>
          <button className="tool-button" onClick={() => onToggle("motherRule")}>
            {previewOpen.motherRule ? "折叠母规则" : "展开母规则"}
          </button>
        </div>
        <p className="text-xs leading-5 text-[var(--muted)]">
          精简提示词不包含项目母规则，适合连续对话中使用；新对话或关键阶段建议使用完整提示词。
        </p>
      </div>
      <div className={`${isCompact ? "h-[58vh]" : "h-[64vh]"} space-y-2 overflow-auto pr-1`}>
        <PreviewSections compiledResult={compiledResult} previewOpen={previewOpen} onToggle={onToggle} />
      </div>
    </aside>
  );
}

function PreviewSections({
  compiledResult,
  previewOpen,
  onToggle
}: {
  compiledResult: ReturnType<typeof compilePrompt>;
  previewOpen: Record<PreviewSectionId, boolean>;
  onToggle: (id: PreviewSectionId) => void;
}) {
  const sections: Array<{ id: PreviewSectionId; title: string; content: string }> = [
    { id: "motherRule", title: "项目母规则", content: compiledResult.sections.motherRule },
    { id: "task", title: "本次任务", content: compiledResult.sections.task },
    { id: "projectInfo", title: "项目基础信息", content: compiledResult.sections.projectInfo },
    { id: "libraryReferences", title: "引用项目资料", content: compiledResult.sections.libraryReferences || "（未勾选资料，或已勾选资料为空）" },
    { id: "templateInputs", title: "输入内容", content: compiledResult.sections.templateInputs },
    { id: "outputFormat", title: "输出格式", content: compiledResult.sections.outputFormat },
    { id: "requirements", title: "额外要求", content: compiledResult.sections.requirements }
  ];

  return (
    <>
      {sections.map((section) => (
        <section key={section.id} className="rounded-lg border border-[var(--line)] bg-[#f8f4ec]">
          <button type="button" onClick={() => onToggle(section.id)} className="flex w-full items-center justify-between px-3 py-2 text-left">
            <span className="font-semibold">{previewOpen[section.id] ? "▾" : "▸"} {section.title}</span>
            <span className="text-xs text-[var(--muted)]">{section.content.length} 字符</span>
          </button>
          {previewOpen[section.id] ? (
            <pre className="max-h-[38vh] overflow-auto border-t border-[var(--line)] px-3 py-2 font-mono text-[12px] leading-5 whitespace-pre-wrap break-words text-[#2d2419]">
              {section.content}
            </pre>
          ) : null}
        </section>
      ))}
    </>
  );
}

function FullPreviewModal({
  compiledResult,
  previewOpen,
  onToggle,
  onCopyFull,
  onCopyCompact,
  onClose
}: {
  compiledResult: ReturnType<typeof compilePrompt>;
  previewOpen: Record<PreviewSectionId, boolean>;
  onToggle: (id: PreviewSectionId) => void;
  onCopyFull: () => void;
  onCopyCompact: () => void;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 bg-black/40 p-4">
      <div className="mx-auto flex h-full max-w-6xl flex-col rounded-xl border border-[var(--line)] bg-[var(--paper-bg)] shadow-2xl">
        <header className="flex items-center justify-between gap-3 border-b border-[var(--line)] p-4">
          <div>
            <h2 className="font-display text-xl">全屏提示词预览</h2>
            <p className="text-[13px] text-[var(--muted)]">
              完整 {compiledResult.prompt.length} 字符；精简 {compiledResult.compactPrompt.length} 字符。
              精简提示词不包含项目母规则，适合连续对话中使用。
            </p>
          </div>
          <div className="flex gap-2">
            <button className="tool-button tool-button-primary" onClick={onCopyFull}>复制完整提示词</button>
            <button className="tool-button" onClick={onCopyCompact}>复制精简提示词</button>
            <button className="tool-button" onClick={onClose}>关闭</button>
          </div>
        </header>
        <div className="flex-1 space-y-2 overflow-auto p-4">
          <PreviewSections compiledResult={compiledResult} previewOpen={previewOpen} onToggle={onToggle} />
        </div>
      </div>
    </div>
  );
}
