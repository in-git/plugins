import type { PromptCard } from '../src/types/prompt';

export const INITIAL_PROMPTS: Omit<PromptCard, 'updatedAt' | 'isVisible' | 'isRecommended'>[] = [
  {
    id: 'prompt-1',
    title: '爆款小红书情绪共鸣文案改写器',
    description: '将平淡的产品卖点或日常感悟，转化为极具画面感、呼吸感与强情绪张力的小红书爆款笔记。',
    coverQuote: '把一句平淡的日常感慨，改写成让人忍不住停下来点赞的瞬间。',
    highlightText: '忍不住停下来',
    promptContent: `你是一位拥有百万粉丝的小红书资深内容主编。请帮我将以下核心素材改写为一篇高互动笔记：

【原始素材】：{{素材内容}}
【目标受众】：{{受众人群}}
【期望语气】：{{语气风格，如：清醒温柔 / 犀利吐槽 / 干货利落}}

写作要求：
1. 标题提供 5 个备选，遵循「强痛点 + 反常识/情绪钩子 + 具体场景」公式，避免空洞标题党。
2. 开头前三句必须直接切入具体生活画面，引发读者「这不就是我吗」的强烈代入感。
3. 正文段落控制在 2-3 行内，多用短句制造呼吸感，重点金句独立成段。
4. 结尾设计一个自然的评论区互动提问，提升留言率。`,
    categories: ['写作创作', '效率办公'],
    styleId: 'lemon-note',
    heightPreset: 'tall',
    createdAt: 1764400000000,
  },
  {
    id: 'prompt-2',
    title: 'Apple HIG 级前端架构与交互审查官',
    description: '基于苹果人机交互规范，深度体检页面层级、动画曲线与留白比例，直接给出可落地的重构方案。',
    coverQuote: '好的界面不需要说明书，每一次轻触都应该像物理按键般自然回弹。',
    highlightText: '自然回弹',
    promptContent: `请作为资深 Apple 平台设计工程师与前端架构师，对我提供的组件代码或界面描述进行一次全面体检：

【组件/页面代码】：{{粘贴代码或界面描述}}
【当前核心痛点】：{{例如：视觉层级混乱 / 动效生硬 / 移动端适配不佳}}

请按以下维度输出结构化优化方案：
1. 视觉降噪与留白（Whitespace & Hierarchy）：指出冗余边框、多余装饰元素，并给出更克制的排版数值。
2. 动效曲线建议（Spring Physics）：为交互状态提供具体的阻尼、刚度与过渡时长建议。
3. 工程模块化拆解：如何将该组件拆分为职责单一的子模块与自定义 Hook。
4. 直接输出优化后的关键代码片段。`,
    categories: ['编程开发', '产品设计'],
    styleId: 'apple-frost',
    heightPreset: 'standard',
    createdAt: 1764390000000,
  },
  {
    id: 'prompt-3',
    title: '第一性原理复杂概念拆解导师',
    description: '用高中生也能秒懂的生活类比，把晦涩难懂的论文、技术架构或商业逻辑讲透。',
    coverQuote: '真正理解一个复杂概念的标志，是你能用三句话讲给外行听懂。',
    highlightText: '三句话讲给外行',
    promptContent: `请你扮演理查德·费曼（Richard Feynman），使用费曼学习法为我深度拆解以下复杂概念：

【目标概念】：{{输入需要学习的概念或段落}}
【我的当前背景】：{{例如：非技术背景产品经理 / 大一计算机学生}}

输出结构：
1. 一句话本质：剥离所有专业黑话，用最直白的语言定义它解决的根本问题。
2. 生活化类比：构建一个日常生活中人人都经历过的场景来映射它的运作机制。
3. 核心误区纠偏：初学者最容易理解错的 2 个关键点。
4. 自测问题：向我提出 1 个启发式问题，检验我是否真的掌握了底层逻辑。`,
    categories: ['学习研究'],
    styleId: 'matcha-mist',
    heightPreset: 'tall',
    createdAt: 1764380000000,
  },
  {
    id: 'prompt-4',
    title: 'TypeScript 零冗余重构与边界守卫',
    description: '消除 any 类型与深层嵌套地狱，用判别联合类型与卫语句写出优雅健壮的现代 TS 代码。',
    coverQuote: '优雅的代码不是写得更短，而是让错误的状态在编译阶段根本无法存在。',
    highlightText: '编译阶段',
    promptContent: `你是一位追求极致工程洁癖的 TypeScript 核心专家。请重构我提供的代码片段：

【待重构代码】：
{{粘贴代码}}

重构准则：
1. 彻底消除 \`any\` 与不安全的类型断言（\`as\`），使用精确的泛型或 Discriminated Unions（可辨识联合类型）。
2. 使用 Early Return（卫语句）扁平化超过两层的 \`if/else\` 嵌套。
3. 抽离可复用的纯函数与常量配置，确保单一职责原则。
4. 简要说明重构前后在可维护性与类型安全性上的具体提升。`,
    categories: ['编程开发'],
    styleId: 'obsidian-pro',
    heightPreset: 'standard',
    createdAt: 1764370000000,
  },
  {
    id: 'prompt-5',
    title: '电影感自然光摄影与 Midjourney 提示词生成器',
    description: '自动补全光影方向、胶片颗粒、焦段景深与色彩分级参数，告别塑料感 AI 废片。',
    coverQuote: '决定一张照片质感的从来不是堆砌形容词，而是光影落下的方向与克制。',
    highlightText: '光影落下的方向',
    promptContent: `请作为资深商业摄影指导与 AI 视觉提示词专家，根据我的简单想法生成 3 组高质量英文生图提示词：

【画面主体】：{{描述你想画的内容}}
【期望情绪】：{{例如：午后慵懒 / 清冷孤寂 / 复古胶片}}
【画幅比例】：{{例如：3:4 / 16:9}}

每组提示词需包含：
- 主体动作与服装材质细节
- 具体的自然光/棚拍布光描述（如：soft diffused window shadow, golden hour rim light）
- 真实摄影机与镜头参数（如：Leica M6, 35mm f/1.4, Kodak Portra 400 grain）
- 附带简明中文意境翻译，方便我微调替换。`,
    categories: ['视觉绘画', '写作创作'],
    styleId: 'peach-paper',
    heightPreset: 'compact',
    createdAt: 1764360000000,
  },
  {
    id: 'prompt-6',
    title: '周报/述职成果高价值提炼模板',
    description: '把流水账式的日常杂活，转化为老板一眼看懂的「业务结果 + 方法论沉淀」汇报。',
    coverQuote: '不要只汇报你做了多少件苦差事，要汇报你的工作改变了什么结果。',
    highlightText: '改变了什么结果',
    promptContent: `请帮我将以下零散的工作记录，提炼为一份结构清晰、突出业务价值的周报/述职摘要：

【本周工作流水账】：{{粘贴原始工作记录}}
【汇报对象】：{{例如：直属主管 / 跨部门业务负责人}}

提炼要求：
1. 核心成果（Impact First）：按「动作 + 量化结果/业务影响」重新排序，把最重要的突破放在最前面。
2. 关键问题与解法：提炼 1 个遇到卡点并推动解决的案例，体现主动思考能力。
3. 下周聚焦（Next Steps）：不超过 3 条，明确优先级与需要协调的资源。
4. 语言风格克制专业，去掉空洞形容词，保留真实数据与动作。`,
    categories: ['效率办公'],
    styleId: 'lavender-ink',
    heightPreset: 'standard',
    createdAt: 1764350000000,
  },
  {
    id: 'prompt-7',
    title: '产品需求文档（PRD）极端边界推演师',
    description: '在开发写下第一行代码前，提前揪出并发冲突、弱网断连与空状态遗漏。',
    coverQuote: '真正成熟的产品设计，90% 的功夫花在用户正常流程之外的异常边界里。',
    highlightText: '异常边界',
    promptContent: `请扮演一位经验丰富的资深技术产品经理，针对我描述的新功能进行全链路边界条件压测：

【功能描述】：{{输入功能逻辑与交互流程}}

请从以下维度列出我可能遗漏的 Edge Cases，并给出推荐的产品兜底策略：
1. 数据状态边界：空状态（Empty）、超长文本截断、零值/负值、首次冷启动。
2. 网络与并发：弱网重复提交、多端状态不同步、接口超时降级。
3. 权限与隐私：未登录态拦截、越权访问提示、敏感操作二次确认。
4. 以简洁清单形式输出，方便我直接补充进 PRD 文档。`,
    categories: ['产品设计', '编程开发'],
    styleId: 'lemon-note',
    heightPreset: 'compact',
    createdAt: 1764340000000,
  },
  {
    id: 'prompt-8',
    title: '深度长文精读与结构化笔记萃取器',
    description: '30 秒吃透万字英文长文或研报，精准抽取反常识观点、核心论据与行动清单。',
    coverQuote: '信息过载的时代，真正稀缺的不是阅读速度，而是筛选出值得记住的那 5%。',
    highlightText: '值得记住的那 5%',
    promptContent: `请作为我的私人研究助理，深度精读以下文章/报告并生成一份可归档的高密度笔记：

【文章正文】：{{粘贴长文内容}}

输出格式：
1. 核心命题（一句话概括作者真正想证明的观点）。
2. 反常识洞察（列出文章中最具启发性的 2-3 个非共识结论）。
3. 论证骨架（用树状逻辑梳理作者是如何一步步推导结论的）。
4. 局限性审视（这篇文章的观点在什么前提下可能不成立？）。
5. 行动启发（对我日常工作或思考有哪些可直接迁移的动作）。`,
    categories: ['学习研究', '效率办公'],
    styleId: 'apple-frost',
    heightPreset: 'tall',
    createdAt: 1764330000000,
  },
  {
    id: 'prompt-9',
    title: '3D 玻璃质感与 Bento Grid 图标生成指令',
    description: '专为独立开发者和 UI 设计师打造的极简磨砂玻璃质感素材提示词配方。',
    coverQuote: '克制的几何体加上恰到好处的磨砂透光，本身就是一种高级的设计语言。',
    highlightText: '磨砂透光',
    promptContent: `Generate a minimalist Apple-inspired 3D UI object render:

Subject: {{物体描述，如：translucent frosted glass folder with subtle soft blue glow}}
Material: Smooth frosted acrylic glass, micro-matte aluminum trim, subtle subsurface scattering, ultra-clean edges.
Lighting: Soft studio diffused top-left key light, gentle rim highlight, clean soft drop shadow.
Background: Solid pure off-white #F5F5F7 studio backdrop, isolated centered composition, plenty of negative space.
Style: Octane render, tactile minimalist industrial design, 8k crisp studio quality, no text, no clutter.`,
    categories: ['视觉绘画', '产品设计'],
    styleId: 'obsidian-pro',
    heightPreset: 'compact',
    createdAt: 1764320000000,
  },
  {
    id: 'prompt-10',
    title: '克制系品牌故事与 Landing Page 首屏文案',
    description: '拒绝空洞口号与 AI 腔调，写出像苹果官网一样短促有力、直击心智的网页文案。',
    coverQuote: '少说三个形容词，多给一个真实的画面，文字的说服力反而会翻倍。',
    highlightText: '真实的画面',
    promptContent: `你是一位深谙极简品牌叙事的文案总监。请为我的产品撰写网页首屏（Hero Section）文案：

【产品名称与核心功能】：{{描述产品}}
【最核心的差异化】：{{它比传统方案好在哪里}}

创作限制（必须严格遵守）：
- 主标题不超过 12 个字，避免使用「赋能、颠覆、一站式、智能生态」等空泛词汇。
- 副标题不超过 35 个字，用具体的场景或结果解释主标题。
- 主按钮文案不超过 6 个字，简洁直观。
请提供 3 组不同切入角度（效率痛点型 / 感官体验型 / 反差对比型）供我挑选。`,
    categories: ['写作创作', '产品设计'],
    styleId: 'matcha-mist',
    heightPreset: 'standard',
    createdAt: 1764310000000,
  },
  {
    id: 'prompt-11',
    title: 'SQL 慢查询诊断与索引优化顾问',
    description: '粘贴 SQL 与表结构，秒级定位全表扫描瓶颈并给出安全的复合索引创建建议。',
    coverQuote: '大多数数据库性能崩溃，都始于一条看起来人畜无害的隐式类型转换查询。',
    highlightText: '隐式类型转换',
    promptContent: `请作为资深数据库内核与性能调优专家，分析以下 SQL 查询的潜在性能隐患：

【SQL 语句】：{{粘贴 SQL}}
【相关表结构与数据量级】：{{例如：orders 表 2000 万行，现有索引 idx_user_id}}

请按以下顺序输出诊断报告：
1. 瓶颈定位：指出可能导致全表扫描、索引失效或回表代价过高的具体语句。
2. 索引设计建议：给出最优的复合索引字段顺序（遵循最左前缀与区分度原则），并附带 CREATE INDEX 语句。
3. SQL 改写方案：提供等价但执行计划更优的重写版本。
4. 线上变更提醒：提示添加索引时的锁表风险与最佳实践。`,
    categories: ['编程开发', '效率办公'],
    styleId: 'peach-paper',
    heightPreset: 'tall',
    createdAt: 1764300000000,
  },
  {
    id: 'prompt-12',
    title: '温和坚定的高情商沟通与拒绝回复助手',
    description: '面对不合理需求、临时加活或边界试探，帮你体面、专业且不内耗地优雅婉拒。',
    coverQuote: '成年人最高级的体面，是把拒绝说得温和，同时把边界守得清晰。',
    highlightText: '边界守得清晰',
    promptContent: `请作为资深职场沟通教练，帮我起草一条既能守住底线、又不伤及合作关系的回复消息：

【对方发来的请求】：{{粘贴对方的消息或场景}}
【我的真实诉求】：{{例如：排期已满本周无法接 / 需要对方先提供明确材料}}
【沟通渠道】：{{例如：微信私聊 / 企业群聊 / 正式邮件}}

请提供 3 种不同分寸感的版本：
1. 柔中带刚版（先肯定对方目标，再摆出客观资源限制，给出替代排期）。
2. 干脆利落版（适合高频协作同事，直接说明原因与可执行时间点）。
3. 向上对齐版（把选择权和优先级排序交还给需求方或主管拍板）。`,
    categories: ['效率办公', '写作创作'],
    styleId: 'lemon-note',
    heightPreset: 'standard',
    createdAt: 1764290000000,
  },
];
