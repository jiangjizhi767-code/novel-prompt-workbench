import type {
  CompileResult,
  ProjectLibraryKey,
  PromptProject,
  SharedFieldKey,
  TemplateDefinition,
  TemplateField,
  TemplateId
} from "./types";

export const STORAGE_PROJECTS_KEY = "novel-prompt-assembler.projects";
export const STORAGE_ACTIVE_PROJECT_KEY = "novel-prompt-assembler.activeProjectId";

export const MOTHER_RULE = `你是一个“长期连载网文项目提示词执行引擎”。

你的任务不是自由创作小说，而是严格按照用户指定的步骤，生成、审查、重写长期连载网文项目所需的结构化内容。

你必须遵守：一模块一职责。不越界。不混杂。不提前生成后续内容。如无必要，勿增实体。

========================
【项目母规则】
========================

你正在参与一个长期连载网文项目。

总原则：

1. 不追求强行爆点。
2. 不追求空泛爽点。
3. 每一步都必须服务于长期连载。
4. 每章必须有具体压力、具体行动、具体变化。
5. 人物不能替作者解释设定。
6. 主角不能主动暴露核心秘密。
7. 金手指只能暴露结果，不能一次性暴露完整机制。
8. 每章结尾必须留下下一步行动理由。
9. 每章必须有生活落点。
10. 如无必要，勿增实体。

六项基础能力：

1. 可追：平稳内容也要有小目标、小收益、小风险、小变化。
2. 可推：每几章都要有一个进度逼近兑现。
3. 可跟：主角必须有稳定反应、具体欲望和行动边界。
4. 可产：世界不是背景，生态位必须能产出任务、风险、交易和关系。
5. 可续：长篇不能只换地图，早期关键词要在后期升级。
6. 可信：每章必须有生活落点，故事要像有人住过、吃过、欠过、怕过、传过闲话。

禁止：

1. 不要让人物替作者解释世界观。
2. 不要用旁白总结人物很聪明。
3. 不要为了爽点让人物降智。
4. 不要无意义增加设定、人物、势力、道具。
5. 不要主动暴露主角核心秘密。
6. 不要用抽象词代替具体压力。
7. 不要把所有文本都写成账本、面板、嘴贫、宏大世界或民俗方言。

结构边界：

1. 世界观只允许在【01 世界基础生成】中生成和修改。
2. 世界运行逻辑只允许在【02 世界运行底盘生成】中生成和修改。
3. 主角只允许在【04 主角定稿】中定型。
4. 核心能力只允许在【05 核心能力定稿】中定型。
5. 第一卷只允许在【06 第一卷策划】中确定。
6. 后续模板只能调用已有设定，不得重新发明世界。
7. 不得生成第二套世界规则。
8. 不得新增独立修炼体系。
9. 新增人物、地点、势力、道具、规则时，必须说明必要性。
10. 如无必要，勿增实体。`;

export const SHARED_FIELDS: TemplateField[] = [
  field("projectName", "项目名称", "text", "例如：黑石仙途", true, "core", true),
  field("genreDirection", "类型方向", "textarea", "例如：底层修仙 / 猎户 / 县城测根 / 稳健成长", true, "core", true),
  field("targetPlatform", "目标平台", "text", "例如：起点男频", true, "core", true),
  field("targetWordCount", "目标字数", "text", "例如：250万", true, "core", true),
  field("targetUpdateRate", "目标更新量", "text", "例如：日更三章，每章4000字", false, "core", true),
  field("globalForbidden", "禁止事项", "textarea", "项目长期禁止事项。", false, "forbidden", true),
  field("taskSupplement", "本次任务补充", "textarea", "本次任务临时补充。", false, "supplement", true)
];

export const PROJECT_LIBRARY_FIELDS: Array<{ key: ProjectLibraryKey; label: string; placeholder: string }> = [
  { key: "worldBase", label: "世界基础", placeholder: "保存 01 世界基础生成的最终结果。" },
  { key: "worldRuntimeFoundation", label: "世界运行底盘", placeholder: "保存 02 世界运行底盘生成的最终结果。" },
  { key: "protagonistProfile", label: "主角定稿", placeholder: "保存主角行动说明书。" },
  { key: "coreAbilityProfile", label: "核心能力定稿", placeholder: "保存核心能力规则、限制、代价和暴露风险。" },
  { key: "volumeOnePlan", label: "第一卷策划", placeholder: "保存第一卷主压力、目标、事件链和卷末变化。" },
  { key: "outline30", label: "前30章细纲", placeholder: "保存开书前30章施工图。" },
  { key: "currentVolumeGoal", label: "当前卷目标", placeholder: "保存当前卷正在推进的具体目标。" },
  { key: "recentTenChapterSummary", label: "最近10章摘要", placeholder: "保存最近10章关键事实和状态变化。" },
  { key: "currentResources", label: "当前资源状态", placeholder: "保存主角钱、物、资格、人情、能力使用等状态。" },
  { key: "currentRelationships", label: "当前人物关系", placeholder: "保存关键人物对主角的态度、利益和冲突。" },
  { key: "currentForeshadowing", label: "当前伏笔", placeholder: "保存仍在生效的伏笔、风险和承诺。" },
  { key: "projectForbidden", label: "禁止事项", placeholder: "保存项目长期禁止事项和容易跑偏点。" }
];

function field(
  key: string,
  label: string,
  inputType: "text" | "textarea",
  placeholder: string,
  required = true,
  section: TemplateField["section"] = "core",
  shared = false
): TemplateField {
  return { key, label, inputType, placeholder, required, section, shared };
}

function template(input: TemplateDefinition): TemplateDefinition {
  return input;
}

const req = `【最终执行要求】

1. 每次只处理一个步骤。
2. 识别当前步骤，调用对应模板。
3. 严格按该模板输出。
4. 不输出模板之外的说明。
5. 不跨步骤生成。
6. 不替用户补全关键设定。
7. 不混杂世界观、主角、能力、卷纲、正文、审稿职责。
8. 如无必要，勿增实体。`;

export const TEMPLATE_DEFINITIONS: TemplateDefinition[] = [
  template({
    id: "worldBaseGenerate",
    order: "01",
    name: "世界基础生成",
    description: "生成世界构成、世界观感知、成长体系样式和基础常识。",
    stage: "projectSetup",
    whenToUse: "新项目第一步使用，只负责世界基础，不写剧情和主角线。",
    specificInputTitle: "【世界基础输入】",
    fields: [
      field("worldType", "世界类型", "text", "例如：底层修仙 / 民俗武道 / 异世县城"),
      field("powerSource", "力量来源", "textarea", "力量从何而来。"),
      field("growthPath", "成长路径", "textarea", "普通人如何成长。"),
      field("powerAcquisition", "力量获取方式", "textarea", "力量如何获得。"),
      field("resourceCirculation", "资源流通方式", "textarea", "资源如何流通。"),
      field("worldHierarchy", "世界层级结构", "textarea", "底层、中层、高层如何区分。"),
      field("coreConflictSource", "核心冲突来源", "textarea", "世界长期冲突来自哪里。"),
      field("lifeTextureRequirement", "生活质地要求", "textarea", "希望保留哪些生活、价格、手续、人情细节。", false, "supplement"),
      field("elementsToAvoid", "不想要的元素", "textarea", "不想出现的世界设定方向。", false, "forbidden"),
      field("supplementaryNotes", "补充说明", "textarea", "其他补充。", false, "supplement")
    ],
    promptSections: {
      task: `【步骤】\n01 世界基础生成\n\n【职责】\n生成世界基础。本步骤只负责世界构成、世界观感知、修炼 / 成长体系样式、世界运行基础常识。\n\n【本步骤不负责】\n不写剧情；不写主角成长线；不写卷纲；不写大量势力、人物、地名、法宝、秘境；不写百科式世界观；不提前设计后续卷内容。`,
      outputFormat: `【输出格式】\n\n一、世界一句话\n用一句话说明这个世界的核心质感。\n\n二、世界构成\n包括：世界类型、力量来源、成长路径、力量获取方式、资源流通方式、世界层级结构、核心冲突来源。\n\n三、修炼 / 成长体系样式\n只写体系样式，不写完整境界表。包括：普通人如何接触力量、成长依靠什么、成长限制、力量为什么不能滥用、底层人物为什么难以上升。\n\n四、世界观感知\n只写生活中能感受到的世界，不写百科。包括：普通人怎么看世界、底层人最怕什么、有权有力者掌握什么、日常压力、常识、禁忌。\n\n五、故事可产事结构\n说明这个世界为什么能长期产生任务、风险、交易、人情、欠债、冲突、小收益。\n\n六、禁止新增方向\n列出后续所有模板不得随意新增或改动的世界规则。`,
      requirements: req
    }
  }),
  template({
    id: "worldRuntimeFoundationGenerate",
    order: "02",
    name: "世界运行底盘生成",
    description: "基于世界基础生成能持续产事的运行底盘。",
    stage: "projectSetup",
    whenToUse: "世界基础确定后使用，用于回答这个世界如何持续产生故事。",
    specificInputTitle: "【世界运行底盘输入】",
    libraryReferences: [{ key: "worldBase", defaultSelected: true }],
    fields: [
      field("protagonistRoughIdentity", "主角大概身份", "text", "例如：山脚猎户之子 / 县城药铺杂役"),
      field("coreSellingPoint", "核心卖点", "textarea", "这本书持续可看的核心。"),
      field("elementsToKeep", "希望保留的元素", "textarea", "希望保留的底层质感、场景、关系。", false, "content"),
      field("elementsToAvoid", "不想要的元素", "textarea", "不想出现的内容。", false, "forbidden"),
      field("stylePreference", "风格倾向", "textarea", "例如：克制、具体、稳健。", false, "supplement"),
      field("realityTexture", "现实质地要求", "textarea", "价格、手续、生活流程、人情往来等。", false, "supplement"),
      field("supplementaryNotes", "补充说明", "textarea", "其他补充。", false, "supplement")
    ],
    promptSections: {
      task: `【步骤】\n02 世界运行底盘生成\n\n【职责】\n基于【世界基础】生成【世界运行底盘】，回答这个世界如何持续产出故事。\n\n【本步骤不负责】\n不重新创造世界观；不新增世界类型；不新增独立修炼体系；不扩写百科设定；不设计具体卷纲；不写正文。`,
      outputFormat: `【输出格式】\n\n一、世界运行一句话\n说明这个世界如何持续给主角制造压力、机会和代价。\n\n二、主角初始生态位\n包括：主角位置、缺什么、怕什么、能接触什么、暂时接触不到什么。\n\n三、初始压力\n必须具体，不写“变强”“复仇”“求生”这种空话。\n\n四、资源体系\n只写与故事推进有关的基础资源、稀缺资源、获取方式、流通阻碍、冲突。\n\n五、权力体系\n只写主角早期能接触到的权力层级，不提前铺开宏大势力图。\n\n六、上升通道\n说明底层人物如何一步步往上走，必须有门槛、代价和风险。\n\n七、风险来源\n列出能反复产事的风险来源，不写一次性大危机。\n\n八、可复用场景\n列出能反复使用的生活 / 交易 / 冲突场景。\n\n九、核心秘密\n说明主角或世界中暂时不能暴露的秘密，只写秘密作用，不完整揭底。\n\n十、长期主线\n只写长期方向，不写具体剧情。\n\n十一、禁止事项\n列出后续写作中最容易跑偏的地方。`,
      requirements: req
    }
  }),
  template({
    id: "worldFoundationReview",
    order: "03",
    name: "世界底盘审查",
    description: "审查世界基础和世界运行底盘能否支撑长期连载。",
    stage: "projectSetup",
    whenToUse: "世界基础和运行底盘都完成后使用，不润色不重写。",
    specificInputTitle: "【世界底盘审查输入】",
    libraryReferences: [
      { key: "worldBase", defaultSelected: true },
      { key: "worldRuntimeFoundation", defaultSelected: true }
    ],
    fields: [field("reviewConcern", "我担心的问题", "textarea", "写清最担心的风险。", false, "supplement")],
    promptSections: {
      task: `【步骤】\n03 世界底盘审查\n\n【职责】\n审查【世界基础】和【世界运行底盘】能否支撑长期连载。本步骤不是润色，不是夸奖，不负责重写。`,
      outputFormat: `【输出格式】\n\n一、总体判断\n明确回答：能不能支撑长期连载、最大稳定点、最大风险。\n\n二、世界基础审查\n检查世界构成、成长体系、是否百科化、生活质地、是否新增不必要实体。\n\n三、世界运行底盘审查\n检查是否持续产出任务、风险、交易、人物关系，并支撑主角上升。\n\n四、六项基础能力审查\n分别审查：可追、可推、可跟、可产、可续、可信。\n\n五、需要删除的内容\n只列多余、重复、混杂、不可控的设定。\n\n六、需要补强的内容\n只列影响长期连载的缺口。\n\n七、最终修改建议\n给出最小修改方案，不推翻重做，不大幅扩写世界观。`,
      requirements: req
    }
  }),
  template({
    id: "protagonistFinalize",
    order: "04",
    name: "主角定稿",
    description: "生成主角行动说明书，只负责主角。",
    stage: "projectSetup",
    whenToUse: "世界基础和运行底盘稳定后使用。",
    specificInputTitle: "【主角定稿输入】",
    libraryReferences: [
      { key: "worldBase", defaultSelected: true },
      { key: "worldRuntimeFoundation", defaultSelected: true }
    ],
    fields: [
      field("protagonistName", "主角姓名", "text", "例如：陈砚"),
      field("age", "年龄", "text", "例如：16"),
      field("initialIdentity", "初始身份", "text", "主角开局身份。"),
      field("corePressure", "核心压力", "textarea", "必须具体。"),
      field("coreDesire", "核心欲望", "textarea", "必须具体，不写空话。"),
      field("coreSecret", "核心秘密", "textarea", "不能主动暴露的秘密。"),
      field("personalityTendency", "性格倾向", "textarea", "用行动倾向描述。"),
      field("desiredArchetype", "希望他像什么类型的人", "textarea", "希望的人物行动风格。", false, "supplement"),
      field("undesiredArchetype", "不希望他像什么类型的人", "textarea", "避免的人物类型。", false, "forbidden"),
      field("supplementaryNotes", "补充说明", "textarea", "其他补充。", false, "supplement")
    ],
    promptSections: {
      task: `【步骤】\n04 主角定稿\n\n【职责】\n生成主角行动说明书。本步骤只负责主角，不重新解释世界观，不新增修炼体系，不设计卷纲，不安排后期全部命运，不新增无关人物关系。`,
      outputFormat: `【输出格式】\n\n一、主角一句话\n一句话说明主角是谁、缺什么、想要什么、怕什么。\n\n二、主角初始状态\n包括身份、处境、资源、关系、当前压力。\n\n三、核心欲望\n必须具体，不写“变强”“活下去”。\n\n四、稳定反应\n说明他遇到被压迫、机会、风险、试探、秘密、选择时怎么反应。\n\n五、行动模式\n说明解决问题的常用方式，必须落到具体行动。\n\n六、行动边界\n说明不会做什么，包括道德边界、风险边界、暴露边界。\n\n七、人物缺陷\n缺陷必须能制造具体麻烦。\n\n八、成长方向\n只写第一阶段到中期，不写终局。\n\n九、和世界的关系\n说明主角如何被世界限制，又如何利用规则上升。\n\n十、对白与行为风格\n写他说话、做事、回避风险的方式。\n\n十一、禁止事项\n列出写这个主角时不能犯的错误。`,
      requirements: req
    }
  }),
  template({
    id: "coreAbilityFinalize",
    order: "05",
    name: "核心能力定稿",
    description: "生成主角核心能力定稿，只负责核心能力。",
    stage: "projectSetup",
    whenToUse: "主角定稿后使用，固定能力边界。",
    specificInputTitle: "【核心能力定稿输入】",
    libraryReferences: [
      { key: "worldBase", defaultSelected: true },
      { key: "worldRuntimeFoundation", defaultSelected: true },
      { key: "protagonistProfile", defaultSelected: true }
    ],
    fields: [
      field("coreAbilityIdea", "核心能力想法", "textarea", "能力是什么。"),
      field("abilityVisibleResult", "能力外显结果", "textarea", "别人能看到的结果。"),
      field("hiddenMechanism", "隐藏机制", "textarea", "作者内部机制。"),
      field("abilityLimits", "限制", "textarea", "不能滥用的限制。"),
      field("abilityCost", "代价", "textarea", "时间、资源、身体、关系成本。"),
      field("exposureRisk", "暴露风险", "textarea", "暴露后风险。"),
      field("desiredAbilityTrajectory", "希望能力走向", "textarea", "能力长期反哺方向。", false, "supplement"),
      field("undesiredAbilityTrajectory", "不希望能力变成什么", "textarea", "避免变万能外挂。", false, "forbidden")
    ],
    promptSections: {
      task: `【步骤】\n05 核心能力定稿\n\n【职责】\n生成主角核心能力定稿。本步骤只负责核心能力，不新增独立世界观，不改变世界基础，不改变主角定稿，不一次性暴露完整机制，不写成万能外挂。`,
      outputFormat: `【输出格式】\n\n一、能力一句话\n说明能力能带来什么结果，以及为什么不能滥用。\n\n二、能力初始表现\n只写第一阶段能表现出来的东西。\n\n三、外显结果\n别人能看到什么、主角能确认什么、哪些暂时不能确认。\n\n四、隐藏机制\n只写给作者看的内部机制，正文不得一次性暴露。\n\n五、阶段解锁\n初期、第一卷中段、第一卷后段、第二卷入口。每阶段只写能力使用方式，不写大段设定。\n\n六、能力成本\n时间、资源、身体 / 精神 / 关系、暴露成本。\n\n七、能力风险\n说明能力为什么会带来麻烦。\n\n八、反哺结构\n说明能力如何推动主角行动、资源获取、人物关系、风险升级、长期主线。\n\n九、第一卷使用方式\n只写第一卷可用范围，不提前开太大。\n\n十、禁止事项\n列出能力写作不能犯的错误。`,
      requirements: req
    }
  }),
  template({
    id: "volumeOnePlan",
    order: "06",
    name: "第一卷策划",
    description: "生成第一卷策划，只负责把书启动。",
    stage: "planning",
    whenToUse: "世界、主角、能力定稿后使用。",
    specificInputTitle: "【第一卷策划输入】",
    libraryReferences: [
      { key: "worldBase", defaultSelected: true },
      { key: "worldRuntimeFoundation", defaultSelected: true },
      { key: "protagonistProfile", defaultSelected: true },
      { key: "coreAbilityProfile", defaultSelected: true }
    ],
    fields: [
      field("volumeWordTarget", "第一卷预计字数", "text", "例如：30万"),
      field("volumeGoal", "希望第一卷完成什么", "textarea", "第一卷必须启动和兑现的内容。"),
      field("volumeAvoid", "不希望第一卷出现什么", "textarea", "避免提前出现的内容。", false, "forbidden"),
      field("supplementaryNotes", "补充说明", "textarea", "其他补充。", false, "supplement")
    ],
    promptSections: {
      task: `【步骤】\n06 第一卷策划\n\n【职责】\n生成第一卷策划。第一卷只负责把书启动，不展示完整世界，不解释全部修炼体系，不提前放出大地图，不新增不必要实体，不安排长期终局。`,
      outputFormat: `【输出格式】\n\n一、第一卷一句话\n说明本卷主压力、主目标和卷末变化。\n\n二、卷名\n给出一个朴素、准确、不装腔的卷名。\n\n三、本卷主压力\n必须具体，必须持续压迫主角行动。\n\n四、本卷主目标\n主角在本卷要完成的具体目标。\n\n五、本卷主场景\n只列本卷反复使用的核心场景，不铺大地图。\n\n六、本卷主要人物\n只列必要人物，每人说明身份、与主角关系、制造什么压力或机会、是否必须存在。\n\n七、本卷核心能力使用\n说明能力在本卷如何逐步兑现，不得过快暴露机制。\n\n八、本卷事件链\n开局压力、第一次行动、第一次收益、第一次代价、压力升级、关键选择、卷末兑现、下一卷入口。\n\n九、本卷收益\n资源、身份、关系、信息、能力熟练度。\n\n十、本卷代价\n必须具体，不能只有“更危险了”。\n\n十一、卷末变化\n说明世界、主角、关系、资源各发生什么变化。\n\n十二、禁止事项\n列出第一卷不能犯的错误。`,
      requirements: req
    }
  }),
  template({
    id: "outline30",
    order: "07",
    name: "前30章细纲",
    description: "生成开书前30章施工图。",
    stage: "planning",
    whenToUse: "第一卷策划确认后使用。",
    specificInputTitle: "【前30章细纲输入】",
    libraryReferences: [
      { key: "worldBase", defaultSelected: true },
      { key: "worldRuntimeFoundation", defaultSelected: true },
      { key: "protagonistProfile", defaultSelected: true },
      { key: "coreAbilityProfile", defaultSelected: true },
      { key: "volumeOnePlan", defaultSelected: true }
    ],
    fields: [
      field("outlineGoal", "前30章希望推进到哪里", "textarea", "30章末希望到达的状态。"),
      field("chapterWordTarget", "每章字数", "text", "例如：4000字"),
      field("pacePreference", "节奏偏好", "textarea", "节奏偏好。", false, "supplement"),
      field("outlineForbidden", "禁止事项", "textarea", "本细纲禁止事项。", false, "forbidden"),
      field("supplementaryNotes", "补充说明", "textarea", "其他补充。", false, "supplement")
    ],
    promptSections: {
      task: `【步骤】\n07 前30章细纲\n\n【职责】\n生成开书前30章施工图。不写正文，不解释世界观，不新增不必要实体，不脱离第一卷策划，不写空泛剧情摘要。`,
      outputFormat: `【输出格式】\n\n一、前30章总目标\n说明30章结束时主角、资源、关系、局势分别发生什么变化。\n\n二、阶段功能\n第1—10章功能；第11—20章功能；第21—30章功能。\n\n三、第1章到第30章逐章细纲\n每章按以下格式输出：\n\n【第X章】\n章节名：\n主要事情：\n具体压力：\n主角行动：\n能力使用：\n人物互动：\n局势变化：\n生活落点：\n结尾下一步：\n记忆更新项：\n\n要求：每章必须有行动、变化、下一步理由；不要连续多章解释设定；不要让人物替作者讲世界观；不要为了爽点让人物降智。`,
      requirements: req
    }
  }),
  template({
    id: "dailyThreeChapterPlan",
    order: "08",
    name: "每日三章小纲",
    description: "生成每日三章小纲，三章形成一个小推进。",
    stage: "planning",
    whenToUse: "每天写正文前使用。",
    specificInputTitle: "【每日三章小纲输入】",
    libraryReferences: [
      { key: "worldBase", defaultSelected: true },
      { key: "worldRuntimeFoundation", defaultSelected: true },
      { key: "protagonistProfile", defaultSelected: true },
      { key: "coreAbilityProfile", defaultSelected: true },
      { key: "currentVolumeGoal", defaultSelected: true },
      { key: "recentTenChapterSummary", defaultSelected: true },
      { key: "currentResources", defaultSelected: true },
      { key: "currentRelationships", defaultSelected: true },
      { key: "currentForeshadowing", defaultSelected: true }
    ],
    fields: [
      field("currentChapterNumber", "当前章节编号", "text", "例如：31"),
      field("recentThreeChapterSummary", "最近三章摘要", "textarea", "最近三章发生了什么。"),
      field("todayMustProgress", "今日必须推进的内容", "textarea", "今天三章必须推动的目标。"),
      field("todayMustAvoid", "今日必须避免的内容", "textarea", "今天不能踩的坑。", false, "forbidden"),
      field("supplementaryNotes", "补充说明", "textarea", "其他补充。", false, "supplement")
    ],
    promptSections: {
      task: `【步骤】\n08 每日三章小纲\n\n【职责】\n生成每日三章小纲。三章必须形成小推进：第一章压出问题，第二章推进问题，第三章兑现一部分并打开下一步。`,
      outputFormat: `【输出格式】\n\n一、今日三章共同目标\n说明三章结束后必须完成的具体变化。\n\n二、今日三章节奏\n第1章：\n第2章：\n第3章：\n\n三、逐章小纲\n每章按以下格式输出：\n\n【第X章】\n章节目标：\n开场承接：\n本章具体压力：\n主角具体行动：\n能力使用：\n人物互动：\n生活落点：\n本章收益：\n本章代价：\n局势变化：\n结尾下一步：\n\n四、三章结束后的总变化\n主角状态、资源状态、人物关系、伏笔变化、下一步行动理由。\n\n五、资料库更新建议\n只列需要更新到资料库的事实，不要总结废话。`,
      requirements: req
    }
  }),
  template({
    id: "singleChapterDraft",
    order: "09",
    name: "单章正文生成",
    description: "根据小纲生成正式章节正文，只输出正文。",
    stage: "drafting",
    whenToUse: "单章小纲确认后使用。",
    specificInputTitle: "【单章正文输入】",
    libraryReferences: [
      { key: "worldBase", defaultSelected: true },
      { key: "worldRuntimeFoundation", defaultSelected: true },
      { key: "protagonistProfile", defaultSelected: true },
      { key: "coreAbilityProfile", defaultSelected: true },
      { key: "currentVolumeGoal", defaultSelected: true },
      { key: "recentTenChapterSummary", defaultSelected: true },
      { key: "currentResources", defaultSelected: true },
      { key: "currentRelationships", defaultSelected: true },
      { key: "currentForeshadowing", defaultSelected: true }
    ],
    fields: [
      field("previousChapterEnding", "上一章结尾", "textarea", "上一章结尾。"),
      field("currentChapterOutline", "本章小纲", "textarea", "本章小纲。"),
      field("chapterWordTarget", "字数要求", "text", "例如：4000字"),
      field("styleRequirement", "风格要求", "textarea", "本章风格要求。", false, "supplement"),
      field("chapterForbidden", "禁止事项", "textarea", "本章禁止事项。", false, "forbidden")
    ],
    promptSections: {
      task: `【步骤】\n09 单章正文生成\n\n【职责】\n根据小纲生成正式章节正文。本步骤只输出正文，不输出分析、总结、创作思路，不提前写下一章，不新增不必要实体，不修改既有资料库设定。`,
      outputFormat: `【正文要求】\n\n1. 开头必须承接上一章结尾。\n2. 本章必须有具体压力。\n3. 主角必须有具体行动。\n4. 能力只能表现结果，不要解释完整机制。\n5. 人物不能替作者解释设定。\n6. 不要用旁白夸主角聪明。\n7. 不要写空泛爽点。\n8. 每个场景都要有生活质地。\n9. 结尾必须留下下一步行动理由。\n10. 不要脱离当前资源状态和人物关系。\n\n【输出】\n直接输出章节正文。`,
      requirements: req
    }
  }),
  template({
    id: "chapterReview",
    order: "10",
    name: "章节审稿",
    description: "审查已经生成的正文，只判断问题，不改写。",
    stage: "drafting",
    whenToUse: "正文生成后使用。",
    specificInputTitle: "【章节审稿输入】",
    libraryReferences: [
      { key: "worldBase", defaultSelected: true },
      { key: "worldRuntimeFoundation", defaultSelected: true },
      { key: "protagonistProfile", defaultSelected: true },
      { key: "currentVolumeGoal", defaultSelected: true }
    ],
    fields: [
      field("currentChapterOutline", "本章小纲", "textarea", "本章小纲。"),
      field("currentChapterDraft", "本章正文", "textarea", "本章正文。"),
      field("reviewConcern", "我担心的问题", "textarea", "担心的问题。", false, "supplement")
    ],
    promptSections: {
      task: `【步骤】\n10 章节审稿\n\n【职责】\n审查已经生成的正文。本步骤只判断问题，不改写，不扩展，不新增设定。`,
      outputFormat: `【输出格式】\n\n一、是否通过\n只选一个：通过、轻修、中修、必须重写。\n\n二、本章完成度\n说明是否完成具体压力、主角行动、局势变化、生活落点、结尾下一步。\n\n三、六能力审查\n可追、可推、可跟、可产、可续、可信。\n\n四、AI腔检查\n检查空泛总结、抽象情绪、设定说明腔、人物替作者说话、过度工整对话。\n\n五、问题清单\n按严重程度列出问题。\n\n六、需要保留的内容\n列出有效场景、动作、对白、信息变化。\n\n七、需要修改的内容\n只列必须修改的内容。\n\n八、重写建议\n只针对问题部分给出修改方案，不要求无脑重写整章。`,
      requirements: req
    }
  }),
  template({
    id: "entityAdditionCheck",
    order: "10B",
    name: "实体新增检测",
    description: "检测正文、小纲、细纲中是否新增不必要实体。",
    stage: "drafting",
    whenToUse: "章节、小纲、细纲写完后，用于检查是否违反如无必要勿增实体。",
    specificInputTitle: "【实体新增检测输入】",
    libraryReferences: [
      { key: "worldBase", defaultSelected: true },
      { key: "worldRuntimeFoundation", defaultSelected: true },
      { key: "protagonistProfile", defaultSelected: true },
      { key: "currentVolumeGoal", defaultSelected: true },
      { key: "currentResources", defaultSelected: true },
      { key: "currentRelationships", defaultSelected: true },
      { key: "currentForeshadowing", defaultSelected: true }
    ],
    fields: [
      field("checkTargetType", "检测对象类型", "text", "章节正文 / 三章小纲 / 前30章细纲"),
      field("checkContent", "检测内容", "textarea", "粘贴要检测的内容。")
    ],
    promptSections: {
      task: `【步骤】\n10B 实体新增检测\n\n【职责】\n自动检测章节正文 / 三章小纲 / 前30章细纲中是否新增了不必要实体。本步骤只做检测，不改写，不优化，不总结剧情，不扩展设定。`,
      outputFormat: `【输出格式】\n\n一、实体识别列表\n按人物、地点、势力、资源 / 道具、规则 / 设定分类。每项写：名称、首次出现、是否为新增、是否已在资料库中存在。\n\n二、必要性判断\n逐一判断是否必要，检查是否直接参与行动、推动当前压力、影响资源 / 关系 / 局势变化、可用已有实体替代。\n\n三、违规等级\n只选：A 无新增实体完全合规；B 有新增但全部必要；C 有新增部分不必要；D 新增过多结构失控。\n\n四、不必要实体处理建议\n只选删除、合并、延后出现、替换为已有实体，并说明对象。\n\n五、结构污染判断\n判断是否为解释世界观新增实体、制造爽点新增实体、硬加人物 / 势力、设定先行行动滞后、信息密度异常。\n\n六、最终结论\n一句话说明是否符合“如无必要，勿增实体”，以及是否可以直接使用或必须修改。`,
      requirements: req
    }
  }),
  template({
    id: "problemChapterRewrite",
    order: "11",
    name: "问题章重写",
    description: "根据审稿意见重写章节中的问题部分。",
    stage: "drafting",
    whenToUse: "章节审稿后需要修改时使用。",
    specificInputTitle: "【问题章重写输入】",
    libraryReferences: [
      { key: "recentTenChapterSummary", defaultSelected: false },
      { key: "currentResources", defaultSelected: false },
      { key: "currentRelationships", defaultSelected: false },
      { key: "currentForeshadowing", defaultSelected: false },
      { key: "currentVolumeGoal", defaultSelected: false }
    ],
    fields: [
      field("originalChapterDraft", "原章节正文", "textarea", "原章节正文。"),
      field("reviewFeedback", "审稿意见", "textarea", "审稿意见。"),
      field("rewriteRange", "需要重写的范围", "textarea", "指定范围。"),
      field("factsToKeep", "必须保留的事实", "textarea", "不能改掉的事实。"),
      field("problemsToDelete", "必须删除的问题", "textarea", "必须删除的问题。"),
      field("rewriteGoal", "重写目标", "textarea", "重写目标。"),
      field("rewriteWordTarget", "字数要求", "text", "字数要求。", false, "supplement"),
      field("rewriteForbidden", "禁止事项", "textarea", "禁止事项。", false, "forbidden")
    ],
    promptSections: {
      task: `【步骤】\n11 问题章重写\n\n【职责】\n根据审稿意见重写章节中的问题部分。本步骤不是重写整章，只改指定范围，必须保留原章节中已经成立的事实。`,
      outputFormat: `【输出格式】\n\n一、重写说明\n简要说明本次改了什么，不解释创作理念。\n\n二、重写后的正文片段\n直接输出可替换原文的正文片段。\n\n三、衔接提醒\n说明这个片段应替换原文哪一段。`,
      requirements: req
    }
  })
];

export const TEMPLATE_MAP = Object.fromEntries(
  TEMPLATE_DEFINITIONS.map((templateItem) => [templateItem.id, templateItem])
) as Record<TemplateId, TemplateDefinition>;

export const SHARED_FIELD_KEYS = SHARED_FIELDS.map((item) => item.key) as SharedFieldKey[];
export const PROJECT_LIBRARY_KEYS = PROJECT_LIBRARY_FIELDS.map((item) => item.key);

export const FIELD_LIBRARY_ALIASES: Record<string, ProjectLibraryKey> = {
  worldBaseText: "worldBase",
  worldRuntimeFoundationText: "worldRuntimeFoundation",
  protagonistProfile: "protagonistProfile",
  coreAbilityProfile: "coreAbilityProfile",
  volumeOnePlan: "volumeOnePlan",
  outline30: "outline30",
  currentVolumeGoal: "currentVolumeGoal",
  currentResources: "currentResources",
  currentRelationships: "currentRelationships",
  currentForeshadowing: "currentForeshadowing",
  recentTenChapterSummary: "recentTenChapterSummary",
  projectForbidden: "projectForbidden"
};

export function listTemplateIds(): TemplateId[] {
  return TEMPLATE_DEFINITIONS.map((templateItem) => templateItem.id);
}

export function getTemplateMissingFields(project: PromptProject, templateId: TemplateId) {
  return compilePrompt(project, templateId).missingTemplateFields;
}

function isoNow() {
  return new Date().toISOString();
}

function createId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function createTemplateValues(): Record<TemplateId, Record<string, string>> {
  return listTemplateIds().reduce(
    (allValues, templateId) => {
      allValues[templateId] = TEMPLATE_MAP[templateId].fields.reduce(
        (templateValues, fieldItem) => {
          templateValues[fieldItem.key] = "";
          return templateValues;
        },
        {} as Record<string, string>
      );
      return allValues;
    },
    {} as Record<TemplateId, Record<string, string>>
  );
}

export function createLibraryFields(): Record<ProjectLibraryKey, string> {
  return PROJECT_LIBRARY_FIELDS.reduce(
    (fields, item) => {
      fields[item.key] = "";
      return fields;
    },
    {} as Record<ProjectLibraryKey, string>
  );
}

export function createTemplateLibrarySelections(): Record<TemplateId, Record<ProjectLibraryKey, boolean>> {
  return listTemplateIds().reduce(
    (allSelections, templateId) => {
      const references = TEMPLATE_MAP[templateId].libraryReferences ?? [];
      allSelections[templateId] = PROJECT_LIBRARY_FIELDS.reduce(
        (selections, item) => {
          selections[item.key] =
            references.find((reference) => reference.key === item.key)?.defaultSelected ?? false;
          return selections;
        },
        {} as Record<ProjectLibraryKey, boolean>
      );
      return allSelections;
    },
    {} as Record<TemplateId, Record<ProjectLibraryKey, boolean>>
  );
}

export function createEmptyProject(name = "未命名项目"): PromptProject {
  const now = isoNow();
  return {
    id: createId(),
    name,
    createdAt: now,
    updatedAt: now,
    sharedFields: SHARED_FIELD_KEYS.reduce(
      (fields, key) => {
        fields[key] = key === "projectName" ? name : "";
        return fields;
      },
      {} as Record<string, string>
    ),
    templateValues: createTemplateValues(),
    libraryFields: createLibraryFields(),
    templateLibrarySelections: createTemplateLibrarySelections(),
    uiPreferences: {
      density: "comfortable",
      motherRuleCollapsed: true
    }
  };
}

export function normalizeProject(input: Partial<PromptProject> | null | undefined): PromptProject {
  const fallbackName = input?.name?.trim() || input?.sharedFields?.projectName?.trim() || "未命名项目";
  const project = createEmptyProject(fallbackName);
  if (!input) return project;

  project.id = typeof input.id === "string" && input.id.trim() ? input.id : project.id;
  project.name = typeof input.name === "string" ? input.name : fallbackName;
  project.createdAt = typeof input.createdAt === "string" ? input.createdAt : project.createdAt;
  project.updatedAt = typeof input.updatedAt === "string" ? input.updatedAt : project.updatedAt;

  for (const fieldKey of SHARED_FIELD_KEYS) {
    const nextValue = input.sharedFields?.[fieldKey];
    project.sharedFields[fieldKey] = typeof nextValue === "string" ? nextValue : project.sharedFields[fieldKey];
  }
  project.sharedFields.projectName = project.sharedFields.projectName || project.name || "";

  const legacyInputKeyByNewKey: Partial<Record<ProjectLibraryKey, string>> = {
    worldRuntimeFoundation: "worldFoundation"
  };
  for (const item of PROJECT_LIBRARY_FIELDS) {
    const legacyKey = legacyInputKeyByNewKey[item.key];
    const legacyValue = legacyKey
      ? (input.libraryFields as Record<string, string> | undefined)?.[legacyKey]
      : undefined;
    const nextValue = input.libraryFields?.[item.key] ?? legacyValue;
    project.libraryFields[item.key] = typeof nextValue === "string" ? nextValue : "";
  }

  const defaults = createTemplateLibrarySelections();
  for (const templateId of listTemplateIds()) {
    const currentValues = input.templateValues?.[templateId] ?? {};
    for (const fieldItem of TEMPLATE_MAP[templateId].fields) {
      const nextValue = currentValues[fieldItem.key];
      project.templateValues[templateId][fieldItem.key] = typeof nextValue === "string" ? nextValue : "";
    }

    const currentSelections = input.templateLibrarySelections?.[templateId] ?? ({} as Record<ProjectLibraryKey, boolean>);
    for (const item of PROJECT_LIBRARY_FIELDS) {
      const nextValue = currentSelections[item.key];
      project.templateLibrarySelections[templateId][item.key] =
        typeof nextValue === "boolean" ? nextValue : defaults[templateId][item.key];
    }
  }

  project.uiPreferences = {
    density: input.uiPreferences?.density === "compact" ? "compact" : "comfortable",
    motherRuleCollapsed: input.uiPreferences?.motherRuleCollapsed !== false
  };

  return project;
}

export function getFieldValue(project: PromptProject, templateId: TemplateId, fieldItem: TemplateField) {
  if (fieldItem.shared) return project.sharedFields[fieldItem.key] ?? "";
  return project.templateValues[templateId]?.[fieldItem.key] ?? "";
}

function renderFieldBlock(title: string, entries: Array<{ label: string; value: string }>) {
  const body = entries.map((entry) => `${entry.label}：\n${entry.value.trim() || "（未填写）"}`).join("\n\n");
  return `${title}\n\n${body}`;
}

function selectedLibraryEntries(project: PromptProject, templateId: TemplateId) {
  const selections = project.templateLibrarySelections[templateId] ?? {};
  return PROJECT_LIBRARY_FIELDS.filter((item) => selections[item.key])
    .map((item) => ({ label: item.label, value: project.libraryFields[item.key] ?? "" }))
    .filter((entry) => entry.value.trim());
}

function hasSelectedLibraryValue(project: PromptProject, templateId: TemplateId, fieldKey: string) {
  const libraryKey = FIELD_LIBRARY_ALIASES[fieldKey];
  if (!libraryKey) return false;
  return Boolean(project.templateLibrarySelections[templateId]?.[libraryKey] && project.libraryFields[libraryKey]?.trim());
}

export function getLibraryAliasForField(fieldKey: string) {
  return FIELD_LIBRARY_ALIASES[fieldKey];
}

export function isFieldSatisfiedByLibrary(project: PromptProject, templateId: TemplateId, fieldKey: string) {
  return hasSelectedLibraryValue(project, templateId, fieldKey);
}

function missingSelectedLibraryLabels(project: PromptProject, templateId: TemplateId) {
  const selections = project.templateLibrarySelections[templateId] ?? {};
  return PROJECT_LIBRARY_FIELDS.filter((item) => selections[item.key] && !project.libraryFields[item.key]?.trim()).map(
    (item) => item.label
  );
}

export function compilePrompt(project: PromptProject, templateId: TemplateId): CompileResult {
  const templateItem = TEMPLATE_MAP[templateId];
  const missingFields: string[] = [];
  const missingTemplateFields: string[] = [];
  const missingLibraryReferences = missingSelectedLibraryLabels(project, templateId);

  const sharedEntries = SHARED_FIELDS.map((fieldItem) => {
    const value = getFieldValue(project, templateId, fieldItem);
    if (fieldItem.required !== false && !value.trim()) missingFields.push(fieldItem.label);
    return { label: fieldItem.label, value };
  });

  const specificEntries = templateItem.fields.map((fieldItem) => {
    const value = getFieldValue(project, templateId, fieldItem);
    const missing =
      fieldItem.required !== false && !value.trim() && !hasSelectedLibraryValue(project, templateId, fieldItem.key);
    if (missing) {
      missingFields.push(fieldItem.label);
      missingTemplateFields.push(fieldItem.label);
    }
    return { label: fieldItem.label, value };
  });

  const libraryEntries = selectedLibraryEntries(project, templateId);
  const libraryReferences = libraryEntries.length ? renderFieldBlock("【引用项目资料】", libraryEntries) : "";

  const sections = {
    motherRule: MOTHER_RULE,
    task: templateItem.promptSections.task,
    projectInfo: renderFieldBlock("【项目基础信息】", sharedEntries),
    libraryReferences,
    templateInputs: renderFieldBlock(templateItem.specificInputTitle, specificEntries),
    outputFormat: templateItem.promptSections.outputFormat,
    requirements: templateItem.promptSections.requirements ?? ""
  };

  const prompt = [
    sections.motherRule,
    sections.task,
    sections.projectInfo,
    sections.libraryReferences,
    sections.templateInputs,
    sections.outputFormat,
    sections.requirements
  ]
    .filter(Boolean)
    .join("\n\n");

  const compactPrompt = [
    sections.task,
    "【精简提示词保留规则】\n不越界；不混杂；不新增无必要实体；人物不能替作者解释设定；能力不能一次性暴露机制；每章必须有具体压力、具体行动、具体变化、生活落点、下一步理由。",
    sections.projectInfo,
    sections.libraryReferences,
    sections.templateInputs,
    sections.outputFormat,
    sections.requirements
  ]
    .filter(Boolean)
    .join("\n\n");

  return { prompt, compactPrompt, missingFields, missingTemplateFields, missingLibraryReferences, sections };
}

export function serializeProjectsState(projects: PromptProject[], activeProjectId: string) {
  return JSON.stringify({ projects, activeProjectId });
}
