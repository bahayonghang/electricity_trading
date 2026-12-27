export type Evidence =
  | "规则核对"
  | "教学模拟"
  | "公开观测价格"
  | "概念插画"
  | "待入职核对";

export interface Chapter {
  id: string;
  file: string;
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
  mathSymbol?: string;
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
  file: string,
  number: string,
  module: string,
  title: string,
  subtitle: string,
  objectives: string[],
  prerequisites: string[],
  articleIds: string[],
  evidence: Evidence[],
  lab?: string,
  minutes = 22,
  heroImage?: { src: string; alt: string; caption: string },
): Chapter => ({
  id,
  file,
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
  unit("meter","00A-meter.md","00A","入门、从零读电表","从电表开始，读懂一度电","先算 500 度电，再算晚峰的一小时账单。",["区分功率和电量","解释实时价改变了哪一行"],[],[],["教学模拟"],undefined,8),
  unit("grid","00B-grid.md","00B","入门、从零读电表","电从哪里来，为什么傍晚会紧张","从变电站到工厂，画出一天的净负荷。",["分辨电流和资金流","识别净负荷晚峰与爬坡"],["meter"],["02-unit-and-sced"],["教学模拟"],undefined,10),
  unit("economics","00C-economics.md","00C","入门、从零读电表","谁在付钱，电价是怎样形成的","从一吨燃料算到一度电。",["计算边际成本","说明价格、容量与环境属性"],["grid"],["01-market-roles"],["教学模拟"],undefined,9),
  unit(
    "market-roles",
    "01-market-roles.md",
    "01",
    "一、市场与账单",
    "一度电的交易之旅",
    "从工厂的合同判断购电路径，沿运行日往前找申报、往后查结算。",
    [
      "画出从年度长协、月度补仓、日前申报、实时平衡到日清月结的全景时间轴，建立“物理潮流”与“金融合同结算”双轨直觉",
      "分清电力调度机构、电力交易机构、电网企业的职责边界，以及一级用户、二级用户与电网代理购电（含 1.5 倍情形）三条购电路径",
      "掌握“过程控制 ↔ 电力交易”八大核心概念同构映射，并能在折叠速查表中定位安徽 2027 年 52 号文关键参数",
    ],
    [],
    ["00-jianghuai-case", "01-market-roles", "01-anhui-rules"],
    ["规则核对", "教学模拟", "概念插画"],
    undefined,
    25,
    {
      src: "./images/concepts/market-chain.webp",
      alt: "概念插画：发电、输电阻塞、工业用电与合同/现货双轨流动",
      caption: "概念插画：物理上电流按电网基尔霍夫定律流动，账目上中长期合同与现货偏差按市场规则分轨清分（示意场景，非精确接线）",
    },
  ),
  unit(
    "nodal-pricing",
    "02-nodal-pricing.md",
    "02",
    "一、市场与账单",
    "同一时刻，为什么两地电价不同",
    "先按成本顺序排队，再给输电线路加一个上限，算出两地增加用电的代价。",
    [
      "准确换算功率 MW、电量 MWh 与度（1 MWh = 1,000 度），解释 5 分钟出清、发电 96 点与安徽用户侧 24 点的衔接关系",
      "通过发电侧多段递增报价阶梯（Bid Stack）与火电最小技术出力底荷，推演净负荷鸭子曲线与深谷负电价的诞生机理",
      "从两区 LP 经济调度与微扰导数 ∂C*/∂D 推出节点边际电价（LMP）和阻塞影子价格，分清 SCUC（MILP 排启停）与 SCED（LP 分出力）",
      "分清节点电价与用户侧统一结算点价，避开二级限价下“披露出清价不变、实际结算价按系数缩小”的回测大坑",
    ],
    ["market-roles"],
    ["02-unit-and-sced"],
    ["教学模拟", "规则核对", "概念插画"],
    "clearing",
    30,
    {
      src: "./images/concepts/bid-stack-clearing.webp",
      alt: "概念插画：新能源、基荷煤电与调峰机组由低到高排成报价阶梯",
      caption: "概念插画：市场按报价从低到高排成阶梯，刚好满足总需求最后一兆瓦的那一级边际机组决定全市场统一出清价",
    },
  ),
  unit(
    "mid-long-term",
    "03-mid-long-term.md",
    "03",
    "一、市场与账单",
    "中长期合同怎样分到每个小时",
    "把合同拆成 24 格，分清分时敞口、年度签约和全年净量。",
    [
      "区分双边协商、集中竞价（统一边际/撮合）、挂牌交易与月内 D−3 滚动撮合的适用时机与定价方式",
      "亲手将年度底仓与月度补仓按平段线、峰平谷比例线、午间光伏凹陷线分解为 24 小时持仓序列 H_t，算出逐时现货敞口 Q_{A,t} − H_t",
      "准确核算安徽 52 号文两道红线：年度签约 ≥ 上年 50%（售电公司按适用缺口增补履约保障）与全年净合同电量 80%～120%（机制量处理须另核）",
    ],
    ["nodal-pricing"],
    ["01-anhui-rules", "03-settlement-equiv"],
    ["规则核对", "教学模拟", "概念插画"],
    "curve-decomp",
    28,
    {
      src: "./images/concepts/mlt-curve-decomp.webp",
      alt: "概念插画：年度长协底仓、月度调仓砌块与顶层日内现货敞口三层叠合",
      caption: "概念插画：年度底仓压住全年大盘风险，月度与滚动交易修平季节/周度偏差，最后把日内精细波动留给现货与柔性调节",
    },
  ),
  unit(
    "settlement-bill",
    "04-settlement-bill.md",
    "04",
    "一、市场与账单",
    "三张电费单分别怎么算",
    "由 4300 元的一小时小票扩到四小时和整月，辨认封顶、尖峰、基本电费与追补。",
    [
      "按安徽 2026 年 12 月官方 110 kV 电价表逐分复算平段 0.6175、高峰 1.0278、低谷 0.3167 与尖峰 1.2072 元/kWh，掌握浮动基数与基本电费（容量 vs 最大需量）选优",
      "手算四小时批发三段式账单（10,300 + 1,880 + 1,530 = 13,710 元）与差价合约等价式，理解 −260 元贷记与批零联动月度净毛利",
      "讲清安徽 2027 四类零售套餐（固定价 ≤30%）、1.6% 二级用户电能量封顶价、用户侧超额收益回收与 136 号文新能源机制电价差价",
      "用 NYISO CAPITL（PTID 61757，2026-12-15 EST）官方公开表核对 09:00 与 18:00 价差翻转，严格区分公开观测价与教学合成电量",
    ],
    ["mid-long-term"],
    ["03-settlement-equiv", "00-evidence-boundaries"],
    ["教学模拟", "公开观测价格", "规则核对"],
    "settlement",
    38,
    {
      src: "./images/concepts/retail-vs-wholesale.webp",
      alt: "概念插画：售电公司在波动的批发现货与平顺的工商业零售套餐之间充当风险缓冲阀",
      caption: "概念插画：售电公司上游用中长期+现货组合采购，下游按固定+浮动套餐向二级用户售电并承担批零错配风险",
    },
  ),
  unit(
    "asof-cutoff",
    "05-asof-cutoff.md",
    "05",
    "二、时点与预测",
    "预测时能看到哪些数据",
    "把发布、到达、冻结和有效时刻排成一条线，再用迟到修订测试预测有没有看到未来。",
    [
      "严格区分 valid_at、published_at、available_at、decision_at 与训练标签到达时刻 label_available_at",
      "熟练写出 SQL / DuckDB ASOF JOIN / Polars join_asof 的正确可见时间回连，杜绝“用 published_at 代替 available_at”的隐蔽泄漏",
      "掌握双向变形防泄漏测试：篡改晚到数据（36℃→99℃）断言 09:30 输出完全不变，推迟截止到 09:40 断言系统正常吸纳新版本",
      "设计带 purge 与 embargo 隔离带的滚动时间切分，以及线上气象源迟到时的自动回退策略",
    ],
    ["settlement-bill"],
    ["04-asof-join", "04-leakage-metamorphic"],
    ["教学模拟", "规则核对", "概念插画"],
    "asof",
    28,
    {
      src: "./images/concepts/asof-timeline.webp",
      alt: "概念插画：决策截止玻璃闸门隔开左侧已入库信息与右侧未到达信号",
      caption: "概念插画：站在 D−1 09:30 决策闸门前，一切 available_at > 09:30 的晚到预报与事后结算单都必须严格不可见",
    },
  ),
  unit(
    "tsfm-benchmark",
    "06-tsfm-benchmark.md",
    "06",
    "二、时点与预测",
    "从上周用电到时序大模型",
    "手算误差，比较 LEAR、LightGBM、PatchTST 和 Chronos。用费用表解释为什么误差较小仍可能更贵。",
    [
      "分清负荷、日前价、实时价、价差（P_RT − P_DA）四类预测靶标，建立 Seasonal Naive → LEAR → LightGBM → TSFM 四级公平擂台",
      "读懂 Chronos-2 的 Y_hist、X_hist、X_future_asof 张量契约、时间注意力+组注意力机制、sinh 反归一化与 13-Patch 滑窗计算",
      "严谨解读 Pan & Ezzat（2026）与 Kaljevic 等（2026）实证边界（未标货币单位、预训练年份重叠、气象预报加噪反噬风险）",
      "透彻算清模型 A（MAE 0.25，13,660 元）为何比策略 B（MAE 0.50，13,330 元）多花 330 元电费",
    ],
    ["asof-cutoff"],
    ["05-tsfm-chronos", "05-fair-benchmark"],
    ["教学模拟", "规则核对"],
    "settlement",
    30,
  ),
  unit(
    "quantiles-risk",
    "07-quantiles-risk.md",
    "07",
    "三、风险与策略",
    "分位数、区间和一起发生的风险",
    "从三种天气开始，逐步读懂分位损失、联合路径和协方差。",
    [
      "从报童问题与一阶导数推导为何非对称 Pinball 损失 L_τ 的最优解恰好收敛到真实 τ 分位数 q_τ",
      "手算离散样本 CRPS 的“准确度 − 1/2 内部散布”两项公式，识别“故意拉宽区间骗取覆盖率”的作弊模型",
      "用模型 G（同向）与模型 J（错位）及 1h 储能算例证明单步边际分位数无法表达跨时段耦合风险",
      "并列推导固定日前基准（3,600 − 10 = 3,590 元）与事后实绩报量基准（3,420 + 170 = 3,590 元）双恒等式，精确算出 155.375 元协方差风险及残差块/Copula/条件扩散生成路径",
    ],
    ["tsfm-benchmark"],
    ["06-joint-scenarios"],
    ["教学模拟"],
    "pinball",
    32,
  ),
  unit(
    "cvar-procurement",
    "08-cvar-procurement.md",
    "08",
    "三、风险与策略",
    "明天报多少电量",
    "同一份概率预测下，比较固定报量、最低均值和尾部风险决策，再改申报边界。",
    [
      "逐格手算 Q ∈ {9, 10, 11} MWh 的期望成本与分数权重截断 CVaR₉₅% / CVaR₈₀%",
      "掌握有效前沿切换几何：解释为何 α=0.95 时三线共交于 (λ*≈0.0542, 3,839.17 元) 直接从 9 跳 11，而 α=0.80 时在 λ ∈ (0.1000, 0.1083) 内 整数候选中 10 MWh 最优",
      "写出 Rockafellar–Uryasev 辅助变量 z_s ≥ C_s − η 的完整线性规划（LP）形式与非预见性（Non-anticipativity）约束",
      "结合安徽工商业用户“报量不报价”与“日前超额偏差收益回收（如 ±15% 容忍带）”，理解监管护栏如何抑制极端虚报套利，以及 SPO 决策导向学习的作用",
    ],
    ["quantiles-risk"],
    ["07-cvar-sp"],
    ["教学模拟", "规则核对"],
    "cvar",
    32,
  ),
  unit(
    "industrial-flex",
    "09-industrial-flex.md",
    "09",
    "三、风险与策略",
    "磨机、储能和虚拟电厂",
    "先逐小时查库存，再检验电池能量、功率、响应与履约。",
    [
      "建立水泥粉磨排产 MILP 模型（2 MW 功率、开机 2h 固定 4 MWh、库容 0–80 t、启动变量 u_t ≥ x_t − x_{t−1}、最小开机 min_up），复算 1,200 / 1,360 / 1,530 元三组最优解",
      "算清储能往返效率 η_rt = 0.81、放电衰减 50 元/MWh（5 分/度）下的净收益（+144 元 vs −9.90 元）与保本放电价 272.22 元/MWh",
      "掌握发改能源〔2025〕357 号文与安徽 52 号文下的 VPP 资质、220 kV 同供区聚合、防基线注水与“逐时段连续达标”考核铁律",
      "建立“车间改排产 → 更新全厂 24h 净负荷预测 → 联动修改日前申报 Q_DA”的批零协同闭环",
    ],
    ["cvar-procurement"],
    ["07-mill-storage-vpp"],
    ["教学模拟", "规则核对", "概念插画"],
    undefined,
    34,
    {
      src: "./images/concepts/flex-dispatch.webp",
      alt: "概念插画：左侧连续运转回转窑基荷、中央球磨机与熟料粉仓缓冲、右侧厂区储能柜协同移峰",
      caption: "概念插画：刚性回转窑 24 小时不停炉，柔性价值来自球磨机料仓的时间蓄水池与储能柜的削峰填谷",
    },
  ),
  unit(
    "drift-ops",
    "10-drift-ops.md",
    "10",
    "四、运维与回放",
    "预测失准时先查什么",
    "区分计量故障、规则变化和预测漂移，理解小样本告警与区间校准。",
    [
      "利用五类故障分诊矩阵区分数据损坏、协变量漂移 P(X)、概念漂移 P(y|X) 与结算规则切换，熟记每类的第一步动作与严禁动作",
      "算清小样本覆盖率二项分布波动（20 中 12 的偶然概率 3.21%）与统一符号的 PSI 公式（基准 p_i、新窗口 q_i，得 0.1695）",
      "落地“修输入与规则配置 → 保形残差区间重校准 → 审批制重训权重”三层更新机制，将政策参数存入带 effective_from 的版本化配置表",
      "严守生产七层架构、20 号令第 16 条禁止集中报价红线，明确 LLM 仅做条款检索与复盘解释、绝不算钱不直连报单",
    ],
    ["industrial-flex"],
    ["08-drift-triage"],
    ["教学模拟", "规则核对", "概念插画"],
    "drift",
    28,
    {
      src: "./images/concepts/production-boundary.webp",
      alt: "概念插画：现代电力交易风控工作站，左侧预测监控面板，中央确定性规则校验与工程师授权，右侧执行与清分闭环",
      caption: "概念插画：正式生产环境中，任何算法建议都必须穿过确定性物理/合规校验与人工授权闸门才能进入执行台账",
    },
  ),
  unit(
    "audit-replay",
    "11-audit-replay.md",
    "11",
    "四、运维与回放",
    "怎样重放一笔交易",
    "用时点和版本串联五张表，核对建议、提交、出清与结算，分解四组对照的节省额。",
    [
      "设计决策请求、特征快照、发行预测、策略结果、实际与账单五表主外键 Schema，坚持 proposed / approved / executed 三列分离",
      "用 A/B/C/D 单变量对照矩阵剥离“预测升级净收益（A−B）”与“策略升级净收益（A−C）”，理解为何低价/负电价场景严禁用 MAPE 做验收主指标",
      "输出预测、概率、决策三张独立成绩单，执行“零泄漏、独立对账一致、硬约束零违约、同快照可复现、断数安全降级”五道上线一票否决门槛",
      "建立可靠的开源依赖选型表（Power Trading Atlas、EPF Toolbox、StatsForecast、Chronos-2），彻底剔除 404 失效仓库依赖",
    ],
    ["drift-ops"],
    ["09-audit-schema", "09-repo-reuse"],
    ["教学模拟", "待入职核对", "概念插画"],
    undefined,
    28,
    {
      src: "./images/concepts/audit-five-cards.webp",
      alt: "概念插画：五张互锁数据审计档案卡与下方四象限单变量归因天平",
      caption: "概念插画：五张血缘关联表锁死每一次决策时的可见输入与三数分离结果，让事后复盘不再是一笔糊涂账",
    },
  ),
  unit(
    "python-lab",
    "12-python-lab.md",
    "12",
    "五、实战与通关",
    "用 Python 复算与回放",
    "从独立脚本到可下载的模拟工厂，分步运行公开电价、真实模型和日内排产实验。",
    [
      "运行模块化重构后的零依赖 power_market_lab.py，核对两区精确 LP、中长期曲线分解、13,710 元账单、NYISO Decimal、CVaR 与粉磨排产全部断言",
      "使用 uv 一键运行 industrial_trading_pipeline 四步工业级流水线（as-of 快照与变形测试 → Seasonal/LAD/分位数预测 → 残差块联合情景 → HiGHS 24h 随机规划与粉磨储能 MILP）",
      "读懂如何把线性化后的 CVaR 辅助变量 z_s、粉磨二元启停 x_t/u_t 与储能充放电状态塞进 scipy.optimize.milp 稀疏约束矩阵，并完成三组动手改参实验",
    ],
    ["settlement-bill", "asof-cutoff", "cvar-procurement", "industrial-flex"],
    ["03-settlement-equiv", "04-asof-join", "07-cvar-sp", "07-mill-storage-vpp"],
    ["教学模拟", "公开观测价格"],
    undefined,
    35,
  ),
  unit(
    "roadmap-week1",
    "13-roadmap-week1.md",
    "13",
    "五、实战与通关",
    "第一周怎样学，之后怎样练",
    "第一周用纸笔与浏览器完成七项练习，再按八周工程路线逐步练习建模和复核。",
    [
      "按 8 周渐进路线推进学习，每周明确核心任务、对应章节与可运行/可对账的验收交付物",
      "掌握入职首周必问的 5 个核心问题（经营主体身份、真实考核基准、各源数据 available_at 延迟、现网基线逻辑、人工审批与回退链路）",
      "理解“先要脱敏日清月结单、后看模型代码”的工程铁律，明确前 3 个工作日优先申请的 5 份脱敏材料清单",
    ],
    ["market-roles", "audit-replay"],
    ["00-jianghuai-case", "09-audit-schema"],
    ["待入职核对"],
    undefined,
    20,
  ),
  unit(
    "answers-sources",
    "14-answers-sources.md",
    "14",
    "五、实战与通关",
    "术语、分步答案和毕业题",
    "先写假设再看解答。最后提交一份完整的 24 小时决策单。",
    [
      "使用《全站数学符号与量纲一页通》随时核对 MW/MWh/kWh、元/MWh 与元/度、L_τ、CVaR_α(z_s) 与 PSI(p_i, q_i) 的标准记号",
      "快速辨析节点价 vs 统一结算点价、披露价 vs 结算价、50% vs 30% vs 80%–120%、履约保函 vs 偏差回收、协变量漂移 vs 概念漂移等 21 组高频考点",
      "独立完成练习 1～14 交互式折叠题库（点击单题才展开代入推导详解，彻底告别被动剧透），并能从 8 组已核验一手政策/论文入口溯源原文",
    ],
    [],
    ["00-evidence-boundaries"],
    ["规则核对", "公开观测价格"],
    undefined,
    30,
  ),
  unit("industry-outlook","15-industry-outlook.md","15","六、行业与研究","行业展望｜风光装机接近一半，工厂晚班的电会更便宜吗？","辨认统计口径与未来假设。",["分开装机和发电量","核对政策目标和已实现结果"],["economics"],["00-evidence-boundaries"],["规则核对"]),
  unit("research-lab","16-research-lab.md","16","六、行业与研究","六个可以推翻的研究假设","用六个小实验检查潮流、概率、迁移与决策的边界。",["建立反例和比较基线","复跑并解释负结果"],["python-lab"],["07-cvar-sp"],["教学模拟"]),
];

export const LEGACY_CHAPTER_ALIASES: Record<string, string> = {
  "decision-opt": "cvar-procurement",
};

export const chapterGroups: ChapterGroup[] = [
  {title:"入门、从零读电表",ids:["meter","grid","economics"]},
  {
    title: "一、市场与账单",
    ids: ["market-roles", "nodal-pricing", "mid-long-term", "settlement-bill"],
  },
  {
    title: "二、时点与预测",
    ids: ["asof-cutoff", "tsfm-benchmark"],
  },
  {
    title: "三、风险与策略",
    ids: ["quantiles-risk", "cvar-procurement", "industrial-flex"],
  },
  {
    title: "四、运维与回放",
    ids: ["drift-ops", "audit-replay"],
  },
  {
    title: "五、实战与通关",
    ids: ["python-lab", "roadmap-week1", "answers-sources"],
  },
  {title:"六、行业与研究",ids:["industry-outlook","research-lab"]},
];

export const learningPaths: LearningPath[] = [
  {
    id: "week-one",
    title: "从电表到第一张采购单",
    description: "从一度电的全周期故事线出发，一口气打通阶梯出清、中长期 24h 曲线分解、13,710 元三段式账单与四时钟防泄漏底线。",
    audience: "零基础读者 · 无需编程",
    ids: ["meter","grid","economics","market-roles", "nodal-pricing", "mid-long-term", "settlement-bill","industry-outlook"],
    outcome: "能独立手算 110 kV 到户电费单、中长期 80%–120% 考核带与四小时批发账单，并解释三个购电身份的区别。",
  },
  {
    id: "forecasting",
    title: "工业时序大模型研发：公平擂台与联合情景",
    description: "从严格 available_at 快照出发，走通 Seasonal/LEAR/LightGBM 强基线、Chronos-2 组注意力张量、CRPS/协方差联合情景与线上漂移分诊。",
    audience: "主攻负荷预测、现货电价预测与时序基础模型（TSFM）落地",
    ids: ["asof-cutoff", "tsfm-benchmark", "quantiles-risk", "drift-ops", "audit-replay", "python-lab"],
    outcome: "能在同一时点比较模型，区分统计误差与采购节省。",
  },
  {
    id: "strategy",
    title: "交易策略与工业柔性：CVaR 购电 + 粉磨储能 MILP",
    description: "把联合概率情景送入 CVaR 随机规划、水泥粉磨排产、厂区储能与虚拟电厂连续履约，跑通 SciPy HiGHS 24h 联合求解与五表审计。",
    audience: "主攻交易报价策略、工业负荷柔性调度、虚拟电厂或风控复盘",
    ids: ["mid-long-term", "settlement-bill", "cvar-procurement", "industrial-flex", "audit-replay", "roadmap-week1"],
    outcome: "能算清双切换点 λ* 与偏差收益回收护栏，用 HiGHS 求解零违约排产+申报联动方案，并完成入职首周现场调研。",
  },
];

export const glossary: GlossaryItem[] = [
  {term:"一度电", symbol:"kWh", definition:"功率 1 kW 持续 1 小时消耗的电量。1000 度等于 1 MWh。", target:"meter"},
  {term:"功率因数",symbol:"PF",definition:"有功功率与视在功率的比。电费计算还须查计量和合同口径。",target:"grid"},
  {term:"爬坡",symbol:"Ramp",definition:"单位时间内出力或负荷能改变多少。MW 与 MW/h 是不同单位。",target:"grid"},
  {term:"边际成本",symbol:"MC",definition:"给定当前工况，增加一点产量对应的成本增量除以产量增量。",target:"economics"},
  {term:"尾均值",symbol:"CVaR",definition:"按概率从贵到便宜截取最坏的一段，边界情景只取剩余的概率质量。",target:"cvar-procurement"},
  {term:"分块自助法",symbol:"Block bootstrap",definition:"成块重取相邻时段，保留块内相关性。估计区间依赖样本和块长。",target:"tsfm-benchmark"},
  {term:"有功与无功",symbol:"P / Q",definition:"有功与能量转换相关，无功与交流电磁场的能量交换相关。",target:"grid"},

  { term: "电力中长期交易", symbol: "Mid-Long Term (MLT)", mathSymbol: "H_t, K_t", definition: "提前数年、年度、月度或月内（如 D−3）约定电量和价格的批发交易，核心作用是锁定底仓成本、规避现货巨幅波动，必须按约定分解曲线拆到每日 24 时段执行。", target: "mid-long-term" },
  { term: "24 时段中长期分解曲线", symbol: "24-hour decomposition profile", mathSymbol: "H_t = Q_{\\text{MLT}} w_t", definition: "把一笔年度或月度总电量按 24 个小时权重 w_t（∑w_t=1，如平段均匀线、峰谷比例线、午间光伏凹陷线）拆成每小时持仓 H_t，它是连接中长期与现货三段式结算的唯一桥梁。", target: "mid-long-term" },
  { term: "年度 50% 签约与 80%–120% 净合同带", symbol: "Anhui 2027 MLT", definition: "区分年度签约与全年累计净量。52 号第 9 页年度缺口增补适用于售电公司。机制量口径另核。", target: "mid-long-term" },
  { term: "电力现货市场（日前与实时）", symbol: "Day-Ahead (DA) & Real-Time (RT)", mathSymbol: "P_{\\text{DA},t}, P_{\\text{RT},t}", definition: "日前市场在 D−1 根据次日 24/96 时段申报与电网安全约束集中出清形成日前计划与日前价；实时市场在 D 日运行中按 5/15 分钟滚动纠偏超欠发与负荷波动并形成实时价。", target: "nodal-pricing" },
  { term: "发电侧分段报价阶梯", symbol: "Stepwise Merit-Order Bid Stack", mathSymbol: "b_1 \\le b_2 \\le \\dots \\le b_M", definition: "发电企业将可用容量拆成若干单调非递减的价格-容量阶梯申报；调度把全网报价段从低到高排序，切到刚好满足总需求的那一段即为决定市场出清价的边际机组。", target: "nodal-pricing" },
  { term: "火电最小技术出力与负电价", symbol: "Must-run floor & Negative price", mathSymbol: "P_{\\min}^{\\text{thermal}},\\; P_{\\text{clear}} < 0", definition: "煤电机组不停炉必须维持的最低出力（如 30%～40% 额定功率）。当午间或节假日总负荷极低、扣掉火电最小出力后新能源仍供过于求且报负价争抢消纳空间时，边际出清价就会跌成负数。", target: "nodal-pricing" },
  { term: "零售市场与四类零售套餐", symbol: "Retail market & packages", definition: "售电公司向二级工商业用户售电的市场。安徽 2027 零售指南设固定价格（占比 ≤30%）、市场均价+浮动（浮动 ≥1 元/MWh）、固定+浮动组合、绿电四类套餐，均须约定 24 时段含税价。", target: "settlement-bill" },
  { term: "二级用户电能量封顶价（1.6% 上浮）", symbol: "Retail energy price cap", mathSymbol: "P_{cap}=0.8p+0.2m+f+0.016b", definition: "按用户分时电量加权本公司和市场对应价格 p、m，加允许费用单价 f 与规定基准 b 的 1.6%。", target: "settlement-bill" },
  { term: "一级用户与二级用户", symbol: "Direct vs Secondary user", definition: "一级用户直接注册进入批发市场报量结算、自担中长期与现货波动；二级用户不进批发池，通过与一家售电公司签零售套餐买电。", target: "market-roles" },
  { term: "电网代理购电（含 1.5 倍情形）", symbol: "Grid proxy procurement", definition: "暂未直接入市也未签售电公司的工商业用户由电网企业代理购电；已直接参与市场又无正当理由退回代理购电等情形，按规定执行 1.5 倍代理购电价格。", target: "settlement-bill" },
  { term: "虚拟电厂", symbol: "Virtual Power Plant (VPP)", definition: "聚合分布式电源、可调工业负荷与储能参与系统调节和市场交易的经营主体。发改能源〔2025〕357 号要求购售电业务具备售电资质、现货聚合资源原则上位于同一出清节点，跨节点须另核许可条件。", target: "industrial-flex" },
  { term: "功率与电量（量纲铁律）", symbol: "Power vs Energy", mathSymbol: "E\\,[\\text{MWh}] = P\\,[\\text{MW}] \\times \\Delta t\\,[\\text{h}]", definition: "功率 MW 是瞬时速率，电量 MWh 是时间积分（1 MWh = 1,000 kWh = 1,000 度电；100 元/MWh = 0.10 元/度 = 1 毛/度；50 元/MWh = 0.05 元/度 = 5 分/度）。15 分钟（0.25h）维持 2 MW 耗电 0.5 MWh。", target: "nodal-pricing" },
  { term: "96 点与 24 点曲线", symbol: "96-point vs 24-point", definition: "一天 24 小时按 15 分钟一格共 96 点（安徽发电侧上网计量粒度），按 1 小时一格共 24 点（安徽用户侧分时结算粒度）；现货实时出清常每 5 分钟算一次再聚合为 15 分钟/小时结算价。", target: "nodal-pricing" },
  { term: "净负荷与鸭子曲线", symbol: "Net load & Duck curve", mathSymbol: "D_{\\text{net},t} = D_{\\text{total},t} - P_{\\text{RE},t}", definition: "系统总负荷扣除风光等波动性新能源出力后，需要常规可控电源顶上的剩余负荷。高比例光伏使午间净负荷深陷如鸭腹（电价极低），日落时净负荷陡增如鸭颈（电价飙升）。", target: "nodal-pricing" },
  { term: "统一边际出清（Pay-as-Cleared）", symbol: "Uniform marginal clearing", definition: "同一无阻塞出清区内的所有中标机组统一按最后一台边际中标机组的报价结算，从而激励发电机组按真实边际燃料成本报价，避免按各自报价结算（Pay-as-Bid）下的猜价抬价博弈。", target: "nodal-pricing" },
  { term: "节点边际电价", symbol: "Locational Marginal Price (LMP)", mathSymbol: "\\text{LMP}_i = \\frac{\\partial C^*}{\\partial D_i}", definition: "在满足全网功率平衡和输电通道安全约束前提下，节点 i 增加 1 MW 负荷所引起的系统最小总发电成本一阶增量，可分解为系统能量分量 + 输电阻塞分量（+ 网损分量）。", target: "nodal-pricing" },
  { term: "影子价格（拉格朗日对偶乘子）", symbol: "Shadow price / Dual multiplier", mathSymbol: "\\mu_{\\text{line}} = -\\frac{\\partial C^*}{\\partial F_{\\max}}", definition: "线性规划中某条紧约束放宽 1 单位能降低的目标成本。两区阻塞算例中联络线上限放宽 1 MW 可用 200 元电替掉 450 元电，影子价格恰为两区 LMP 价差 250 元/MWh。", target: "nodal-pricing" },
  { term: "输电阻塞", symbol: "Transmission congestion", mathSymbol: "|f_{\\ell}| = F_{\\ell,\\max}", definition: "跨区潮流触及线路热稳定或安全极限，低价区有富余发电能力也送不过去，迫使受端高价区启用本地贵机组，从而在两地之间劈开节点电价。", target: "nodal-pricing" },
  { term: "SCUC 与 SCED", symbol: "Unit Commitment vs Economic Dispatch", definition: "SCUC（安全约束机组组合）用混合整数线性规划（MILP）决定未来各时段哪些机组开机/停机；SCED（安全约束经济调度）在启停固定后用连续线性规划（LP）分配各机组出力并由对偶乘子算出 LMP。", target: "nodal-pricing" },
  { term: "统一结算点价与结算参考点", symbol: "Unified settlement point price", definition: "为避免同省工商业用户因物理地理位置不同承受悬殊阻塞价差，用户侧现货结算通常采用全网发电节点加权汇总的统一结算点价；中长期差价合约锚定的价格坐标称为结算参考点。", target: "settlement-bill" },
  { term: "披露出清价与结算价（二级限价）", symbol: "Published vs Settled price", definition: "当现货市场累计均价触发二级限价保护时，交易平台对外披露的出清价可能维持原值以保留真实供需信号，但财务实际结算单价按规则折算缩小——做收益回测必须核对取的是结算价字段！", target: "nodal-pricing" },
  { term: "批发三段式结算与差价合约等价", symbol: "Three-part settlement & CfD equivalence", mathSymbol: "C_t = H_t K_t + (Q_{\\text{DA},t}-H_t)P_{\\text{DA},t} + (Q_{A,t}-Q_{\\text{DA},t})P_{\\text{RT},t}", definition: "中长期合同照付不议（H·K）、日前差量按日前价结、实时偏差按实时价结；在参考点与时段口径一致时，恒等于“全电量现货采购 + 中长期相对日前价的差价退补 H(K−P_DA)”。", target: "settlement-bill" },
  { term: "实时−日前价差（本站统一符号约定）", symbol: "RT-DA Price Spread", mathSymbol: "\\Delta P_t = P_{\\text{RT},t} - P_{\\text{DA},t}", definition: "本站全篇统一定义价差 ΔP = P_RT − P_DA，此时相对事后完美申报的偏差后悔值恒为 (Q_A − Q_DA) × ΔP（正数代表多花钱）。读外部报告时务必先核对对方是否定义相反。", target: "settlement-bill" },
  { term: "报量不报价与日前超额偏差收益回收", symbol: "Quantity-only bidding & Deviation clawback", definition: "安徽等省现货中工商业用户/售电公司在日前只报 24 时段用电量、不报价格（作为价格接受者出清）；若日前申报量大幅偏离实际用电去套取日前-实时价差，超出容忍带（如 ±15%）的套利盈余将被市场运营规则回收，亏损自担。", target: "cvar-procurement" },
  { term: "日清月结与 24 时段解耦结算", symbol: "Daily clearing, monthly settlement", definition: "每日跑出分时段清分账单供核对（日清），月底汇总加上市场运营分摊返还与调平项出具正式发票依据（月结）；未参与现货连续结算的主体按 24 时段解耦规则处理。", target: "settlement-bill" },
  { term: "位置差值调整", symbol: "Location difference adjustment", definition: "衔接发电侧节点电价、中长期参考结算点价格与用户侧统一结算点价格之间结构性差额的专门清分调整科目。", target: "settlement-bill" },
  { term: "两部制到户电费（电度 + 基本 + 力调）", symbol: "Two-part industrial tariff", definition: "100/315 kVA 及以上大工业执行两部制：电度电费（购电+输配+线损+系统运行费+政府基金）+ 基本电费（按变压器容量 25.5 元/kVA·月或最大需量 40.8 元/kW·月择优）± 功率因数力调电费。", target: "settlement-bill" },
  { term: "系统运行费用（9 项明细）", symbol: "System operation charges", definition: "按用电量分摊或分享的政策性系统成本，安徽 2026 年 12 月为 0.0854 元/kWh，内含煤电容量电费（0.0370）、新能源 136 号文机制差价（0.0236）、抽蓄容量费（0.0071）、峰谷损益（0.0348）、交叉补贴（−0.0214）等。", target: "settlement-bill" },
  { term: "峰谷浮动基数（安徽分时规则）", symbol: "TOU floating base", mathSymbol: "P_{\\text{base}} = P_{\\text{energy}} + P_{\\text{trans}}", definition: "安徽行政峰谷浮动系数（12 月高峰 ×1.843、低谷 ×0.382、尖峰在高峰基础上再 +20%）只乘在“购电价 + 电度输配电价”上；上网线损、系统运行费和政府基金绝不参与浮动；12 月中午 12:00–14:00 为低谷。", target: "settlement-bill" },
  { term: "新能源可持续发展价格结算机制（136 号文）", symbol: "Doc. 136 Mechanism Price", definition: "发改价格〔2025〕136 号文核心机制：新能源全量入市交易，纳入机制的电量按机制电价与市场交易均价做差价多退少补，差额计入全体工商业用户的系统运行费用；2025-06-01 划断存量与增量，机制电量不重复拿绿证收益，不得将配置储能作为新建项目前置条件。", target: "settlement-bill" },
  { term: "煤电容量电价（1501 号文）", symbol: "Coal capacity tariff", definition: "发改价格〔2023〕1501 号确立煤电两部制电价，全国统一固定成本回收基数为 330 元/(kW·年)，按规定比例通过系统运行费用向工商业用户分摊回收，使煤电现货电能量报价回归纯边际燃料成本。", target: "settlement-bill" },
  { term: "绿电双价格与“三取小”", symbol: "Green electricity & 3-way min", definition: "绿电合同分别列明电能量价格与绿证（环境价值）价格；安徽规则对环境价值按合同约定电量、发电侧上网电量、用电侧实际电量“三取小”结算，防止超额兑现。", target: "settlement-bill" },
  { term: "履约保障（保函/保证金/保险）", symbol: "Performance guarantee", mathSymbol: "\\max(Q_{\\text{est}}\\times 0.01,\\; 200\\text{ 万元})", definition: "售电公司入市提交的信用担保额度（非违约不扣划，不同于直接罚款）。安徽基础标准为预计年售电量 × 1 分/kWh 且最低 200 万元；年度长协未满 50% 或新增固定价套餐需按 5 分/kWh 增补。", target: "market-roles" },
  { term: "四个时钟（时点数据合同）", symbol: "Four timestamps contract", mathSymbol: "t_{\\text{valid}},\\, t_{\\text{pub}},\\, t_{\\text{avail}},\\, t_{\\text{dec}}", definition: "valid_at 是数据描述的物理时刻；published_at 是外部机构发布时刻；available_at 是真正写入你数据库可读的入库时刻；decision_at 是冻结特征提交报单的截止时刻。", target: "asof-cutoff" },
  { term: "可见时间回连（As-Of Join）", symbol: "Point-in-time as-of join", mathSymbol: "t_{\\text{avail}} \\le t_{\\text{dec}}", definition: "构造历史训练或回放快照时，对每个业务键严格筛选 available_at ≤ decision_at 的记录并取最新入库版本，彻底消灭“用事后修订版或晚到预报训练”的未来信息泄漏。", target: "asof-cutoff" },
  { term: "标签可用时间与隔离带", symbol: "label_available_at & Purge/Embargo", definition: "实测电量或正式结算价（训练标签 y）也有延迟到达时刻 label_available_at；滚动重训时必须确保训练样本标签已到达，并在训练窗与测试窗之间留出跨越最大滞后阶数的隔离带。", target: "asof-cutoff" },
  { term: "双向变形防泄漏测试", symbol: "Metamorphic anti-leakage test", definition: "借鉴水泥软测量 f-CaO 化验滞后保护的自动化单元测试：① 极端篡改 available_at > decision_at 的记录，断言模型快照与输出逐位不变；② 将 decision_at 推过 available_at，断言新记录被正常采用。", target: "asof-cutoff" },
  { term: "季节基线与 LEAR 强基线", symbol: "Seasonal Naive & LEAR", definition: "季节基线直接取昨日/上周同小时值；LEAR（LASSO Estimated AutoRegressive）用多天价格滞后、日历哑变量与可见负荷/风光预报做 L1 正则稀疏回归，配合 LightGBM 构成检验一切深度大模型的必过门槛。", target: "tsfm-benchmark" },
  { term: "时序基础模型与零样本推理", symbol: "TSFM & Zero-shot inference", definition: "在海量跨领域序列上预训练的基础模型（如 Chronos-2、TimesFM）。零样本指不在本地数据上微调梯度，但推理时仍必须喂入历史上下文 Y_hist（及可选合法协变量）。", target: "tsfm-benchmark" },
  { term: "Patch 切块与组注意力", symbol: "Patching & Group Attention", mathSymbol: "N_{\\text{patch}} = \\lfloor (L-P)/S \\rfloor + 1", definition: "把连续时间步切成长度为 P、步长为 S 的局部块降低注意力复杂度；Chronos-2 用时间注意力建序列内依赖，用组注意力在目标序列与外生协变量之间交互信息。", target: "tsfm-benchmark" },
  { term: "分位数与非对称 Pinball 损失", symbol: "Quantile & Pinball Loss", mathSymbol: "L_{\\tau}(y, q_{\\tau}) = \\max(\\tau(y-q_{\\tau}), (\\tau-1)(y-q_{\\tau}))", definition: "τ 分位数满足 P(Y ≤ q_τ) = τ。Pinball 损失对报低（y > q_τ）按斜率 τ 惩罚、对报高（y < q_τ）按斜率 1−τ 惩罚，期望损失最小化的一阶条件恰好导出真实 τ 分位数。", target: "quantiles-risk" },
  { term: "连续分级概率评分（CRPS）", symbol: "Continuous Ranked Probability Score", mathSymbol: "\\text{CRPS}(F, y) = \\mathbb{E}|X-y| - \\frac{1}{2}\\mathbb{E}|X-X'|", definition: "与原始物理量同单位的全身分布打分（越小越好）：第一项惩罚预测偏离真值，第二项奖励预测分布紧凑锐利；若模型退化为单点确定性预测，CRPS 精确退化为 MAE。", target: "quantiles-risk" },
  { term: "边际分布与联合情景轨迹", symbol: "Marginal quantiles vs Joint trajectories", definition: "边际分位数只管每个小时各自的高低分布；联合情景轨迹保留跨小时自相关（连续高价时长）与跨变量耦合（高温同时推高负荷与实时电价），是随机规划与储能排产的必需输入。", target: "quantiles-risk" },
  { term: "负荷—价差协方差风险", symbol: "Load-Spread Covariance", mathSymbol: "\\mathbb{E}[g\\cdot d] = \\mathbb{E}[g]\\mathbb{E}[d] + \\text{Cov}(g, d)", definition: "偏差电量 g = y − Q_DA 与实时价差 d = P_RT − P_DA 往往在极端天气同向冲高（Cov > 0）；若错误假设两者独立分开取均值相乘，在 18:00 算例中会漏算 155.375 元真实风险。", target: "quantiles-risk" },
  { term: "条件风险价值与 R–U 线性化", symbol: "CVaR & Rockafellar–Uryasev LP", mathSymbol: "\\text{CVaR}_{\\alpha}(C) = \\min_{\\eta}\\left\\{\\eta + \\frac{1}{1-\\alpha}\\sum_s p_s z_s\\right\\}", definition: "最坏 (1−α) 概率质量尾部情景的加权平均成本（离散分布需对跨界情景做分数权重截断）。引入阈值 η 和非负超额变量 z_s ≥ C_s − η 后，可直接化为标准线性规划求解。", target: "cvar-procurement" },
  { term: "非预见性约束", symbol: "Non-anticipativity constraint", mathSymbol: "Q_{\\text{DA},s} = Q_{\\text{DA}},\\; \\forall s", definition: "两阶段随机规划的因果铁律：站在 D−1 申报时刻不知道明天哪个情景 s 会发生，第一阶段决策 Q_DA 对所有情景只能取同一个值，不能替每个情景定制“事后诸葛亮”报单。", target: "cvar-procurement" },
  { term: "决策导向学习（SPO）", symbol: "Smart Predict-then-Optimize", definition: "不以全时段等权 MSE/MAE 训练预测器，而是将下游优化问题的决策后悔值（Decision Regret）或其凸代理损失反传给预测模型，把算力集中在能改变开关动作与申报边界的敏感时段。", target: "cvar-procurement" },
  { term: "水泥刚性烧成与柔性粉磨 MILP", symbol: "Kiln rigidity vs Cement mill MILP", mathSymbol: "I_t = I_{t-1} + 40 x_t - d_t", definition: "回转窑高温连续热工过程属于刚性基荷；生料磨/水泥磨具备料仓缓冲 [0, I_max]，可用二元启停变量 x_t、启动标志 u_t ≥ x_t − x_{t−1} 和最小连续开机约束构建 MILP 错峰移谷。", target: "industrial-flex" },
  { term: "协变量漂移与概念漂移", symbol: "Covariate shift vs Concept drift", mathSymbol: "P(X)\\text{ 变 vs } P(y\\mid X)\\text{ 变}", definition: "协变量漂移是输入分布变了（如盛夏酷暑气温右移）但物理规律未变；概念漂移是相同输入对应的输出映射变了（如产线技改扩产或市场出清限价规则改版）。", target: "drift-ops" },
  { term: "群体稳定性指标（本站统一记号）", symbol: "Population Stability Index (PSI)", mathSymbol: "\\text{PSI} = \\sum_{i=1}^{B} (q_i - p_i)\\ln\\frac{q_i}{p_i}", definition: "全站统一记 p_i 为历史基准分布第 i 个分箱占比、q_i 为当前监控窗口占比（对偶对称非负，零频箱做平滑或合并）。经验上 PSI < 0.10 稳定，0.10～0.25 需排查，> 0.25 显著偏移。", target: "drift-ops" },
  { term: "五表审计与三数分离", symbol: "5-Table Audit & 3-Quantity Split", mathSymbol: "Q^{\\text{prop}},\\, Q^{\\text{appr}},\\, Q^{\\text{exec}}", definition: "用决策请求、特征快照、发行预测、策略结果、实际与账单五张表全程留痕；策略表严格分列模型建议量、风控批准量与市场成交量，绝不混用。", target: "audit-replay" },
  { term: "A/B/C/D 单变量归因与 MAPE 陷阱", symbol: "A/B/C/D Attribution & MAPE Pitfall", definition: "固定信息集与结算器，用（旧预+旧策、新预+旧策、旧预+新策、新预+新策）四组对照拆清预测与策略各自净省多少钱；现货电价含 0 或负值时 MAPE 分母趋零爆炸，验收一律改用 MAE/CRPS 与账单净成本。", target: "audit-replay" },
];

export const primarySources: PrimarySourceGroup[] = [
  {
    purpose: "查全国电力市场基本规则（国家发改委、国家能源局）",
    items: [
      { label: "电力市场运行基本规则（2024 年第 20 号令）", url: "https://zfxxgk.ndrc.gov.cn/wap/iteminfo.jsp?id=20379" },
      { label: "电力中长期市场基本规则（发改能源规〔2025〕1656 号）", url: "https://www.ndrc.gov.cn/xxgk/zcfb/ghxwj/202512/t20251226_1402666.html" },
      { label: "电力市场计量结算基本规则（发改能源规〔2025〕976 号）", url: "https://zfxxgk.ndrc.gov.cn/web/iteminfo.jsp?id=20533" },
      { label: "电力现货市场基本规则（试行）（发改能源规〔2023〕1217 号）", url: "https://zfxxgk.ndrc.gov.cn/web/iteminfo.jsp?id=20272" },
    ],
    focus: "核对经营主体定义（含虚拟电厂、新型储能）、第 16 条禁止串通集中报价红线、中长期按曲线分解、日清月结及正式结算依据法律地位。",
  },
  {
    purpose: "查新能源 136 号文机制电价、分时电价、煤电容量电价与虚拟电厂 357 号文",
    items: [
      { label: "新能源电价市场化改革（发改价格〔2025〕136 号原文）", url: "https://www.ndrc.gov.cn/xwdt/tzgg/202502/t20250209_1396067_ext.html" },
      { label: "136 号文官方政策问答（中国政府网）", url: "https://www.gov.cn/zhengce/202502/content_7002974.htm" },
      { label: "进一步完善分时电价机制（发改价格〔2021〕1093 号）", url: "https://www.ndrc.gov.cn/xwdt/tzgg/202107/t20210729_1292068_ext.html" },
      { label: "建立煤电容量电价机制（发改价格〔2023〕1501 号）", url: "https://www.ndrc.gov.cn/xxgk/zcfb/tz/202311/t20231110_1361897_ext.html" },
      { label: "加快推进虚拟电厂发展指导意见（发改能源〔2025〕357 号）", url: "https://www.ndrc.gov.cn/xxgk/zcfb/tz/202504/t20250411_1397162_ext.html" },
    ],
    focus: "核对 136 号文差价进系统运行费、2025-06-01 存增量分界、取消强制配储；煤电 330 元/(kW·年) 容量电价；VPP 售电资质与同节点聚合要求。",
  },
  {
    purpose: "查安徽 2027 交易方案（52 号文）、现货转正与 2027 三大交易指南",
    items: [
      { label: "安徽省 2027 年电力市场化交易方案（皖能源电力〔2026〕52 号 PDF）", url: "https://yuandian.space/policy-originals/anhui-2a4e3f9c2d.pdf" },
      { label: "安徽电力现货市场转正式运行通告（安徽省发改委）", url: "https://fzggw.ah.gov.cn/ywdt/tzgg/150669861.html" },
      { label: "安徽现货转正式运行监管动态（华东能源监管局）", url: "https://hdj.nea.gov.cn/dtyw/jgdt/202609/t20260909_308441.html" },
      { label: "安徽 2027 年电力中长期交易实施指南（全文转载）", url: "https://m.bjx.com.cn/mnews/20261221/1524900.shtml" },
      { label: "安徽 2027 年电力零售市场交易实施指南（全文转载）", url: "https://m.bjx.com.cn/mnews/20261221/1524906.shtml" },
    ],
    focus: "逐页核对 0.3844 燃煤基准价、50% 年度长协底线、30% 固定套餐上限、80%～120% 净交易考核（0.11532 元/度）、1.6% 封顶价、180 亿度售电规模上限与亏损超 500 万削减机制。",
  },
  {
    purpose: "核对安徽月度代理购电表、分时浮动基数与现货结算细则",
    items: [
      { label: "安徽省 2026 年 12 月电网代理购电与工商业电价表通告", url: "https://fzggw.ah.gov.cn/ywdt/tzgg/150750901.html" },
      { label: "省发改委价格处关于工商业分时电价浮动基数答复", url: "https://fzggw.ah.gov.cn/content/article/150677291" },
      { label: "皖发改价格〔2025〕302 号分时电价政策咨询答复", url: "https://fzggw.ah.gov.cn/content/article/150624691" },
      { label: "安徽代理购电电价表附注（302 号分时系数）", url: "https://www.ahgc.gov.cn/file_cz/2/202604/20260409e07d3b65b56c4421bd8fb8af250bb90e.pdf#page=1" },
      { label: "安徽电力现货市场结算实施细则公开 PDF（2025 版参考）", url: "https://www.ahtlyaq.gov.cn/openness/file_tl/3/202504/20250411eb645aec5d8a40d79aaa500fee6e9113.pdf" },
    ],
    focus: "逐分验算 110 kV 代理购电价 0.40582、系统运行费 0.0854 九项明细、浮动基数 0.48672、12 月午间低谷（12:00–14:00）以及位置差值调整与解耦结算。",
  },
  {
    purpose: "追踪行业 AI 辅助交易案例与细则换版动态",
    items: [
      { label: "国能安徽与科大讯飞羚羊工业互联网合作公开报道", url: "https://www.nybsweb.com/shny/20251124/html/content_20251124003006.htm" },
      { label: "安徽现货 6.3 / 6.4 版细则修订与二级限价动态", url: "https://m.bjx.com.cn/mnews/20261102/1518612.shtml" },
      { label: "全国电力现货市场基本规则修订征求意见反馈公告", url: "https://www.ndrc.gov.cn/hdjl/yjzq/yjfk/dlxhscjbgz/202611/t20261123_1409047_ext.html" },
      { label: "全国电力零售市场基本规则征求意见报道", url: "https://www.cpnn.com.cn/news/nytt/202611/t20261125_1929122.html" },
      { label: "国家能源局政策公告专栏", url: "https://www.nea.gov.cn/policy/gg.htm" },
    ],
    focus: "严格区分已生效正式文件与征求意见稿，将外部报道中的预期收益视为业务方向参考而非第三方审计净收益。",
  },
  {
    purpose: "精读时序基础模型（TSFM）论文与电价预测强基线源码",
    items: [
      { label: "Chronos-2 原论文（arXiv:2510.15821）", url: "https://arxiv.org/abs/2510.15821" },
      { label: "Pan & Ezzat 电价基础模型与 LEAR 基准对照（2026 v2）", url: "https://arxiv.org/html/2607.02623v2" },
      { label: "Kaljevic 等外生天气预报噪声压力测试（2026 v1）", url: "https://arxiv.org/html/2610.07232v1" },
      { label: "EPF Toolbox（LEAR/DNN 公开电价基准库）", url: "https://github.com/jeslago/epftoolbox" },
      { label: "Nixtla StatsForecast（高性能季节与统计基线库）", url: "https://github.com/Nixtla/statsforecast" },
    ],
    focus: "核对 Chronos-2 组注意力与 sinh 缩放、Pan & Ezzat Table 1（4.698 / 4.105 / 4.202 / 3.922，未标货币单位）及协变量失真退化边界。",
  },
  {
    purpose: "精读概率情景、CVaR、SPO、漂移适配与水泥柔性排产文献",
    items: [
      { label: "储能套利下的概率电价预测经济价值评估（arXiv:2604.19580）", url: "https://arxiv.org/abs/2604.19580" },
      { label: "Smart Predict, then Optimize (SPO) 原论文全文（arXiv:1710.08005）", url: "https://arxiv.org/abs/1710.08005" },
      { label: "Detect-then-Adapt 分布漂移受控适配（arXiv:2403.14949）", url: "https://arxiv.org/abs/2403.14949" },
      { label: "水泥生产工业负荷柔性研究（Energy Reports 2026）", url: "https://doi.org/10.1016/j.egyr.2026.109402" },
      { label: "水泥粉磨与料仓排程 MILP 研究（Computers & OR 2026）", url: "https://doi.org/10.1016/j.cor.2026.107663" },
    ],
    focus: "连接预测指标与下游优化决策后悔值，掌握水泥磨机库容/启停/连续运行硬约束建模。",
  },
  {
    purpose: "下载公开现货电价观测表与对照开源课表",
    items: [
      { label: "NYISO 官方公开市场数据总入口", url: "https://mis.nyiso.com/public/menu.htm" },
      { label: "NYISO P-2A 日前分区 LBMP（2026-12 月度存档，取 15 日）", url: "https://mis.nyiso.com/public/csv/damlbmp/20261201damlbmp_zone_csv.zip" },
      { label: "NYISO P-4A 实时分区 LBMP（2026-12 月度存档，取 15 日）", url: "https://mis.nyiso.com/public/csv/rtlbmp/20261201rtlbmp_zone_csv.zip" },
      { label: "ISO New England 公开负荷与节点电价报表", url: "https://www.iso-ne.com/isoexpress/web/reports/load-and-demand/-/tree/zone-info" },
      { label: "Power Trading Atlas（公开可见课表目录）", url: "https://github.com/bahayonghang/learning-docs-web/tree/main/src/power-trading" },
    ],
    focus: "练习对齐 CAPITL（PTID 61757）、冬季 EST（UTC−5）时区与总 LBMP 口径；所有外部链接均已通过 HTTP 200 可达性核验（已清理失效 404 链接）。",
  },
];
