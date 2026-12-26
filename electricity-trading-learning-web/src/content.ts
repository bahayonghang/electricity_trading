export type Evidence =
  | "规则核对"
  | "教学模拟"
  | "公开观测价格"
  | "概念插画"
  | "待入职核对";

export interface Chapter {
  id: string;
  module: string;
  number: string;
  title: string;
  subtitle: string;
  objectives: string[];
  prerequisites: string[];
  tags: string[];
  evidence: Evidence[];
  articleIds: string[];
  minutes: number;
  lab?: string;
  heroImage?: { src: string; alt: string; caption: string };
}

export interface ChapterGroup {
  title: string;
  ids: string[];
}

export interface LearningPath {
  id: string;
  title: string;
  description: string;
  audience: string;
  ids: string[];
  outcome: string;
}

export interface GlossaryItem {
  term: string;
  symbol?: string;
  definition: string;
  target: string;
}

export interface PrimarySourceGroup {
  purpose: string;
  items: { label: string; url: string }[];
  focus: string;
}

const unit = (
  id: string,
  number: string,
  module: string,
  title: string,
  subtitle: string,
  objectives: string[],
  prerequisites: string[],
  articleIds: string[],
  evidence: Evidence[],
  lab?: string,
  minutes = 20,
  heroImage?: { src: string; alt: string; caption: string },
): Chapter => ({
  id,
  number,
  module,
  title,
  subtitle,
  objectives,
  prerequisites,
  articleIds,
  evidence,
  lab,
  minutes,
  heroImage,
  tags: [module, title, ...articleIds.map((x) => x.split("-").slice(1).join("-"))],
});

export const chapters: Chapter[] = [
  unit(
    "market-roles",
    "01",
    "规则与电价",
    "谁在交易，规则怎么变成代码",
    "先分清交易机构、调度机构、电网企业各自管什么，再弄懂一级/二级用户、中长期、现货和零售分别算哪笔账。",
    [
      "说清交易机构、调度机构、电网企业的分工，以及发电企业、售电公司、工业用户、虚拟电厂各自赚什么钱、担什么风险",
      "分清一级直接参与批发、二级通过售电公司买电，以及电网代理购电（含 1.5 倍电价情形）的区别",
      "把安徽 2027 年 52 号文与三指南里的 50%/30%、80%～120%、履约保障和月度结算时间表变成可检查的规则条目",
    ],
    [],
    ["00-jianghuai-case", "01-market-roles", "01-anhui-rules"],
    ["规则核对", "教学模拟", "待入职核对"],
    undefined,
    35,
    {
      src: "./images/concepts/market-chain.png",
      alt: "概念插画：发电、输电阻塞、工业用电与合同/现货双轨流动",
      caption: "概念插画：物理上电流按电网潮流走，账目上合同与现货按规则分轨结算（示意图，非精确拓扑）",
    },
  ),
  unit(
    "nodal-pricing",
    "02",
    "规则与电价",
    "电价为什么因时因地不同",
    "先把 MW 和 MWh、96 点和 24 点算对，再亲手推一遍为什么最后一台机组决定电价、一条输电线能劈出 250 元价差。",
    [
      "正确完成 15 分钟平均功率 MW 与区间电量 MWh 的换算，并解释 5 分钟、96 点、24 点各自从哪来",
      "解释单区按边际机组统一出清的原理，以及光伏大发为什么压低净负荷与电价",
      "从两区 40 MW 输电约束推出 200/450 元节点电价和 250 元价差，并区分 SCUC（排机组）与 SCED（调出力度）",
      "弄清安徽统一结算点价与节点电价的区别，以及二级限价下披露价不变、结算价缩小的回测陷阱",
    ],
    ["market-roles"],
    ["02-unit-and-sced"],
    ["教学模拟", "规则核对"],
    "clearing",
    28,
  ),
  unit(
    "settlement-bill",
    "03",
    "规则与电价",
    "一笔电费账单是怎么算出来的",
    "从工厂月末收到的那张电费单出发，拆清 6 大块费用、峰谷浮动、三段式与差价合约、零售套餐、收益回收和 136 号文机制电价。",
    [
      "按安徽官方 12 月电价表复算平段、高峰、低谷与尖峰电价，解释为什么只有购电价和输配价参与浮动",
      "手算 4 小时三段式账单（合计 13,710 元）和差价合约等价式，解释 −260 元贷记与“报错量为何有时反而省钱”",
      "说清零售四类套餐、电能量封顶价、三种收益回收与 136 号文机制电价差价如何进入系统运行费用",
      "会用 NYISO 官方公开表核对同节点早晚价差（已标美元与 EST 时区），并区分公开观测价与教学合成数",
    ],
    ["nodal-pricing"],
    ["03-settlement-equiv", "00-evidence-boundaries"],
    ["教学模拟", "公开观测价格", "规则核对"],
    "settlement",
    45,
  ),
  unit(
    "asof-cutoff",
    "04",
    "数据与预测",
    "站在申报截止前，哪些数据才能用",
    "09:25 发布不等于 09:30 能查到：用四个时钟和 available_at ≤ decision_at 把未来信息挡在模型门外。",
    [
      "区分 valid_at、published_at、available_at、decision_at 与标签可用时间 label_available_at",
      "用 SQL 窗口函数或 pandas merge_asof 写出正确的 as-of 回连（先过滤截止时间、再取最新版本）",
      "解释 f-CaO 化验延迟为什么不能提前用，并会写“篡改晚到数据结果不变 + 到点正常放行”的变形测试",
      "理解滚动回测的 purge/embargo、预训练集重叠风险以及数据迟到时的安全降级",
    ],
    ["settlement-bill"],
    ["04-asof-join", "04-leakage-metamorphic"],
    ["教学模拟", "规则核对"],
    "asof",
    30,
    {
      src: "./images/concepts/asof-timeline.png",
      alt: "概念插画：决策截止玻璃闸门隔开左侧已抵达信息与右侧未到达信号",
      caption: "概念插画：站在申报截止前，闸门右侧尚未入库的数据和事后账单都必须保持不可见",
    },
  ),
  unit(
    "tsfm-benchmark",
    "05",
    "数据与预测",
    "时序大模型与强基线的公平比较",
    "别一上来就拿大模型碾压“裸猜”：先过季节基线、LEAR 与 LightGBM，再看 Chronos-2 和论文数字在同样输入下到底强不强。",
    [
      "分清负荷、日前价、实时价、价差和分位数预测任务，先跑通季节基线、LEAR 与 LightGBM 强基线",
      "说清“零样本”和 Patch/组注意力的真实含义，读懂 Y_hist、X_hist、X_future_asof 张量模板并手算 Patch 数量",
      "客观解读 Pan & Ezzat 与 Kaljevic 等 2026 年预印本证据（含货币单位未标注、预训练重叠与协变量噪声风险）",
      "完整解释模型 A（MAE 0.25、电费 13,660 元）为什么输给策略 B（MAE 0.50、电费 13,330 元）",
    ],
    ["asof-cutoff"],
    ["05-tsfm-chronos", "05-fair-benchmark"],
    ["教学模拟", "规则核对"],
    "settlement",
    32,
  ),
  unit(
    "quantiles-risk",
    "06",
    "数据与预测",
    "分位数、联合情景与尾部风险",
    "p90 不是“最高价”：手算 Pinball 和 CRPS，看清同样的小时分位数为什么能给出完全不同的联合风险。",
    [
      "用排队位置理解 p10/p50/p90，按非对称 Pinball 分段公式手算损失并解释为什么是 τ 而不是 1−τ",
      "手算 CRPS 的两项公式，理解它如何同时惩罚“偏离真值”和“区间撒得太宽”，并避免用超宽区间骗覆盖率",
      "通过 G（同向）与 J（错位）轨迹和 1 小时储能例子说明边际分位数相同不代表联合风险相同",
      "从期望与协方差定义出发推出 E[XY] − E[X]E[Y]，手算 170 元、14.625 元与 155.375 元协方差贡献",
    ],
    ["tsfm-benchmark"],
    ["06-joint-scenarios"],
    ["教学模拟"],
    "pinball",
    32,
  ),
  unit(
    "decision-opt",
    "07",
    "策略与上线",
    "购电、粉磨与储能策略优化",
    "把概率情景放进同一个决策框：既算平均电费，也算最坏那一小撮（CVaR），同时死守库存、效率和连续履约硬约束。",
    [
      "逐格手算 9/10/11 MWh 在三情景下的成本、期望成本与 CVaR₉₅%/CVaR₈₀%，求出切换点 λ≈0.0542 并理解为什么 10 MWh 不单独胜出",
      "写出 Rockafellar–Uryasev 线性化与非预见性约束，理解随机优化、鲁棒优化、SPO 各自解决什么",
      "把粉磨工艺变成 MILP（库存 0–80 t、发货、启停费 u_t ≥ x_t−x_{t−1}、最小开机 min_up），手算各合法方案总成本",
      "算清储能往返效率 0.81、衰减成本与盈亏平衡价 272.22 元/MWh，并识别 VPP 基线操纵与连续履约陷阱（357 号文）",
    ],
    ["quantiles-risk"],
    ["07-cvar-sp", "07-mill-storage-vpp"],
    ["教学模拟", "规则核对"],
    "cvar",
    42,
    {
      src: "./images/concepts/flex-dispatch.png",
      alt: "概念插画：光伏储能与透明化水泥粉磨料仓协同进行时段移峰",
      caption: "概念插画：粉磨移峰搬运的是用电时段和成本，不是减少总用电量，更不能突破库存上下限",
    },
  ),
  unit(
    "drift-ops",
    "08",
    "策略与上线",
    "模型漂移、持续更新与上线边界",
    "线上变差了先别急着重训：分清输入搬了家（协变量漂移）、规律变了（概念漂移）、数据坏了和规则改了。",
    [
      "用五类故障分诊矩阵区分采集归零、水平换挡、尾部超标、账单口径突变与域差异负迁移，记住每类的第一动作和禁忌",
      "理解小样本二项覆盖波动（20 中 12 的偶然概率）与 PSI 计算公式，避免一看到告警就盲目预训练",
      "按输入准时、统计重校准、模型权重审批三层持续更新，建立规则参数带生效日期的配置表",
      "划清生产七层职责与 LLM 使用边界，牢记 20 号令第 16 条集中报价红线与信用、身份隔离要求",
    ],
    ["decision-opt"],
    ["08-drift-triage"],
    ["教学模拟", "规则核对", "待入职核对"],
    "drift",
    28,
    {
      src: "./images/concepts/production-boundary.png",
      alt: "概念插画：左侧监测面板与规则卷轴，中央人工审校台，右侧受控执行与对账闭环",
      caption: "概念插画：规则硬约束与金额结算由确定性程序执行，模型建议须经审批后才能进入执行台账",
    },
  ),
  unit(
    "audit-replay",
    "09",
    "回放与资料",
    "做一套可审计的端到端回放",
    "不接真实交易接口，用五张表、A/B/C/D 单变量对照、三张成绩单和五道硬门槛证明策略真的省钱且能落地。",
    [
      "核实外部仓库真实可用性（Atlas 公开可访问、IndustryTSLib 实测 404，并掌握 EPF Toolbox 等公开替代库）",
      "设计决策请求、特征快照、发行预测、策略结果、实际与账单五张表的关联键，把建议、批准、成交三数分开记录",
      "用 A/B/C/D 固定单变量对照把“预测改进的贡献”与“策略改进的贡献”分开，避开 MAPE 在低价/负电价时的失真",
      "用预测、概率、决策三张成绩单与五道硬门槛做上线验收，拒绝只看平均成本",
    ],
    ["drift-ops"],
    ["09-audit-schema", "09-repo-reuse"],
    ["教学模拟", "待入职核对"],
    undefined,
    28,
  ),
  unit(
    "roadmap-week1",
    "10",
    "回放与资料",
    "八周学习路线与入职第一周",
    "八周每周交一件能验收的作品；入职前三天先拿脱敏结算单和现行规则，再问清决定你不踩坑的 5 个问题。",
    [
      "按 8 周路线推进，每周明确做什么、交付什么验收物、对应哪几章，并能按岗位调整优先级",
      "把入职第一周必问的 5 个问题（主体身份、考核口径、数据可用时间、现有基线、审批与降级）问出书面凭证",
      "理解为什么先要脱敏日结算单而不是先要模型代码，并规划前 3 个工作日索要的 5 份脱敏材料",
    ],
    ["market-roles"],
    ["00-jianghuai-case"],
    ["待入职核对"],
    undefined,
    18,
  ),
  unit(
    "python-lab",
    "11",
    "回放与资料",
    "动手跑通 Python 核验实验",
    "用零第三方依赖的标准库脚本 power_market_lab.py 在本地复算全部核心数字，并通过改参数亲手验证规律。",
    [
      "在 Windows（py -3）/macOS/Linux 上运行脚本并对上全部 7 行预期输出",
      "说清源码 6 个模块各自对应哪一章、参数在哪里改（含粉磨为什么乘 2 MW、期末库存为什么清零）",
      "完成练习 11 的三组上机改动（实时价改 300、概率权重改 0.20、late 入库提前到 09:29），学会只更新断言预期而不删断言",
    ],
    ["settlement-bill", "asof-cutoff", "decision-opt"],
    ["03-settlement-equiv", "04-asof-join", "07-mill-storage-vpp"],
    ["教学模拟", "公开观测价格"],
    undefined,
    25,
  ),
  unit(
    "answers-sources",
    "12",
    "回放与资料",
    "习题详解、术语辨析与政策原文",
    "练习 1～12 完整代入推导答案、21 组高频易混概念辨析，以及全站术语表与已核对可访问的一手资料总表。",
    [
      "对照独立推导逐题核验练习 1～11，并完成综合毕业自测练习 12",
      "用辨析表分清统一价与节点价、披露价与结算价、50%/30%/80–120%、机制电价与市场均价、征求意见稿与正式稿等概念",
      "按全国规则、136/357 号文、安徽方案与电价表、行业落地、TSFM 论文与开源库等 8 组入口直接打开一手资料",
    ],
    [],
    ["00-evidence-boundaries"],
    ["规则核对", "公开观测价格"],
    undefined,
    30,
  ),
];

export const chapterGroups: ChapterGroup[] = [
  { title: "规则与电价", ids: ["market-roles", "nodal-pricing", "settlement-bill"] },
  { title: "数据与预测", ids: ["asof-cutoff", "tsfm-benchmark", "quantiles-risk"] },
  { title: "策略与上线", ids: ["decision-opt", "drift-ops"] },
  { title: "回放与资料", ids: ["audit-replay", "roadmap-week1", "python-lab", "answers-sources"] },
];

export const learningPaths: LearningPath[] = [
  {
    id: "week-one",
    title: "一周入门与账单手算",
    description: "先把谁在做交易、单位怎么换算、账单怎么算出来、申报前哪些数据能用弄扎实，建立共同语言。",
    audience: "刚接触电力交易，有数学或工业建模背景",
    ids: ["market-roles", "nodal-pricing", "settlement-bill", "asof-cutoff", "python-lab"],
    outcome: "能手算四小时 13,710 元账单和 110 kV 分时电价，并写出一个防未来数据泄漏的变形测试。",
  },
  {
    id: "forecasting",
    title: "公平基准与时序大模型",
    description: "从时点快照出发，走通强基线对比、Chronos-2 输入张量、分位数与联合情景、漂移分诊和端到端审计。",
    audience: "侧重负荷/电价预测与时序模型研发",
    ids: ["asof-cutoff", "tsfm-benchmark", "quantiles-risk", "drift-ops", "audit-replay"],
    outcome: "能在同一信息集下用强基线和 A/B/C/D 对照检验大模型是否真带来电费收益，而不是只赢 MAE。",
  },
  {
    id: "strategy",
    title: "策略优化与工业柔性",
    description: "把概率情景接进 CVaR 购电、水泥粉磨移峰、储能套利与 VPP 履约，走完回放验收和八周落地路线。",
    audience: "侧重交易策略、调度优化或结算复盘风控",
    ids: ["settlement-bill", "decision-opt", "drift-ops", "audit-replay", "roadmap-week1"],
    outcome: "能解释风险权重 λ 的切换点、验证库存/启停/效率硬约束，并划清人工审批与自动执行的边界。",
  },
];

// 注意：renderGlossary 与第 12 章附表直接以纯文本转义输出 symbol 与 definition，
// 因此这里统一使用可读纯文本/Unicode 数学记号，不写 $...$ LaTeX 定界符。
export const glossary: GlossaryItem[] = [
  { term: "电力中长期交易", symbol: "Mid-Long Term (MLT)", definition: "提前数月至数年（或月度、月内）约定交易电量和价格的批发交易，作用是提前锁定底仓、平滑现货价格波动，按曲线分解到具体时段执行。", target: "market-roles" },
  { term: "电力现货市场（日前与实时）", symbol: "Day-ahead (DA), Real-time (RT)", definition: "日前市场针对次日各时段形成交易计划与出清价；实时市场在实际运行中平衡超发/欠发与负荷偏差并形成实时价。", target: "settlement-bill" },
  { term: "零售市场与零售套餐", symbol: "Retail market", definition: "售电公司向二级工商业用户卖电的市场。安徽 2027 零售指南分固定价格、市场均价+浮动价格、组合、绿电四类套餐，均需约定 24 时段含税价。", target: "settlement-bill" },
  { term: "一级用户与二级用户", symbol: "Direct vs secondary user", definition: "一级用户自己直接进批发市场买电；二级用户不直接进批发市场，而是通过向售电公司购买零售套餐间接入市。", target: "market-roles" },
  { term: "电网代理购电（含 1.5 倍情形）", symbol: "Grid proxy procurement", definition: "暂未直接入市或由售电公司购电的工商业用户，由电网企业代理在批发市场买电；特定情形（如已直接入市又无正当理由改回等）按规定执行 1.5 倍代理购电价格。", target: "settlement-bill" },
  { term: "虚拟电厂", symbol: "Virtual Power Plant (VPP)", definition: "把分布式光伏、储能、可调负荷等聚合起来统一参与电力系统调节和市场交易的经营主体。购售电业务需售电公司资质，参与现货聚合资源原则上在同一出清节点（357 号文）。", target: "decision-opt" },
  { term: "功率与电量", symbol: "MW vs MWh", definition: "功率（MW）像水流速度，电量（MWh，1 MWh = 1,000 度）像总水量。电量 = 功率 × 时间：15 分钟平均 2 MW 对应 0.5 MWh。", target: "nodal-pricing" },
  { term: "96 点与 24 点曲线", symbol: "15-min (96) vs hourly (24)", definition: "96 点每 15 分钟一格（发电侧上网曲线每日传 96 点），24 点每小时一格（安徽用户侧分时电量每日传 24 点）；现货出清本身常按 5 分钟进行，再由 3 个 5 分钟价平均成 15 分钟价。", target: "nodal-pricing" },
  { term: "净负荷", symbol: "Net load = Load − Variable RE", definition: "系统总用电负荷扣除光伏、风电等波动性新能源出力后，剩下需要火电等可调常规电源承担的负荷。中午光伏大发时净负荷低，电价常被压低。", target: "nodal-pricing" },
  { term: "边际出清（统一出清价）", symbol: "Uniform marginal clearing", definition: "市场把卖方报价从低到高排，选到刚好满足需求的那一台边际机组，其报价成为该出清范围内所有中标者的统一成交价（不考虑阻塞时）。", target: "nodal-pricing" },
  { term: "节点边际电价", symbol: "LMP (Locational Marginal Price)", definition: "在考虑输电线路容量和网损约束后，某节点增加 1 MW 负荷所引起的系统最小成本增量，可拆为能量分量与阻塞（及网损）分量。", target: "nodal-pricing" },
  { term: "影子价格", symbol: "Shadow price", definition: "某条约束放宽 1 个单位（例如联络线多送 1 MW）能给目标函数带来多少改善。两区阻塞例子里，线路影子价格就是两区 LMP 价差 250 元/MWh。", target: "nodal-pricing" },
  { term: "输电阻塞", symbol: "Transmission congestion", definition: "低价地区想多送的电超过了联络线物理输送上限，导致必须让高价地区本地多发电，从而拉开两地节点电价。", target: "nodal-pricing" },
  { term: "SCUC 与 SCED", symbol: "机组组合 vs 经济调度", definition: "SCUC（安全约束机组组合）用 MILP 决定哪些机组未来各时段开/停（含启停成本与最小开停机时间）；SCED（安全约束经济调度）用 LP 决定已开机机组各发多少 MW。", target: "nodal-pricing" },
  { term: "统一结算点价与参考结算点", symbol: "Unified settlement point price", definition: "用户侧现货结算常按规则汇总出的统一结算点价格计算，而非各自物理所在节点的 LMP；中长期差价结算指定的参考价格位置叫结算参考点。", target: "settlement-bill" },
  { term: "披露价与结算价（二级限价）", symbol: "Published vs settled price", definition: "二级限价触发时，市场对外公布披露的出清价格可能保持不变，但实际结算时按规则系数对价格进行缩小处理。做回测必须取用于结算的价格字段。", target: "nodal-pricing" },
  { term: "照付不议与三段式结算", symbol: "Take-or-pay, three-part settlement", definition: "中长期合同约定的电量电费照付（合同款 H·K），日前与合同的差量按日前价结、实际与日前的差量按实时价结，合起来 C = HK + (Q_DA−H)P_DA + (Q_A−Q_DA)P_RT。", target: "settlement-bill" },
  { term: "价差（本站约定：实时−日前）", symbol: "Spread = P_RT − P_DA", definition: "本站统一约定“实时−日前价差”= P_RT − P_DA，此时相对买够实际电量的偏差成本为 (Q_A − Q_DA) × (P_RT − P_DA)。阅读其他资料时务必先核对是否采用日前−实时（P_DA − P_RT）的反向定义。", target: "settlement-bill" },
  { term: "日清月结与解耦结算", symbol: "Daily clearing, monthly settlement", definition: "按日把各时段清分账算清（日清），月底汇总并做月度调平后出具正式结算依据（月结）。未参与现货连续结算的主体按 24 时段解耦规则处理中长期与偏差。", target: "settlement-bill" },
  { term: "位置差值调整", symbol: "Location difference adjustment", definition: "安徽现货结算中因主体所在位置价格与统一结算点（或指定参考点）价格不同而设置的差额调整项，用于衔接节点价格与统一结算价格之间的差值。", target: "settlement-bill" },
  { term: "终端电费与基本电费、力调", symbol: "Energy, demand/capacity, PF charge", definition: "工商业到户电费包含电能量（电度电费）、输配电、上网线损、系统运行费、政府性基金及附加，两部制用户另付基本电费（按变压器容量或最大需量计），并按功率因数执行力调奖惩。", target: "settlement-bill" },
  { term: "系统运行费用", symbol: "System operation charges", definition: "随电量折算进电价、由全体工商业用户分摊或分享的一组费用，安徽 12 月包含煤电容量电费、新能源机制电价差价、抽水蓄能容量费、峰谷分时损益、交叉补贴损益等明细。", target: "settlement-bill" },
  { term: "峰谷分时、尖峰与深谷", symbol: "TOU, critical peak, deep valley", definition: "行政分时电价把一天划成峰平谷（特定季节/日期还有尖峰、深谷）。安徽浮动只作用于“购电价 + 电度输配电价”，线损、系统运行费和政府性基金不浮动；12 月低谷含中午 12:00–14:00。", target: "settlement-bill" },
  { term: "新能源机制电价（136 号文）", symbol: "Mechanism price (Doc. 136)", definition: "发改价格〔2025〕136 号建立的差价结算机制：纳入机制的电量按省级确定的机制电价与市场交易均价做差价结算，差额纳入当地系统运行费用；2025-06-01 前投产的存量项目与之后投产的增量项目规则分开，机制电量不重复获得绿证收益。", target: "settlement-bill" },
  { term: "煤电容量电价", symbol: "Coal capacity price", definition: "发改价格〔2023〕1501 号为保障煤电顶峰能力设立的固定成本回收机制，全国统一固定成本标准为每年每千瓦 330 元，按比例通过容量电费回收，不计入电能量报价。", target: "settlement-bill" },
  { term: "绿电环境价值与绿证", symbol: "Green premium & Green Certificate", definition: "绿电交易把电能量价格与绿证（环境价值）价格分别明确。136 号文要求纳入机制的电量不重复获得绿证收益；安徽规则中环境价值结算按“三取小”口径确定，避免超额兑现。", target: "settlement-bill" },
  { term: "履约保障", symbol: "Performance guarantee", definition: "售电公司为保证履约缴纳或提供的现金保证金、保函、履约保险等信用担保，安徽按预计年售电量 × 1 分/kWh 计、最低 200 万元。未达年度签约比例等需对差额部分按 5 分/kWh 补缴。它是担保额度而非直接罚没的罚款。", target: "market-roles" },
  { term: "市场运营费用与用户侧收益回收", symbol: "Market operation & clawback", definition: "现货运行中因阻塞、启停、特殊约束或政策回收机制产生、按规则在各主体间分摊或分享的费用，账单上表现为正负不一的加减项；用户侧设有超额收益等回收机制以防过度投机。", target: "settlement-bill" },
  { term: "四个时钟（时间字段）", symbol: "valid / published / available / decision", definition: "valid_at 是数据描述的业务时刻；published_at 是上游对外发布时刻；available_at 是写入你系统、你代码真正可读到的时刻；decision_at 是申报与预测锁定的决策截止时刻。", target: "asof-cutoff" },
  { term: "可见时间回连", symbol: "Point-in-time as-of join", definition: "拼接多表特征时，严格按 available_at ≤ decision_at 过滤每条历史序列，再对同一业务键取满足条件的最新版本，禁止使用决策后才入库的未来修订版。", target: "asof-cutoff" },
  { term: "标签可用时间", symbol: "label_available_at", definition: "作为训练目标 y（真实值标签）的实测电量或结算价真正完整到达系统的时刻。滚动训练不仅特征要满足 available_at ≤ decision_at，标签也必须满足 label_available_at ≤ train_time。", target: "asof-cutoff" },
  { term: "变形测试", symbol: "Metamorphic testing", definition: "故意篡改未来才可见数据的值（如 09:35 入库的预报改 99℃），断言 09:30 的特征快照与预测完全不变；再把截止时间挪到晚到数据入库之后，确认系统确实会正常采用它，防止一刀切误杀。", target: "asof-cutoff" },
  { term: "季节基线与强基线（LEAR）", symbol: "Seasonal naive & LEAR", definition: "季节基线用昨天/上周同一时刻值做预测（零训练）；LEAR（LASSO Estimated AutoRegressive，Lasso 估计自回归模型）用电价自身历史滞后项与外生变量做稀疏线性回归，配合 LightGBM 构成电价预测必过的领域强基线。", target: "tsfm-benchmark" },
  { term: "时序基础模型与零样本", symbol: "TSFM, zero-shot forecasting", definition: "TSFM（Time Series Foundation Model）是在海量跨领域时间序列上预训练的大模型（如 Chronos-2）。零样本指面对新目标任务时不额外更新模型权重直接推理，但仍必须提供历史上下文序列（以及可选协变量）。", target: "tsfm-benchmark" },
  { term: "Patch 与组注意力", symbol: "Patch & group attention", definition: "Patch 是把长序列按块切分成局部片段再送入模型的分词方式；Chronos-2 通过时间注意力（time attention）读单序列内部依赖、通过组注意力（group attention）联合处理目标序列与协变量序列，未来目标位置用掩码处理。", target: "tsfm-benchmark" },
  { term: "分位数与 Pinball 损失", symbol: "Quantile q_τ, Pinball loss", definition: "τ 分位数 q_τ 满足“真实值不超过它的概率约为 τ”。Pinball 损失 ρ_τ(y−q) 在 y≥q 时为 τ(y−q)，在 y<q 时为 (1−τ)(q−y)，不对称惩罚使最优预测恰好收敛到 τ 分位。", target: "quantiles-risk" },
  { term: "CRPS（连续分级概率评分）", symbol: "CRPS = E|X−y| − ½E|X−X′|", definition: "评价整个概率分布质量的指标（单位与电价相同），第一项衡量预测离真值有多近，减去的一半内部样本距离奖励分布紧凑不撒宽。对只输出单一确定值的预测，CRPS 退化为 MAE。", target: "quantiles-risk" },
  { term: "边际分位数与联合情景", symbol: "Marginal vs joint scenarios", definition: "边际分位数只描述每个时刻单独的分布；联合情景描述多个时刻、多个变量（负荷与电价）连在一起的一条完整轨迹的概率，保留跨时段和跨变量的相关结构。", target: "quantiles-risk" },
  { term: "协方差", symbol: "Cov(X,Y) = E[XY] − E[X]E[Y]", definition: "衡量两个随机变量是否同向一起波动的指标。负荷缺口与实时价差同向冲高时协方差为正，若错误假设两者独立直接拿均值相乘，会漏掉一大块真实偏差风险。", target: "quantiles-risk" },
  { term: "条件风险价值", symbol: "CVaR_α", definition: "把情景按成本从高到低排，取最坏 (1−α) 概率质量（允许对跨边界的单个情景只截取一部分概率权重）求加权平均成本，最后除以 1−α。衡量极端倒霉情况下平均要花多少钱。", target: "decision-opt" },
  { term: "非预见性", symbol: "Non-anticipativity", definition: "在决策时刻未来情景还没揭晓时，第一阶段决策变量（如现在申报的日前电量）必须对所有未来情景取同一个值，不能给每个情景单独设一个“事后诸葛亮”的最优动作。", target: "decision-opt" },
  { term: "决策导向学习（SPO）", symbol: "Smart Predict-then-Optimize", definition: "训练预测模型时不只优化预测误差（如 MAE/MSE），而是直接把下游优化决策的成本或 regret（后悔值）纳入损失，让模型重点学准那些真正影响决策方向和金额的参数。", target: "decision-opt" },
  { term: "协变量漂移", symbol: "Covariate shift, P(X) 改变", definition: "输入特征 X 本身的分布变了（例如今年持续高温，气温分布整体右移），但给定 X 时真实规律 P(y|X) 没变。常见处理是输入监控、局部校准或加权样本。", target: "drift-ops" },
  { term: "概念漂移", symbol: "Concept drift, P(y|X) 改变", definition: "输入与输出之间的条件关系本身变了（例如工业作息或电价形成机制改变后，同样的气温和日期对应了不同的负荷或价格），仅调区间宽度不够，往往要更新模型或特征。", target: "drift-ops" },
  { term: "群体稳定性指标", symbol: "PSI (Population Stability Index)", definition: "PSI = Σ (q_i − p_i) · ln(q_i / p_i)，衡量新样本分布 q 相对基准分布 p 移动了多远。它是行业常用的经验监控指标而非强制国标，小样本或极端偏箱要合并处理，并结合业务判断。", target: "drift-ops" },
  { term: "五表审计与三数分离", symbol: "Five-table audit schema", definition: "用决策请求、特征快照、发行预测、策略结果、实际与账单五张表加统一 case_id / feature_snapshot_id 串起全流程；策略结果表里把建议量 proposed_qty、批准量 approved_qty、成交量 executed_qty 分开存。", target: "audit-replay" },
  { term: "单变量归因对照", symbol: "A/B/C/D attribution", definition: "固定信息集、规则结算器、初始条件和硬约束，只轮流替换预测来源或策略参数（旧预测+旧策略、新预测+旧策略、旧预测+新策略、新预测+新策略），从而分离模型改进与策略改进各自的贡献。", target: "audit-replay" },
  { term: "MAPE 在电价中的陷阱", symbol: "MAPE pitfall", definition: "MAPE = 平均 |y−ŷ| / |y|，当真实电价 y 接近 0（如 0.01 元/MWh）时误差率会飙到几万个百分点，出现负电价时分母符号更会造成荒谬读数；评价电价预测优先用 MAE/RMSE 和分位数指标。", target: "audit-replay" },
];

export const primarySources: PrimarySourceGroup[] = [
  {
    purpose: "查全国电力市场基本规则（发改委、能源局）",
    items: [
      { label: "电力市场运行基本规则（2024 年 20 号令）", url: "https://zfxxgk.ndrc.gov.cn/wap/iteminfo.jsp?id=20379" },
      { label: "电力中长期市场基本规则（1656 号）", url: "https://www.ndrc.gov.cn/xxgk/zcfb/ghxwj/202512/t20251226_1402666.html" },
      { label: "电力市场计量结算基本规则（976 号）", url: "https://zfxxgk.ndrc.gov.cn/web/iteminfo.jsp?id=20533" },
      { label: "电力现货市场基本规则（试行）（1217 号）", url: "https://zfxxgk.ndrc.gov.cn/web/iteminfo.jsp?id=20272" },
    ],
    focus: "查谁有资格进场、中长期合同怎么签和分解、计量清分与电力法监管边界。注意全国现货基本规则的新一轮修订文本截至 2026-12-25 仍涉及征求意见进程，具体交易日按已生效的正式文件执行。",
  },
  {
    purpose: "查新能源机制电价、分时电价、煤电容量电价与虚拟电厂国家政策",
    items: [
      { label: "新能源电价市场化改革（136 号文原文）", url: "https://www.ndrc.gov.cn/xwdt/tzgg/202502/t20250209_1396067_ext.html" },
      { label: "136 号文官方解读（中国政府网）", url: "https://www.gov.cn/zhengce/202502/content_7002974.htm" },
      { label: "完善分时电价机制（1093 号文）", url: "https://www.ndrc.gov.cn/xwdt/tzgg/202107/t20210729_1292068_ext.html" },
      { label: "煤电容量电价机制（1501 号文）", url: "https://www.ndrc.gov.cn/xxgk/zcfb/tz/202311/t20231110_1361897_ext.html" },
      { label: "虚拟电厂指导意见（357 号文）", url: "https://www.ndrc.gov.cn/xxgk/zcfb/tz/202504/t20250411_1397162_ext.html" },
    ],
    focus: "核对机制电价差价进系统运行费用、2025-06-01 存量/增量分界、绿证不重复收益、取消强制配储；分时国家机制（1093 号而非误传的 809 号）；煤电 330 元/(kW·年) 固定成本；VPP 资质与同节点聚合。",
  },
  {
    purpose: "查安徽 2027 方案、现货转正与 2027 三指南",
    items: [
      { label: "安徽 2027 年交易方案 52 号文（正式印发 PDF 镜像）", url: "https://yuandian.space/policy-originals/anhui-2a4e3f9c2d.pdf" },
      { label: "安徽现货市场转正式运行通告（省发改委）", url: "https://fzggw.ah.gov.cn/ywdt/tzgg/150669861.html" },
      { label: "安徽现货转正式运行信息（华东能监局）", url: "https://hdj.nea.gov.cn/dtyw/jgdt/202609/t20260909_308441.html" },
      { label: "2027 中长期交易指南文本（转载）", url: "https://m.bjx.com.cn/mnews/20261221/1524900.shtml" },
      { label: "2027 零售交易指南文本（转载）", url: "https://m.bjx.com.cn/mnews/20261221/1524906.shtml" },
    ],
    focus: "核对 50% 年度签约、30% 固定套餐上限、80%～120% 全年净交易考核、履约保障 1 分/5 分标准、四类零售套餐与封顶价 1.6%、VPP 220 kV 供区聚合与 2027-01-01 施行日期。正式 PDF 页码见第 01 章大表。",
  },
  {
    purpose: "核对安徽每月电价表、分时浮动与现货结算细则",
    items: [
      { label: "2026 年 12 月代理购电与工商业电价表通告", url: "https://fzggw.ah.gov.cn/ywdt/tzgg/150750901.html" },
      { label: "省发改委价格处关于分时电价等咨询答复", url: "https://fzggw.ah.gov.cn/content/article/150677291" },
      { label: "皖发改价格〔2025〕302 号政策咨询答复", url: "https://fzggw.ah.gov.cn/content/article/150624691" },
      { label: "302 号文 PDF 公开镜像（政府站下载）", url: "https://www.bozhou.gov.cn/download?siteId=1&id=940783" },
      { label: "安徽现货市场结算实施细则公开 PDF（2025 版）", url: "https://www.ahtlyaq.gov.cn/openness/file_tl/3/202504/20250411eb645aec5d8a40d79aaa500fee6e9113.pdf" },
    ],
    focus: "逐分核对代理购电价 0.40582、系统运行费 0.0854 的 9 项明细、峰谷浮动基数（仅购电价+输配价）、24 时段解耦与位置差值调整。做真实预算用官方 4 位小数单价，同时注意旧版现货细则将在 2027 新规则施行时更替。",
  },
  {
    purpose: "看行业 AI 案例、规则换版动态与证据边界",
    items: [
      { label: "国能安徽与羚羊合作公开报道", url: "https://www.nybsweb.com/shny/20251124/html/content_20251124003006.htm" },
      { label: "安徽现货 6.3 / 6.4 版细则动态报道", url: "https://m.bjx.com.cn/mnews/20261102/1518612.shtml" },
      { label: "全国现货规则修订征求意见反馈公告", url: "https://www.ndrc.gov.cn/hdjl/yjzq/yjfk/dlxhscjbgz/202611/t20261123_1409047_ext.html" },
      { label: "零售市场规则征求意见报道（中国电力新闻网）", url: "https://www.cpnn.com.cn/news/nytt/202611/t20261125_1929122.html" },
      { label: "电力法修订草案征求意见等公告栏（能源局）", url: "https://www.nea.gov.cn/policy/gg.htm" },
    ],
    focus: "区分正式印发的现行规则与仍在征求意见/立法程序中的文本；行业新闻里的“预计提升收益”属于项目方测算，不等同第三方审计后的实盘净收益。",
  },
  {
    purpose: "学时序基础模型与电价强基线",
    items: [
      { label: "Chronos-2 论文（arXiv:2510.15821）", url: "https://arxiv.org/abs/2510.15821" },
      { label: "Pan & Ezzat 电价基础模型对照（2026 v2）", url: "https://arxiv.org/html/2607.02623v2" },
      { label: "Kaljevic 协变量噪声对照（2026 v1）", url: "https://arxiv.org/html/2610.07232v1" },
      { label: "EPF Toolbox（LEAR/DNN 电价基线与公开数据）", url: "https://github.com/jeslago/epftoolbox" },
      { label: "StatsForecast（统计与季节基线库）", url: "https://github.com/Nixtla/statsforecast" },
    ],
    focus: "重点核对输入协变量口径（预报还是实况）、滚动时间切分、预训练集与测试集重叠声明、尖峰工况切片；Pan & Ezzat Table 1 的 MAE 原文未标货币单位，引用时保留原数值并说明。",
  },
  {
    purpose: "学概率情景、CVaR、SPO 与工业柔性优化",
    items: [
      { label: "储能概率预测经济评价（arXiv:2604.19580）", url: "https://arxiv.org/abs/2604.19580" },
      { label: "SPO 原论文 arXiv 全文（From Predictive to Prescriptive Analytics）", url: "https://arxiv.org/abs/1402.5481" },
      { label: "水泥柔性研究（Energy Reports 2026）", url: "https://doi.org/10.1016/j.egyr.2026.109402" },
      { label: "水泥粉磨排程研究（COR 2026）", url: "https://doi.org/10.1016/j.cor.2026.107663" },
    ],
    focus: "SPO 论文给出期刊 DOI 10.1287/mnsc.2020.3922（出版商页面对爬虫有拦截，日常阅读推荐打开上面的 arXiv 全文链接）。关注联合情景相关性、决策后悔值与物理库存/启停约束，不把离线仿真直接外推到实盘。",
  },
  {
    purpose: "查公开电价样例与开源复现项目",
    items: [
      { label: "NYISO 官方数据总目录", url: "https://mis.nyiso.com/public/menu.htm" },
      { label: "NYISO P-2A 日前分区电价（2026-12-15）", url: "https://mis.nyiso.com/public/htm/damlbmp/20261215damlbmp_zone.htm" },
      { label: "NYISO P-4A 实时分区电价（2026-12-15）", url: "https://mis.nyiso.com/public/htm/rtlbmp/20261215rtlbmp_zone.htm" },
      { label: "ISO New England 公开负荷与价格报表目录", url: "https://www.iso-ne.com/isoexpress/web/reports/load-and-demand/-/tree/zone-info" },
      { label: "Power Trading Atlas（公开可见课表目录）", url: "https://github.com/bahayonghang/learning-docs-web/tree/main/src/power-trading" },
    ],
    focus: "先对齐节点/分区名（如 CAPITL 的 PTID 61757）、报价时段（HE）与时区（纽约冬季 EST = UTC−5，夏季 EDT = UTC−4），区分总 LBMP 与能量/阻塞/网损分量。注：原资料提及的 IndustryTSLib 仓库与 issue #50 实测返回 404，非公开可访问。",
  },
];
