import { escapeHtml as e } from "./markdown";

export interface DiagramDef {
  id: string;
  title: string;
  chapter: string;
  category: "market" | "data" | "strategy" | "ops";
  kind: "概念插画" | "教学结构图";
  summary: string;
  readingSteps: [string, string, string];
  takeaway: string;
  imageSrc?: string;
  svg?: string;
}

export const diagrams: DiagramDef[] = [
  {
    id: "trading-story",
    title: "从工业用电到交易策略主线",
    chapter: "market-roles",
    category: "market",
    kind: "概念插画",
    summary: "全景概念插画：把水泥粉磨、料仓、储能与光伏连接到后方的概率预测、策略优化和人工复核环节。",
    readingSteps: [
      "左侧看物理对象：水泥粉磨与料仓、储能柜、光伏阵列与输电铁塔。",
      "中部三条流线将物理侧信息送入右侧不同时间尺度的计算与决策环节。",
      "右下角强调人类工程师在最终策略与排产前做复核。",
    ],
    takeaway: "本图仅用于建立整体场景直觉，不承担精确数值或网络拓扑说明。",
    imageSrc: "./images/concepts/trading-story.png",
  },
  {
    id: "market-chain",
    title: "发输用能源与结算双轨链路",
    chapter: "market-roles",
    category: "market",
    kind: "概念插画",
    summary: "场景概念插画：左侧各类电源经跨区输电通道送到右侧工厂与储能，下方两条并行轨道分别表示物理电量流动与金融合同结算。",
    readingSteps: [
      "从左向右看火电/风光向负荷中心输送能量。",
      "观察中央输电桥拱，理解物理通道容量受限会带来地区价差。",
      "下方两条并行彩带分别代表物理潮流和合同差价结算，两者有关联但口径不同。",
    ],
    takeaway: "持有中长期合同并不等同于某台发电机的每一度电物理流向本厂。",
    imageSrc: "./images/concepts/market-chain.png",
  },
  {
    id: "two-zone-congestion",
    title: "两区输电阻塞与 250 元价差结构",
    chapter: "nodal-pricing",
    category: "market",
    kind: "教学结构图",
    summary: "两区教学结构图：A 区便宜机组（200 元/MWh）想多送电给 B 区，但联络线 40 MW 上限满载，把两区电价劈成了 200 和 450 元/MWh。",
    readingSteps: [
      "先核对两区本地刚性需求（30 MW 与 80 MW）。",
      "看联络线达到 40 MW 上限，A 区最多替 B 区代发 40 MW。",
      "读出两区各增加 1 MW 负荷的边际成本差：450 − 200 = 250 元/MWh。",
    ],
    takeaway: "线路满载时，通道少 1 MW 就得让 B 区多用 1 MW 的 450 元贵电替代 200 元便宜电，总成本多 250 元。",
    svg: `<svg viewBox="0 0 640 220" role="img" aria-label="两区输电阻塞拓扑图">
      <rect x="24" y="34" width="188" height="150" rx="12" fill="var(--surface)" stroke="var(--accent)" stroke-width="2"/>
      <text x="118" y="64" text-anchor="middle" font-size="14" font-weight="700" fill="var(--text)">A 区 · 负荷 30 MW</text>
      <text x="118" y="92" text-anchor="middle" font-size="12" fill="var(--muted)">机组 100 MW · 报价 200</text>
      <text x="118" y="118" text-anchor="middle" font-size="12.5" font-weight="600" fill="var(--accent)">发电 70 MW（剩 30）</text>
      <rect x="52" y="138" width="132" height="28" rx="6" fill="var(--accent-soft)"/>
      <text x="118" y="157" text-anchor="middle" font-size="12" font-weight="700" fill="var(--accent)">LMP = 200 元/MWh</text>
      <line x1="212" y1="109" x2="428" y2="109" stroke="var(--pt-red)" stroke-width="5"/>
      <polygon points="418,98 434,109 418,120" fill="var(--pt-red)"/>
      <rect x="246" y="64" width="148" height="32" rx="6" fill="var(--pt-red-soft)" stroke="var(--pt-red)"/>
      <text x="320" y="85" text-anchor="middle" font-size="12" font-weight="700" fill="var(--pt-red)">上限 40 MW（满载）</text>
      <text x="320" y="138" text-anchor="middle" font-size="12" font-weight="700" fill="var(--pt-red)">价差 = 250 元/MWh</text>
      <text x="320" y="162" text-anchor="middle" font-size="11" fill="var(--muted)">全系统目标 32,000 元</text>
      <rect x="428" y="34" width="188" height="150" rx="12" fill="var(--surface)" stroke="var(--pt-teal)" stroke-width="2"/>
      <text x="522" y="64" text-anchor="middle" font-size="14" font-weight="700" fill="var(--text)">B 区 · 负荷 80 MW</text>
      <text x="522" y="92" text-anchor="middle" font-size="12" fill="var(--muted)">机组 70 MW · 报价 450</text>
      <text x="522" y="118" text-anchor="middle" font-size="12.5" font-weight="600" fill="var(--pt-teal)">发电 40 MW（剩 30）</text>
      <rect x="456" y="138" width="132" height="28" rx="6" fill="var(--pt-teal-soft)"/>
      <text x="522" y="157" text-anchor="middle" font-size="12" font-weight="700" fill="var(--pt-teal)">LMP = 450 元/MWh</text>
    </svg>`,
  },
  {
    id: "settlement-flow",
    title: "三段式教学结算现金流拆解",
    chapter: "settlement-bill",
    category: "market",
    kind: "教学结构图",
    summary: "展示中长期合同款、日前差量款与实时偏差款如何拼出 13,710 元总费用及其差价等价式。",
    readingSteps: [
      "最底层按合约价 K 锁定中长期电量 H（10,300 元）。",
      "中间层按日前价 P_DA 结算超出合约的日前申报差量（+1,880 元）。",
      "最上层按实时价 P_RT 结算实际与日前的偏差（+1,530 元，含 03:00 的 −260 贷记）。",
    ],
    takeaway: "仅当参考点、计量粒度与价格口径一致时，才能等价改写为差价合同形式。",
    svg: `<svg viewBox="0 0 640 215" role="img" aria-label="三段式结算现金流拆解图">
      <rect x="28" y="48" width="166" height="92" rx="10" fill="var(--pt-teal-soft)" stroke="var(--pt-teal)" stroke-width="2"/>
      <text x="111" y="79" text-anchor="middle" font-size="13" font-weight="700" fill="var(--pt-teal)">1. 合同款 H × K</text>
      <text x="111" y="106" text-anchor="middle" font-size="18" font-weight="700" fill="var(--text)">10,300 元</text>
      <text x="111" y="128" text-anchor="middle" font-size="11" fill="var(--muted)">合计 29 MWh</text>
      <text x="210" y="100" text-anchor="middle" font-size="22" font-weight="700" fill="var(--muted)">+</text>
      <rect x="226" y="48" width="176" height="92" rx="10" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="2"/>
      <text x="314" y="79" text-anchor="middle" font-size="13" font-weight="700" fill="var(--accent)">2. (Q_DA−H) × P_DA</text>
      <text x="314" y="106" text-anchor="middle" font-size="18" font-weight="700" fill="var(--text)">1,880 元</text>
      <text x="314" y="128" text-anchor="middle" font-size="11" fill="var(--muted)">净日前差量 +6 MWh</text>
      <text x="418" y="100" text-anchor="middle" font-size="22" font-weight="700" fill="var(--muted)">+</text>
      <rect x="434" y="48" width="178" height="92" rx="10" fill="var(--pt-red-soft)" stroke="var(--pt-red)" stroke-width="2"/>
      <text x="523" y="79" text-anchor="middle" font-size="13" font-weight="700" fill="var(--pt-red)">3. (Q_A−Q_DA) × P_RT</text>
      <text x="523" y="106" text-anchor="middle" font-size="18" font-weight="700" fill="var(--text)">1,530 元</text>
      <text x="523" y="128" text-anchor="middle" font-size="11" fill="var(--muted)">含 03:00 贷记 −260</text>
      <rect x="130" y="160" width="380" height="36" rx="8" fill="var(--surface)" stroke="var(--border)" stroke-width="1.5"/>
      <text x="320" y="183" text-anchor="middle" font-size="13" font-weight="700" fill="var(--text)">总计 13,710 元 ÷ 38 MWh ≈ 360.79 元/MWh</text>
    </svg>`,
  },
  {
    id: "asof-timeline",
    title: "决策截止屏障与晚到数据隔离",
    chapter: "asof-cutoff",
    category: "data",
    kind: "概念插画",
    summary: "中央玻璃闸门将左侧已到达信息与右侧未入库信号、事后账单明确隔离。",
    readingSteps: [
      "闸门左侧是截止前已落库的电表、旧版气象与计划。",
      "闸门顶部时钟象征唯一的决策锁定时点 decision_at。",
      "右侧云雾与封缄信封代表晚到预报与延后标签，仅用于以后评分。",
    ],
    takeaway: "离线与线上哪怕模型一致，若误用未来到达版本也仍构成泄漏。",
    imageSrc: "./images/concepts/asof-timeline.png",
  },
  {
    id: "three-clocks",
    title: "时间口径对齐：有效、发布、入库与决策四个时刻",
    chapter: "asof-cutoff",
    category: "data",
    kind: "教学结构图",
    summary: "一条时间轴看清四个时刻：数据描述何时（valid_at）、外部何时发布（published_at）、系统何时能查到（available_at）以及何时做决策（decision_at）。",
    readingSteps: [
      "先看数据说的是什么时候的事（valid_at，例如 D 日 18:00 的温度），它跟你能不能提前看到毫无关系。",
      "再分清外部发布（空心圆 09:25）和你数据库真正能读到（实心圆 available_at = 09:35）——差的就是入库延迟。",
      "只有 available_at ≤ 09:30 的行才能进入特征快照。",
    ],
    takeaway: "把过滤条件写成 available_at ≤ decision_at，并搭配变形测试锁死。",
    svg: `<svg viewBox="0 0 640 205" role="img" aria-label="四个时间口径对齐图">
      <line x1="56" y1="158" x2="594" y2="158" stroke="var(--border)" stroke-width="2"/>
      <line x1="330" y1="24" x2="330" y2="168" stroke="var(--pt-red)" stroke-width="2.5" stroke-dasharray="6 4"/>
      <text x="330" y="18" text-anchor="middle" font-size="11.5" font-weight="700" fill="var(--pt-red)">decision_at 09:30</text>
      <text x="58" y="64" font-size="12" font-weight="650" fill="var(--pt-teal)">预报 v1（32℃）</text>
      <line x1="168" y1="60" x2="210" y2="60" stroke="var(--pt-teal)" stroke-width="3"/>
      <circle cx="168" cy="60" r="5" fill="var(--surface)" stroke="var(--pt-teal)" stroke-width="2"/>
      <circle cx="210" cy="60" r="6" fill="var(--pt-teal)"/>
      <text x="220" y="64" font-size="11" fill="var(--pt-teal)">07:10 入库 · 可用 ✓</text>
      <text x="58" y="106" font-size="12" font-weight="650" fill="var(--pt-red)">预报 v2（36℃）</text>
      <line x1="292" y1="102" x2="395" y2="102" stroke="var(--pt-red)" stroke-width="3" stroke-dasharray="4 4"/>
      <circle cx="292" cy="102" r="5" fill="var(--surface)" stroke="var(--pt-red)" stroke-width="2"/>
      <circle cx="395" cy="102" r="6" fill="var(--pt-red)"/>
      <text x="405" y="106" font-size="11" fill="var(--pt-red)">09:35 入库 · 拦截 ✗</text>
      <text x="58" y="140" font-size="12" font-weight="650" fill="var(--muted)">最终账单（11 MWh）</text>
      <circle cx="540" cy="136" r="6" fill="var(--muted)"/>
      <text x="530" y="130" text-anchor="end" font-size="11" fill="var(--muted)">D+1 到达 · 仅评分</text>
      <text x="320" y="190" text-anchor="middle" font-size="11" fill="var(--muted)">空心圆 = 外部发布 · 实心圆 = 系统可用 available_at（目标 valid_at 均为 D 日 18:00）</text>
    </svg>`,
  },
  {
    id: "tsfm-tensor-patch",
    title: "时序大模型输入张量与 Patch 切分图",
    chapter: "tsfm-benchmark",
    category: "data",
    kind: "教学结构图",
    summary: "展示批大小 32、168h 历史窗、24h 预测窗及 length=24/stride=12 的 13 个 Patch 切分。",
    readingSteps: [
      "左侧区分历史目标 Y_hist 与历史协变量 X_hist（168 小时）。",
      "右侧 X_future_asof 仅允许包含截止前已知未来（星期/假期/已入库预报）。",
      "下方标出按窗长 24、步长 12 滑窗得到 (168−24)/12+1 = 13 个标记块。",
    ],
    takeaway: "缩放器仅在训练集拟合，计算电费前必须先反归一化回 MWh。",
    svg: `<svg viewBox="0 0 640 212" role="img" aria-label="时序模型输入张量与 Patch 切分示意">
      <rect x="28" y="34" width="250" height="58" rx="8" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="2"/>
      <text x="153" y="59" text-anchor="middle" font-size="12.5" font-weight="700" fill="var(--accent)">Y_hist [32, 168, 1]</text>
      <text x="153" y="79" text-anchor="middle" font-size="11" fill="var(--muted)">历史已披露电量</text>
      <rect x="28" y="102" width="250" height="44" rx="8" fill="var(--surface)" stroke="var(--border)" stroke-width="1.5"/>
      <text x="153" y="129" text-anchor="middle" font-size="12" fill="var(--text)">X_hist [32, 168, C_hist]</text>
      <rect x="304" y="34" width="142" height="112" rx="8" fill="var(--pt-teal-soft)" stroke="var(--pt-teal)" stroke-width="2"/>
      <text x="375" y="74" text-anchor="middle" font-size="12" font-weight="700" fill="var(--pt-teal)">X_future_asof</text>
      <text x="375" y="96" text-anchor="middle" font-size="11" fill="var(--muted)">[32, 24, C_future]</text>
      <text x="375" y="118" text-anchor="middle" font-size="10.5" fill="var(--muted)">仅截止前可见</text>
      <polygon points="456,90 474,80 474,100" fill="var(--pt-violet)" transform="rotate(180 465 90)"/>
      <rect x="484" y="34" width="130" height="112" rx="8" fill="var(--surface)" stroke="var(--pt-violet)" stroke-width="2"/>
      <text x="549" y="74" text-anchor="middle" font-size="12" font-weight="700" fill="var(--pt-violet)">输出</text>
      <text x="549" y="96" text-anchor="middle" font-size="11" fill="var(--text)">p10 / p50 / p90</text>
      <text x="549" y="118" text-anchor="middle" font-size="10.5" fill="var(--muted)">或联合情景 S 条</text>
      ${Array.from({ length: 13 }, (_, i) => `<rect x="${28 + i * 18.2}" y="162" width="28" height="16" rx="3" fill="var(--accent)" opacity="${0.25 + (i % 2) * 0.25}"/>`).join("")}
      <text x="320" y="198" text-anchor="middle" font-size="11" fill="var(--muted)">168h 按 Patch=24、Stride=12 切分 → (168−24)/12 + 1 = 13 个局部块</text>
    </svg>`,
  },
  {
    id: "marginal-vs-joint",
    title: "边际相同但联合尾风险差一倍（G vs J）",
    chapter: "quantiles-risk",
    category: "data",
    kind: "教学结构图",
    summary: "两小时电价对比图：模型 G 和模型 J 每小时各自的分位数完全相同，但“两小时连在一起怎么组合”的概率天差地别。",
    readingSteps: [
      "逐小时看：G 与 J 在第 1 小时和第 2 小时均各 50% 取 100 或 500。",
      "沿着连线看组合：G 有 50% 概率两小时都 500（J 是 0%），而 J 有 100% 概率恰好一小时 500（G 是 0%）。",
      "如果你只有能放 1 小时电的储能，G 有一半概率挨两小时高价，J 却每次都能精准挡住唯一那一小时。",
    ],
    takeaway: "不能用逐小时 p90 拼接成的曲线替代真实的联合情景轨迹。",
    svg: `<svg viewBox="0 0 640 205" role="img" aria-label="模型 G 与 J 联合轨迹对比">
      <rect x="28" y="28" width="272" height="150" rx="10" fill="var(--surface)" stroke="var(--pt-red)" stroke-width="2"/>
      <text x="164" y="54" text-anchor="middle" font-size="13.5" font-weight="700" fill="var(--pt-red)">模型 G（同向相关）</text>
      <circle cx="96" cy="84" r="6" fill="var(--pt-red)"/><circle cx="232" cy="84" r="6" fill="var(--pt-red)"/><line x1="96" y1="84" x2="232" y2="84" stroke="var(--pt-red)" stroke-width="3"/>
      <circle cx="96" cy="134" r="6" fill="var(--pt-teal)"/><circle cx="232" cy="134" r="6" fill="var(--pt-teal)"/><line x1="96" y1="134" x2="232" y2="134" stroke="var(--pt-teal)" stroke-width="3"/>
      <text x="164" y="164" text-anchor="middle" font-size="11.5" fill="var(--muted)">两小时皆 500：50% · 恰好一次：0%</text>
      <rect x="340" y="28" width="272" height="150" rx="10" fill="var(--surface)" stroke="var(--pt-violet)" stroke-width="2"/>
      <text x="476" y="54" text-anchor="middle" font-size="13.5" font-weight="700" fill="var(--pt-violet)">模型 J（反向错位）</text>
      <circle cx="408" cy="84" r="6" fill="var(--pt-violet)"/><circle cx="544" cy="134" r="6" fill="var(--pt-violet)"/><line x1="408" y1="84" x2="544" y2="134" stroke="var(--pt-violet)" stroke-width="3"/>
      <circle cx="408" cy="134" r="6" fill="var(--accent)"/><circle cx="544" cy="84" r="6" fill="var(--accent)"/><line x1="408" y1="134" x2="544" y2="84" stroke="var(--accent)" stroke-width="3"/>
      <text x="476" y="164" text-anchor="middle" font-size="11.5" fill="var(--muted)">两小时皆 500：0% · 恰好一次：100%</text>
    </svg>`,
  },
  {
    id: "flex-dispatch",
    title: "粉磨料仓缓冲与储能移峰概念图",
    chapter: "decision-opt",
    category: "strategy",
    kind: "概念插画",
    summary: "柔性移峰概念图：光伏与储能配合水泥粉磨车间和料仓，在不耽误发货、不撑爆仓的前提下，把用电挪到便宜时段。",
    readingSteps: [
      "左侧日间光伏与储能负责低价时段蓄能缓冲。",
      "中央料仓清晰呈现颗粒料位必须留在安全上下限之间。",
      "右侧傍晚出货时段依赖提前储备或储能抵扣尖峰购电。",
    ],
    takeaway: "工业柔性移峰搬运的是用电成本时段，并非减少总耗电量。",
    imageSrc: "./images/concepts/flex-dispatch.png",
  },
  {
    id: "cvar-frontier",
    title: "均值—CVaR₉₅% 折中前沿与切换几何",
    chapter: "decision-opt",
    category: "strategy",
    kind: "教学结构图",
    summary: "均值—尾部风险权衡图：日前报 9、10、11 MWh 三个方案分别对应一组（期望成本，CVaR₉₅%）组合，点多往左下越省钱越安全。",
    readingSteps: [
      "横轴越靠左，最坏 5% 情形的平均成本（CVaR₉₅%）越低；纵轴越靠下，平时的期望成本 E[C] 越低。",
      "从左下到左上移动看三个点：每多报 1 MWh 日前，期望成本多付 32.5 元，但最坏尾部平均少亏 600 元。",
      "斜率比 32.5/600 ≈ 0.0542 即风险权重切换临界点。",
    ],
    takeaway: "均值最低（9 MWh）和尾部风险最小（11 MWh）不在同一个方案上；选哪个取决于 λ 是否超过切换点 0.0542。",
    svg: `<svg viewBox="0 0 640 205" role="img" aria-label="均值与 CVaR 权衡前沿图">
      <line x1="90" y1="162" x2="570" y2="162" stroke="var(--border)" stroke-width="2"/>
      <line x1="90" y1="30" x2="90" y2="162" stroke="var(--border)" stroke-width="2"/>
      <line x1="160" y1="54" x2="510" y2="138" stroke="var(--accent)" stroke-width="2.5" stroke-dasharray="6 4"/>
      <circle cx="510" cy="138" r="8" fill="var(--pt-red)"/><text x="510" y="122" text-anchor="middle" font-size="11.5" font-weight="700" fill="var(--pt-red)">9 MWh (3557.5, 5200)</text>
      <circle cx="335" cy="96" r="8" fill="var(--pt-violet)"/><text x="335" y="79" text-anchor="middle" font-size="11.5" font-weight="700" fill="var(--pt-violet)">10 MWh (3590, 4600)</text>
      <circle cx="160" cy="54" r="8" fill="var(--pt-teal)"/><text x="160" y="38" text-anchor="middle" font-size="11.5" font-weight="700" fill="var(--pt-teal)">11 MWh (3622.5, 4000)</text>
      <text x="160" y="178" text-anchor="middle" font-size="10" fill="var(--muted)">4,000</text>
      <text x="510" y="178" text-anchor="middle" font-size="10" fill="var(--muted)">5,200</text>
      <text x="84" y="142" text-anchor="end" font-size="10" fill="var(--muted)">3,557.5</text>
      <text x="84" y="58" text-anchor="end" font-size="10" fill="var(--muted)">3,622.5</text>
      <text x="330" y="195" text-anchor="middle" font-size="11" fill="var(--muted)">横轴 CVaR₉₅%（元）· 纵轴 E[C]（元）· 切换点 λ* = 32.5 ÷ 600 ≈ 0.0542</text>
      <text x="48" y="96" text-anchor="middle" font-size="11.5" fill="var(--muted)" transform="rotate(-90 48 96)">期望 E[C]</text>
    </svg>`,
  },
  {
    id: "production-boundary",
    title: "辅助决策、人工审批与对账闭环",
    chapter: "drift-ops",
    category: "ops",
    kind: "概念插画",
    summary: "上线职责边界概念图：左边是监测与规则依据，中间是工程师审校把关，右边是受控执行，下方把实际结算结果回收到复盘账本。",
    readingSteps: [
      "左侧汇集预测曲线、规则依据与过滤逻辑（建议层）。",
      "中央木桌审校台体现硬约束校验与人工授权印记。",
      "下方虚线闭环表示事后实际清分与复盘反馈回账本。",
    ],
    takeaway: "文本大模型适合检索和解释，正式结算与申报始终由确定性程序把关。",
    imageSrc: "./images/concepts/production-boundary.png",
  },
  {
    id: "seven-layer-ops",
    title: "生产七层分层与 LLM 职责边界",
    chapter: "drift-ops",
    category: "ops",
    kind: "教学结构图",
    summary: "生产系统七层流水线图：从第 1 层特征版本到第 7 层独立清分复盘，每一层谁负责、哪些环节必须由确定性代码把关一目了然。",
    readingSteps: [
      "前两层锁定特征可见时间与模型版本。",
      "第 3–4 层由确定性规则约束包裹优化建议。",
      "第 5–7 层严格分开人工审批、真实成交与独立对账。",
    ],
    takeaway: "严禁把神经网络或文本大模型的输出直接跳过审批写入交易申报。",
    svg: `<svg viewBox="0 0 640 198" role="img" aria-label="生产七层分层架构图">
      ${[
        ["1.特征版本", "as-of 快照", "var(--pt-teal)"],
        ["2.预测服务", "模型+区间", "var(--pt-violet)"],
        ["3.规则约束", "确定性校验", "var(--accent)"],
        ["4.优化建议", "LP/MILP", "var(--accent)"],
        ["5.人工审查", "授权审批", "var(--pt-red)"],
        ["6.执行台账", "真实成交", "var(--pt-teal)"],
        ["7.清分复盘", "独立对账", "var(--muted)"],
      ].map(([t, s, c], i) => {
        const x = 18 + i * 87;
        return `<rect x="${x}" y="44" width="79" height="84" rx="8" fill="var(--surface)" stroke="${c}" stroke-width="2"/>
          <text x="${x + 39.5}" y="78" text-anchor="middle" font-size="10.5" font-weight="700" fill="var(--text)">${t}</text>
          <text x="${x + 39.5}" y="102" text-anchor="middle" font-size="9.5" fill="var(--muted)">${s}</text>
          ${i < 6 ? `<line x1="${x + 79}" y1="86" x2="${x + 87}" y2="86" stroke="var(--muted)" stroke-width="2"/>` : ""}`;
      }).join("")}
      <rect x="192" y="146" width="166" height="32" rx="6" fill="var(--accent-soft)" stroke="var(--accent)"/>
      <text x="275" y="166" text-anchor="middle" font-size="11" fill="var(--accent)">确定性代码 · 禁止幻觉</text>
      <rect x="372" y="146" width="246" height="32" rx="6" fill="var(--surface-soft)" stroke="var(--border)"/>
      <text x="495" y="166" text-anchor="middle" font-size="11" fill="var(--muted)">LLM 仅用于规则检索、解释与复盘摘要</text>
    </svg>`,
  },
  {
    id: "five-table-lineage",
    title: "五表全链路审计追踪关系图",
    chapter: "audit-replay",
    category: "ops",
    kind: "教学结构图",
    summary: "用统一业务键串联决策请求、特征快照、发行预测、策略结果与实际账单。",
    readingSteps: [
      "从第 1 张决策请求表出发，用 case_id 和 decision_at 锁定这一次申报任务。",
      "顺着 feature_snapshot_id 找到第 2 张特征快照表，核对每条数据的 available_at 都早于截止时间。",
      "最后看第 4 张策略表：proposed、approved、executed 三列分开，差额分别对应人工改单和市场撮合。",
    ],
    takeaway: "复盘时能分清差异来自模型误差、风控人工覆盖还是市场未成交。",
    svg: `<svg viewBox="0 0 640 198" role="img" aria-label="五表审计追踪关联图">
      ${[
        ["决策请求", "case_id\ndecision_at", 22],
        ["特征快照", "available_at\nsource_version", 146],
        ["发行预测", "model_version\nsnapshot_id", 270],
        ["策略结果", "proposed / approved\nexecuted_qty", 394],
        ["实际账单", "final_version\namount", 518],
      ].map(([t, s, x], i) => `<rect x="${x}" y="46" width="102" height="96" rx="9" fill="var(--surface)" stroke="${i === 1 ? "var(--pt-teal)" : i === 3 ? "var(--accent)" : "var(--border)"}" stroke-width="2"/>
        <text x="${Number(x) + 51}" y="74" text-anchor="middle" font-size="12" font-weight="700" fill="var(--text)">${t}</text>
        <text x="${Number(x) + 51}" y="102" text-anchor="middle" font-size="10" fill="var(--muted)">${String(s).split("\n")[0]}</text>
        <text x="${Number(x) + 51}" y="120" text-anchor="middle" font-size="10" fill="var(--muted)">${String(s).split("\n")[1]}</text>
        ${i < 4 ? `<line x1="${Number(x) + 102}" y1="94" x2="${Number(x) + 124}" y2="94" stroke="var(--accent)" stroke-width="2"/>` : ""}`).join("")}
      <text x="320" y="176" text-anchor="middle" font-size="11" fill="var(--muted)">确保修改任意晚到未来数据，均不改变已签发的旧快照与预测记录</text>
    </svg>`,
  },
];

const diagramById = (id: string) => diagrams.find((d) => d.id === id);

export interface FrameworkCard {
  id: string;
  title: string;
  role: string;
  figureId: string;
  modules: string[];
}

const frameworkMap: Record<string, FrameworkCard[]> = {
  "settlement-bill": [
    { id: "bill-formula", title: "三段式与参考点", role: "批发结算骨架与价格口径", figureId: "settlement-flow", modules: ["bill-three-part", "bill-ref-node"] },
    { id: "bill-retail-total", title: "零售套餐与到户账单", role: "套餐风险与完整电费", figureId: "market-chain", modules: ["bill-retail-plan", "bill-full-bill"] },
  ],
  "tsfm-benchmark": [
    { id: "tsfm-baseline-input", title: "基线与输入模板", role: "先过强基线、再对张量", figureId: "tsfm-tensor-patch", modules: ["tsfm-task-baseline", "tsfm-input-patch"] },
    { id: "tsfm-evidence-cost", title: "证据边界与账单检验", role: "论文怎么看、电费怎么算", figureId: "settlement-flow", modules: ["tsfm-covariate-evidence", "tsfm-mae-cost"] },
  ],
  "decision-opt": [
    { id: "strat-risk", title: "尾部风险与随机规划", role: "CVaR 与风险权重 λ", figureId: "cvar-frontier", modules: ["cvar-tail-def", "cvar-lambda-lp"] },
    { id: "strat-flex", title: "工业柔性调度", role: "粉磨与储能、VPP 约束", figureId: "flex-dispatch", modules: ["mill-milp", "storage-vpp"] },
  ],
  "audit-replay": [
    { id: "ops-lineage", title: "回放边界与五表留痕", role: "怎么回放、怎么记账", figureId: "five-table-lineage", modules: ["replay-why-scope", "five-tables"] },
    { id: "ops-attribution", title: "单变量归因与工具分工", role: "谁贡献、谁背锅、谁能用", figureId: "seven-layer-ops", modules: ["attribution-abcd", "repo-boundary"] },
  ],
};

const moduleFigureMap: Record<string, string> = {
  "bill-three-part": "settlement-flow",
  "bill-ref-node": "settlement-flow",
  "bill-retail-plan": "market-chain",
  "bill-full-bill": "settlement-flow",
  "tsfm-task-baseline": "tsfm-tensor-patch",
  "tsfm-input-patch": "tsfm-tensor-patch",
  "tsfm-covariate-evidence": "tsfm-tensor-patch",
  "tsfm-mae-cost": "settlement-flow",
  "cvar-tail-def": "cvar-frontier",
  "cvar-lambda-lp": "cvar-frontier",
  "mill-milp": "flex-dispatch",
  "storage-vpp": "flex-dispatch",
  "replay-why-scope": "five-table-lineage",
  "five-tables": "five-table-lineage",
  "attribution-abcd": "five-table-lineage",
  "repo-boundary": "seven-layer-ops",
};

const foundationVisualMap: Record<string, string> = {
  "market-roles": "market-chain",
  "nodal-pricing": "two-zone-congestion",
  "asof-cutoff": "asof-timeline",
  "quantiles-risk": "marginal-vs-joint",
  "drift-ops": "production-boundary",
};

export function getGuideFrameworks(chapterId: string): FrameworkCard[] {
  return frameworkMap[chapterId] ?? [];
}

export function getModuleFramework(chapterId: string, moduleId: string): FrameworkCard | undefined {
  return getGuideFrameworks(chapterId).find((f) => f.modules.includes(moduleId));
}

function renderDiagramVisual(d: DiagramDef): string {
  if (d.imageSrc) {
    return `<img src="${e(d.imageSrc)}" alt="${e(d.title)}" loading="lazy">`;
  }
  return d.svg ?? "";
}

export function renderFrameworkPicker(chapterId: string, moduleIds: string[]): string {
  const fws = getGuideFrameworks(chapterId);
  return `<div class="framework-picker">${fws.map((fw, idx) => {
    const startIndex = Math.max(0, moduleIds.indexOf(fw.modules[0]));
    const d = diagramById(fw.figureId);
    return `<button type="button" class="framework-card" data-guide-framework="${e(fw.id)}" data-module-start="${startIndex}" aria-pressed="${idx === 0}"><span class="framework-preview">${d ? renderDiagramVisual(d) : ""}</span><span class="framework-copy"><span class="framework-role">${e(fw.role)}</span><strong>${e(fw.title)}</strong><span>${fw.modules.length} 个模块</span></span><span class="framework-open" aria-hidden="true">→</span></button>`;
  }).join("")}</div>`;
}

export function renderModuleVisual(_chapterId: string, moduleId: string): string {
  const d = diagramById(moduleFigureMap[moduleId] ?? "market-chain");
  if (!d) return "";
  const dataImg = d.imageSrc ? `data-image="${e(d.imageSrc)}" data-caption="${e(`${d.kind} · ${d.title}：${d.summary}`)}"` : "";
  return `<div class="guide-visual-pair">
    <figure class="guide-paper">
      <div class="guide-figure-meta"><span>${e(d.kind)}</span><span>${d.imageSrc ? "点击放大查看" : "代码确定性绘制"}</span></div>
      ${d.imageSrc
        ? `<button type="button" class="guide-paper-zoom" ${dataImg} aria-label="放大查看：${e(d.title)}">${renderDiagramVisual(d)}</button>`
        : `<div class="guide-paper-zoom" style="cursor:default">${renderDiagramVisual(d)}</div>`}
      <figcaption><b>${e(d.title)}</b>${e(d.summary)}</figcaption>
    </figure>
    <aside class="guide-read-map"><span class="eyebrow">三步读图</span><ol>${d.readingSteps.map((s, i) => `<li><span>${i + 1}</span><p>${e(s)}</p></li>`).join("")}</ol><p class="guide-visual-takeaway">${e(d.takeaway)}</p></aside>
  </div>`;
}

export function renderFoundationVisual(chapterId: string): string {
  const figId = foundationVisualMap[chapterId];
  if (!figId) return "";
  const d = diagramById(figId);
  if (!d) return "";
  return `<section class="guide-inline"><div class="section-title"><div><span class="eyebrow">${e(d.kind)}</span><h2>${e(d.title)}</h2></div><a href="#/figures">去图解画廊 →</a></div><figure class="guide-sketch">${d.imageSrc ? `<button type="button" class="image-zoom" data-image="${e(d.imageSrc)}" data-caption="${e(`${d.kind} · ${d.title}`)}" aria-label="放大图片：${e(d.title)}"><img src="${e(d.imageSrc)}" alt="${e(d.summary)}" loading="lazy"></button>` : d.svg ?? ""}<figcaption>${e(d.summary)}<span>${e(d.kind)}</span></figcaption><ol class="guide-flow">${d.readingSteps.map((s, i) => `<li><small>步骤 0${i + 1}</small><span>${e(s)}</span></li>`).join("")}</ol></figure></section>`;
}
