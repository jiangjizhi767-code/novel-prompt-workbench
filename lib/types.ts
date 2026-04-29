export type TemplateId =
  | "worldBaseGenerate"
  | "worldRuntimeFoundationGenerate"
  | "worldFoundationReview"
  | "protagonistFinalize"
  | "coreAbilityFinalize"
  | "volumeOnePlan"
  | "outline30"
  | "dailyThreeChapterPlan"
  | "singleChapterDraft"
  | "chapterReview"
  | "entityAdditionCheck"
  | "problemChapterRewrite";

export type SharedFieldKey =
  | "projectName"
  | "genreDirection"
  | "targetPlatform"
  | "targetWordCount"
  | "targetUpdateRate"
  | "globalForbidden"
  | "taskSupplement";

export type ProjectLibraryKey =
  | "worldBase"
  | "worldRuntimeFoundation"
  | "protagonistProfile"
  | "coreAbilityProfile"
  | "volumeOnePlan"
  | "outline30"
  | "currentVolumeGoal"
  | "recentTenChapterSummary"
  | "currentResources"
  | "currentRelationships"
  | "currentForeshadowing"
  | "projectForbidden";

export type InputType = "text" | "textarea";
export type TemplateStage = "projectSetup" | "planning" | "drafting";
export type TemplateFieldSection = "core" | "content" | "forbidden" | "supplement";
export type DensityMode = "comfortable" | "compact";

export type TemplateField = {
  key: string;
  label: string;
  inputType: InputType;
  placeholder: string;
  shared?: boolean;
  required?: boolean;
  section?: TemplateFieldSection;
};

export type TemplateDefinition = {
  id: TemplateId;
  order: string;
  name: string;
  description: string;
  stage: TemplateStage;
  whenToUse: string;
  specificInputTitle: string;
  fields: TemplateField[];
  libraryReferences?: Array<{ key: ProjectLibraryKey; defaultSelected: boolean }>;
  promptSections: {
    task: string;
    outputFormat: string;
    requirements?: string;
  };
};

export type PromptProject = {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  sharedFields: Record<string, string>;
  templateValues: Record<TemplateId, Record<string, string>>;
  libraryFields: Record<ProjectLibraryKey, string>;
  templateLibrarySelections: Record<TemplateId, Record<ProjectLibraryKey, boolean>>;
  uiPreferences?: {
    density: DensityMode;
    motherRuleCollapsed: boolean;
  };
};

export type ExportPayload = {
  schemaVersion: "v1";
  project: PromptProject;
};

export type CompileResult = {
  prompt: string;
  compactPrompt: string;
  missingFields: string[];
  missingTemplateFields: string[];
  missingLibraryReferences: string[];
  sections: {
    motherRule: string;
    task: string;
    projectInfo: string;
    libraryReferences: string;
    templateInputs: string;
    outputFormat: string;
    requirements: string;
  };
};
