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
    title: "从工业用电到交易策略全景主线",
    chapter: "market-roles",
    category: "market",
    kind: "概念插画",
    summary: "全景概念插画：把水泥粉磨、料仓、储能与光伏连接到后方的概率预测、策略优化和人工复核环节。",
    readingSteps: [
      "左侧看物理对象：水泥粉磨与料仓、储能柜、光伏阵列与输电铁塔。",
      "中部三条流线将物理侧信息送入右侧不同时间尺度的计算与决策环节。",
      "右下角强调人类工程师在最终策略与排产前做复核把关。",
    ],
    takeaway: "本图用于建立全流程画面直觉，不承担精确数值或电网拓扑说明。",
    imageSrc: "./images/concepts/trading-story.webp",
  },
  {
    id: "market-chain",
    title: "发输用物理潮流与金融结算双轨链路",
    chapter: "market-roles",
    category: "market",
    kind: "概念插画",
    summary: "场景概念插画：左侧各类电源经跨区输电通道送到右侧工厂与储能，下方两条并行轨道分别表示物理电量流动与金融合同结算。",
    readingSteps: [
      "从左向右看火电/风光向负荷中心输送物理电能。",
      "观察中央输电桥拱，理解物理通道容量受限会带来地区价差。",
      "下方两条并行彩带分别代表物理潮流和合同差价结算，两者有关联但口径独立。",
    ],
    takeaway: "签下某电厂的中长期合同，并不等于该电厂发出的电子物理定向流进你的车间。",
    imageSrc: "./images/concepts/market-chain.webp",
  },
  {
    id: "market-roles-topology",
    title: "六类经营主体与两类市场运营机构及电网企业双轨分工图",
    chapter: "market-roles",
    category: "market",
    kind: "教学结构图",
    summary: "一张图理清谁管安全调度、谁出结算依据、谁收电费账单，以及一级用户、二级用户和电网代理购电三条买电路径的区别。",
    readingSteps: [
      "顶层分清三大机构：调度管物理安全与现货出清（SCUC/SCED），交易中心管注册签约与出具结算依据，电网管输配计量与开票收付。",
      "左侧发电与虚拟电厂进入批发池（中长期锁价 + 现货边际定价）。",
      "右侧对比工商业用户三条入市路径：一级直购批发、二级签售电公司零售套餐、未入市走电网代理购电。",
    ],
    takeaway: "交易中心只出“结算依据”，真正开发票划转资金的是电网企业；二级用户不直接面对批发现货账单。",
    svg: `<svg viewBox="0 0 640 228" role="img" aria-label="六类市场主体与三机构双轨拓扑图">
      <rect x="24" y="18" width="184" height="46" rx="8" fill="var(--surface)" stroke="var(--pt-red)" stroke-width="1.8"/>
      <text x="116" y="38" text-anchor="middle" font-size="12" font-weight="700" fill="var(--pt-red)">电力调度机构</text>
      <text x="116" y="54" text-anchor="middle" font-size="10" fill="var(--muted)">安全校核 · 日前/实时出清</text>
      <rect x="228" y="18" width="184" height="46" rx="8" fill="var(--surface)" stroke="var(--accent)" stroke-width="1.8"/>
      <text x="320" y="38" text-anchor="middle" font-size="12" font-weight="700" fill="var(--accent)">电力交易机构</text>
      <text x="320" y="54" text-anchor="middle" font-size="10" fill="var(--muted)">市场注册 · 组织交易 · 出结算依据</text>
      <rect x="432" y="18" width="184" height="46" rx="8" fill="var(--surface)" stroke="var(--pt-teal)" stroke-width="1.8"/>
      <text x="524" y="38" text-anchor="middle" font-size="12" font-weight="700" fill="var(--pt-teal)">电网企业</text>
      <text x="524" y="54" text-anchor="middle" font-size="10" fill="var(--muted)">输配电网 · 关口计量 · 电费收付</text>
      <rect x="24" y="88" width="136" height="96" rx="10" fill="var(--surface)" stroke="var(--border)" stroke-width="1.8"/>
      <text x="92" y="114" text-anchor="middle" font-size="12.5" font-weight="700" fill="var(--text)">发电侧 / VPP</text>
      <text x="92" y="136" text-anchor="middle" font-size="10.5" fill="var(--muted)">煤电 / 新能源</text>
      <text x="92" y="154" text-anchor="middle" font-size="10.5" fill="var(--muted)">独立储能 / 聚合商</text>
      <text x="92" y="172" text-anchor="middle" font-size="10" fill="var(--pt-teal)">96 点上网曲线</text>
      <rect x="194" y="88" width="176" height="96" rx="10" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="2"/>
      <text x="282" y="114" text-anchor="middle" font-size="13" font-weight="700" fill="var(--accent)">批发市场池</text>
      <text x="282" y="136" text-anchor="middle" font-size="11" fill="var(--text)">中长期合约 H_t × K</text>
      <text x="282" y="154" text-anchor="middle" font-size="11" fill="var(--text)">日前 Q_DA + 实时偏差</text>
      <text x="282" y="172" text-anchor="middle" font-size="10" fill="var(--muted)">日清月结 · 80%–120% 考核</text>
      <line x1="160" y1="136" x2="194" y2="136" stroke="var(--accent)" stroke-width="2.5"/>
      <rect x="404" y="84" width="212" height="32" rx="7" fill="var(--pt-teal-soft)" stroke="var(--pt-teal)" stroke-width="1.6"/>
      <text x="510" y="104" text-anchor="middle" font-size="11" font-weight="700" fill="var(--pt-teal)">路径 1：一级用户（直接进批发）</text>
      <rect x="404" y="122" width="212" height="34" rx="7" fill="var(--surface)" stroke="var(--pt-violet)" stroke-width="1.8"/>
      <text x="510" y="143" text-anchor="middle" font-size="11" font-weight="700" fill="var(--pt-violet)">路径 2：售电公司 → 二级用户（零售套餐）</text>
      <rect x="404" y="162" width="212" height="30" rx="7" fill="var(--surface-soft)" stroke="var(--border)" stroke-width="1.5"/>
      <text x="510" y="181" text-anchor="middle" font-size="10.5" fill="var(--muted)">路径 3：电网代理购电（特定退市 1.5×）</text>
      <line x1="370" y1="104" x2="404" y2="100" stroke="var(--pt-teal)" stroke-width="2"/>
      <line x1="370" y1="136" x2="404" y2="139" stroke="var(--pt-violet)" stroke-width="2"/>
      <line x1="370" y1="164" x2="404" y2="177" stroke="var(--muted)" stroke-width="1.8" stroke-dasharray="4 3"/>
      <text x="320" y="214" text-anchor="middle" font-size="11" fill="var(--muted)">实线 = 批发/零售合同与价差流 · 物理电流始终由电网统一输送并按 24 点/96 点关口计量</text>
    </svg>`,
  },
  {
    id: "trading-timeline-d365",
    title: "从 D−365 到 M+1：一度电的全周期交易时间轴",
    chapter: "market-roles",
    category: "market",
    kind: "教学结构图",
    summary: "把年度锁底仓、月度调曲线、D−1 日前报量、D 日实时纠偏、M+1 月底出正式结算单串成一条直线，彻底告别碎片化规则记忆。",
    readingSteps: [
      "左半段（D−365 至 D−3）属于中长期市场：提前锁定 ≥50% 年度底仓，再用月度/月内交易把总仓位微调进 80%～120% 安全带。",
      "中间节点（D−1 早上至 D 日）属于现货市场：D−1 在截止点前提交 24 时段日前计划，D 日按实际运行偏差走实时价格清算。",
      "最右端（D+1 至次月 M+1）属于清分与月结：每日出清分账单（日清），次月汇总调平后出具正式电费结算依据（月结）。",
    ],
    takeaway: "电力交易本质上是“多时间尺度的滚动预测与纠偏控制”：越早锁定的仓位越稳，越临近运行的价格弹性与风险越大。",
    svg: `<svg viewBox="0 0 640 196" role="img" aria-label="电力交易全周期时间轴图">
      <line x1="36" y1="98" x2="604" y2="98" stroke="var(--accent)" stroke-width="3"/>
      ${[
        ["D−365 年末", "年度长协", "锁 ≥50% 底仓\n固定套餐 ≤30%", 72, "var(--pt-teal)"],
        ["M−1 / D−3", "月度/月内", "集中竞价+滚动\n分解成 24h H_t", 196, "var(--pt-teal)"],
        ["D−1 09:30", "日前申报", "冻结 as-of 数据\n提交 24 点 Q_DA", 322, "var(--accent)"],
        ["D 日运行", "实时平衡", "5/15min 滚动出清\n结算 (Q_A−Q_DA)", 448, "var(--pt-red)"],
        ["D+1 / M+1", "日清月结", "日出清分参考单\n月底调平出正式单", 568, "var(--pt-violet)"],
      ]
        .map(
          ([t, name, desc, cx, col]) => `<g>
        <circle cx="${cx}" cy="98" r="8" fill="${col}" stroke="var(--surface)" stroke-width="2"/>
        <text x="${cx}" y="42" text-anchor="middle" font-size="11" font-weight="700" fill="${col}">${t}</text>
        <rect x="${Number(cx) - 54}" y="50" width="108" height="30" rx="6" fill="var(--surface)" stroke="${col}" stroke-width="1.6"/>
        <text x="${cx}" y="69" text-anchor="middle" font-size="11.5" font-weight="700" fill="var(--text)">${name}</text>
        <text x="${cx}" y="128" text-anchor="middle" font-size="10.5" fill="var(--muted)">${String(desc).split("\n")[0]}</text>
        <text x="${cx}" y="145" text-anchor="middle" font-size="10.5" fill="var(--muted)">${String(desc).split("\n")[1]}</text>
      </g>`,
        )
        .join("")}
      <text x="320" y="180" text-anchor="middle" font-size="11" fill="var(--muted)">控制论视角：前馈设定轨迹（中长期 H_t） → 开环 MPC 规划（日前 Q_DA） → 闭环反馈跟踪残差（实时 Q_A − Q_DA）</text>
    </svg>`,
  },
  {
    id: "bid-stack-art",
    title: "发电侧阶梯报价曲线与边际出清视觉隐喻",
    chapter: "nodal-pricing",
    category: "market",
    kind: "概念插画",
    summary: "编辑风概念插画：将新能源、基荷煤电与顶峰燃气机组的报价由低到高堆叠成拾级而上的阶梯，竖直需求线切过之处即统一出清价。",
    readingSteps: [
      "最左下层浅青色阶梯象征近零边际成本的光伏与风电，优先消纳。",
      "中间宽阔阶梯代表主力基荷煤电，右上高耸赤陶阶梯代表昂贵的晚高峰调峰机组。",
      "竖直需求基准线向右移动时，交点爬升；午间光伏把整座阶梯向右推，交点随之滑落。",
    ],
    takeaway: "市场统一出清价永远由“刚好满足最后一兆瓦需求的那一级阶梯”决定。",
    imageSrc: "./images/concepts/bid-stack-clearing.webp",
  },
  {
    id: "two-zone-congestion",
    title: "两区输电阻塞与 250 元影子价差结构",
    chapter: "nodal-pricing",
    category: "market",
    kind: "教学结构图",
    summary: "两区教学结构图：A 区便宜机组（200 元/MWh）想多送电给 B 区，但联络线 40 MW 上限满载，把两区电价劈成了 200 和 450 元/MWh。",
    readingSteps: [
      "先核对两区本地刚性需求（30 MW 与 80 MW）。",
      "看联络线达到 40 MW 上限，A 区最多替 B 区代发 40 MW（合计发 70 MW）。",
      "读出两区各增加 1 MW 负荷的边际成本差：450 − 200 = 250 元/MWh（恰等于线路影子价格 μ_line）。",
    ],
    takeaway: "无网损电网中，只要联络线未满载，两地节点电价必相等；只有通道饱和才会劈出阻塞价差。",
    svg: `<svg viewBox="0 0 640 220" role="img" aria-label="两区输电阻塞拓扑图">
      <rect x="24" y="34" width="188" height="150" rx="12" fill="var(--surface)" stroke="var(--accent)" stroke-width="2"/>
      <text x="118" y="64" text-anchor="middle" font-size="14" font-weight="700" fill="var(--text)">A 区 · 负荷 30 MW</text>
      <text x="118" y="92" text-anchor="middle" font-size="12" fill="var(--muted)">机组 100 MW · 报价 200</text>
      <text x="118" y="118" text-anchor="middle" font-size="12.5" font-weight="600" fill="var(--accent)">发电 70 MW（剩 30）</text>
      <rect x="52" y="138" width="132" height="28" rx="6" fill="var(--accent-soft)"/>
      <text x="118" y="157" text-anchor="middle" font-size="12" font-weight="700" fill="var(--accent)">LMP = 200 元/MWh</text>
      <line x1="212" y1="109" x2="428" y2="109" stroke="var(--pt-red)" stroke-width="5"/>
      <polygon points="418,98 434,109 418,120" fill="var(--pt-red)"/>
      <rect x="242" y="64" width="156" height="32" rx="6" fill="var(--pt-red-soft)" stroke="var(--pt-red)"/>
      <text x="320" y="85" text-anchor="middle" font-size="12" font-weight="700" fill="var(--pt-red)">上限 40 MW（满载阻塞）</text>
      <text x="320" y="138" text-anchor="middle" font-size="12" font-weight="700" fill="var(--pt-red)">μ_line = 250 元/MWh</text>
      <text x="320" y="162" text-anchor="middle" font-size="11" fill="var(--muted)">全系统最小成本 32,000 元</text>
      <rect x="428" y="34" width="188" height="150" rx="12" fill="var(--surface)" stroke="var(--pt-teal)" stroke-width="2"/>
      <text x="522" y="64" text-anchor="middle" font-size="14" font-weight="700" fill="var(--text)">B 区 · 负荷 80 MW</text>
      <text x="522" y="92" text-anchor="middle" font-size="12" fill="var(--muted)">机组 70 MW · 报价 450</text>
      <text x="522" y="118" text-anchor="middle" font-size="12.5" font-weight="600" fill="var(--pt-teal)">发电 40 MW（剩 30）</text>
      <rect x="456" y="138" width="132" height="28" rx="6" fill="var(--pt-teal-soft)"/>
      <text x="522" y="157" text-anchor="middle" font-size="12" font-weight="700" fill="var(--pt-teal)">LMP = 450 元/MWh</text>
    </svg>`,
  },
  {
    id: "mlt-curve-art",
    title: "年度底仓、月度调仓与现货敞口三层拼图",
    chapter: "mid-long-term",
    category: "market",
    kind: "概念插画",
    summary: "编辑风概念插画：底层厚重基石代表年度长协底仓，中层砌块代表月度/月内灵活补仓，顶层波动轮廓代表留给现货市场的日内残差敞口。",
    readingSteps: [
      "最下层平整稳固的青灰底座锁住全年超过一半的基础电量。",
      "中间层按季节与开工班次高低起伏，把总持仓贴近工厂真实用电形状。",
      "最上方轻薄波浪即逐小时现货敞口（Q_{A,t} − H_t），既有风险也有午间低谷购电机会。",
    ],
    takeaway: "中长期交易不是签一个全年总数就完事，必须分解成每一天的 24 小时持仓曲线 H_t 才能进现货结算。",
    imageSrc: "./images/concepts/mlt-curve-decomp.webp",
  },
  {
    id: "curve-decomposition-24h",
    title: "中长期合同叠加与 24 时段分解曲线结构图",
    chapter: "mid-long-term",
    category: "market",
    kind: "教学结构图",
    summary: "展示年度双边合同、月度集中竞价、月内滚动撮合如何按分解权重 w_t 合成每小时 H_t，并同时受 50% 年度底线与 80%–120% 全年净区间约束。",
    readingSteps: [
      "左侧三类合同（年度 + 月度 + 月内转让）各自乘 24 小时分解比例 w_t，逐时相加得到净持仓 H_t。",
      "中间对比 H_t 与工厂真实负荷 Q_{A,t}：午间 12:00–14:00 故意压低 H_t 可留出空间买便宜现货光伏电。",
      "右侧核查两道政策护栏：年度长协 ≥ 上年 50%（防不锁底仓），全年净合同 ∈ 市场化基数 [80%, 120%]（防过度投机）。",
    ],
    takeaway: "第 04 章三段式公式里的 H，正是这张图逐时叠加分解出来的 H_t！",
    svg: `<svg viewBox="0 0 640 214" role="img" aria-label="中长期合同叠加与 24 时段曲线分解图">
      <rect x="22" y="28" width="148" height="44" rx="8" fill="var(--pt-teal-soft)" stroke="var(--pt-teal)" stroke-width="1.8"/>
      <text x="96" y="48" text-anchor="middle" font-size="11.5" font-weight="700" fill="var(--pt-teal)">年度双边/竞价</text>
      <text x="96" y="64" text-anchor="middle" font-size="10" fill="var(--muted)">锁底仓 ≥ 上年 50%</text>
      <rect x="22" y="84" width="148" height="44" rx="8" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="1.8"/>
      <text x="96" y="104" text-anchor="middle" font-size="11.5" font-weight="700" fill="var(--accent)">月度竞价 / 挂牌</text>
      <text x="96" y="120" text-anchor="middle" font-size="10" fill="var(--muted)">按排产增减月度电量</text>
      <rect x="22" y="140" width="148" height="44" rx="8" fill="var(--surface)" stroke="var(--pt-violet)" stroke-width="1.8"/>
      <text x="96" y="160" text-anchor="middle" font-size="11.5" font-weight="700" fill="var(--pt-violet)">月内 D−3 滚动撮合</text>
      <text x="96" y="176" text-anchor="middle" font-size="10" fill="var(--muted)">修平旬/周负荷偏差</text>
      <line x1="170" y1="50" x2="210" y2="106" stroke="var(--pt-teal)" stroke-width="2"/>
      <line x1="170" y1="106" x2="210" y2="106" stroke="var(--accent)" stroke-width="2"/>
      <line x1="170" y1="162" x2="210" y2="106" stroke="var(--pt-violet)" stroke-width="2"/>
      <rect x="210" y="34" width="224" height="146" rx="10" fill="var(--surface)" stroke="var(--border)" stroke-width="1.8"/>
      <text x="322" y="56" text-anchor="middle" font-size="12" font-weight="700" fill="var(--text)">24 时段叠加持仓 H_t vs 实际负荷</text>
      <line x1="230" y1="154" x2="416" y2="154" stroke="var(--border)" stroke-width="1.5"/>
      <polyline points="234,130 264,132 294,96 324,138 354,84 384,92 412,124" fill="none" stroke="var(--pt-teal)" stroke-width="3"/>
      <polyline points="234,124 264,126 294,90 324,118 354,74 384,86 412,118" fill="none" stroke="var(--accent)" stroke-width="2.2" stroke-dasharray="4 3"/>
      <text x="242" y="170" font-size="9.5" fill="var(--muted)">00:00</text>
      <text x="324" y="170" text-anchor="middle" font-size="9.5" fill="var(--pt-teal)">12:00 午谷凹陷</text>
      <text x="404" y="170" text-anchor="end" font-size="9.5" fill="var(--muted)">23:00</text>
      <line x1="434" y1="106" x2="462" y2="106" stroke="var(--accent)" stroke-width="2.2"/>
      <rect x="462" y="34" width="156" height="146" rx="10" fill="var(--surface)" stroke="var(--pt-red)" stroke-width="1.8"/>
      <text x="540" y="58" text-anchor="middle" font-size="12" font-weight="700" fill="var(--pt-red)">52 号文双红线核查</text>
      <text x="540" y="84" text-anchor="middle" font-size="10.5" fill="var(--text)">1. 年度签约 ≥ 50%</text>
      <text x="540" y="101" text-anchor="middle" font-size="9.8" fill="var(--muted)">差额补 0.05 元/度保函</text>
      <text x="540" y="128" text-anchor="middle" font-size="10.5" fill="var(--text)">2. 全年净仓 ∈ [80%,120%]</text>
      <text x="540" y="145" text-anchor="middle" font-size="9.8" fill="var(--muted)">示例按 0.11532 元/度试算</text>
      <text x="540" y="166" text-anchor="middle" font-size="9.8" fill="var(--pt-teal)">（基数先扣机制电量占比）</text>
      <text x="320" y="202" text-anchor="middle" font-size="10.8" fill="var(--muted)">青实线 = 净分解合同曲线 H_t · 橙虚线 = 实际负荷 Q_{A,t} · 差值进入第 04 章现货日前/实时差量结算</text>
    </svg>`,
  },
  {
    id: "retail-wholesale-art",
    title: "售电公司批零联动：上游批发风浪与下游零售套餐缓冲",
    chapter: "settlement-bill",
    category: "market",
    kind: "概念插画",
    summary: "编辑风概念插画：售电公司像一座调蓄水闸，上游面对波涛起伏的批发现货与中长期池，下游向工商业用户输出平顺受控的零售套餐与封顶保护。",
    readingSteps: [
      "左侧剧烈起伏的曲线代表批发侧日前与实时现货价格波动。",
      "中央调压阀象征售电公司的批零风险管理（固定价 ≤30% + 市场均价浮动 + 履约保函）。",
      "右侧输出平顺的工商业到户账单，由电能量套餐加固定过网规费共同构成。",
    ],
    takeaway: "售电公司的核心竞争力不是赌单边电价涨跌，而是让上游批发持仓结构与下游零售套餐承诺精确匹配。",
    imageSrc: "./images/concepts/retail-vs-wholesale.webp",
  },
  {
    id: "settlement-flow",
    title: "批发侧三段式教学结算现金流拆解（13,710 元）",
    chapter: "settlement-bill",
    category: "market",
    kind: "教学结构图",
    summary: "展示中长期合同款、日前差量款与实时偏差款如何拼出 13,710 元总费用及其差价合约等价形式。",
    readingSteps: [
      "第一块按合约价 K 锁定中长期电量 H（10,300 元，共 29 MWh）。",
      "第二块按日前价 P_DA 结算超出合约的日前申报差量（+1,880 元，净差量 +6 MWh）。",
      "第三块按实时价 P_RT 结算实际与日前的偏差（+1,530 元，含 03:00 少用退回的 −260 元贷记）。",
    ],
    takeaway: "仅当结算参考点、计量颗粒度与价格口径一致时，三段式才能恒等改写为全电量现货加差价合约形式。",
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
    id: "retail-vs-proxy-bill",
    title: "电网代理购电 vs 市场化零售到户电费单并排拆解图",
    chapter: "settlement-bill",
    category: "market",
    kind: "教学结构图",
    summary: "把安徽 2026 年 12 月 110 kV 两部制工商业电费单放在同一标尺下对比：哪些钱可以通过交易策略优化，哪些钱是雷打不动的过网与政策规费。",
    readingSteps: [
      "看左柱（代理购电平段 0.6175 元/kWh）：只有代理购电价 0.40582 + 输配电价 0.0809 = 0.48672 元参与峰谷 ×1.843 / ×0.382 浮动。",
      "看中间不浮动三项（共 0.13077 元/kWh）：上网线损 0.0165 + 系统运行费 0.0854（含 136 号文机制差价 0.0236）+ 政府基金 0.02887。",
      "看右柱（市场化二级用户）：输配、线损、系统运行费、基金和基本电费完全照交，唯一替换的是把“代理购电价”换成“24 时段零售套餐价（受 1.6% 上浮封顶保护）”。",
    ],
    takeaway: "工业交易策略优化的直接标的是占账单约 65% 的“电能量购电单价”以及通过储能/移峰压降最大需量基本电费，绝不是免交输配电费和系统运行费。",
    svg: `<svg viewBox="0 0 640 228" role="img" aria-label="电网代理购电与市场化零售到户电费单并排对比图">
      <rect x="26" y="24" width="282" height="172" rx="10" fill="var(--surface)" stroke="var(--accent)" stroke-width="1.8"/>
      <text x="167" y="46" text-anchor="middle" font-size="12.5" font-weight="700" fill="var(--accent)">A. 电网代理购电（110 kV 平段 0.6175）</text>
      <rect x="44" y="58" width="246" height="44" rx="6" fill="var(--accent-soft)" stroke="var(--accent)"/>
      <text x="167" y="77" text-anchor="middle" font-size="11" font-weight="700" fill="var(--accent)">浮动基数 0.48672 元/kWh（峰×1.843 / 谷×0.382）</text>
      <text x="167" y="94" text-anchor="middle" font-size="10" fill="var(--text)">代理购电 0.40582 + 电度输配 0.08090</text>
      <rect x="44" y="108" width="246" height="42" rx="6" fill="var(--surface-soft)" stroke="var(--border)"/>
      <text x="167" y="126" text-anchor="middle" font-size="11" font-weight="650" fill="var(--text)">不参与峰谷浮动 0.13077 元/kWh</text>
      <text x="167" y="142" text-anchor="middle" font-size="9.8" fill="var(--muted)">线损 0.0165 + 系统运行 0.0854 + 基金 0.02887</text>
      <text x="167" y="176" text-anchor="middle" font-size="10.5" fill="var(--muted)">另加：基本电费（容量 25.5 / 需量 40.8）± 力调电费</text>
      <rect x="332" y="24" width="282" height="172" rx="10" fill="var(--surface)" stroke="var(--pt-teal)" stroke-width="1.8"/>
      <text x="473" y="46" text-anchor="middle" font-size="12.5" font-weight="700" fill="var(--pt-teal)">B. 市场化零售用户（签售电公司套餐）</text>
      <rect x="350" y="58" width="246" height="44" rx="6" fill="var(--pt-teal-soft)" stroke="var(--pt-teal)"/>
      <text x="473" y="77" text-anchor="middle" font-size="11" font-weight="700" fill="var(--pt-teal)">24 时段零售套餐价（固定≤30% + 市场浮动）</text>
      <text x="473" y="94" text-anchor="middle" font-size="10" fill="var(--text)">按量加权 + 费用 + 基准的 1.6%</text>
      <rect x="350" y="108" width="246" height="42" rx="6" fill="var(--surface-soft)" stroke="var(--border)"/>
      <text x="473" y="126" text-anchor="middle" font-size="11" font-weight="650" fill="var(--text)">过网与政策规费照交（口径与左表一致）</text>
      <text x="473" y="142" text-anchor="middle" font-size="9.8" fill="var(--muted)">电度输配 0.0809 + 线损 + 系统运行费 + 基金</text>
      <text x="473" y="176" text-anchor="middle" font-size="10.5" fill="var(--muted)">另加：基本电费（储能削峰可降需量费）± 力调电费</text>
      <text x="320" y="214" text-anchor="middle" font-size="11" fill="var(--muted)">注：市场化用户若无已签分时套餐，仍需按皖发改价格〔2025〕302 号与 52 号文规定执行对应分时约束</text>
    </svg>`,
  },
  {
    id: "asof-timeline",
    title: "决策截止屏障与晚到数据隔离",
    chapter: "asof-cutoff",
    category: "data",
    kind: "概念插画",
    summary: "中央玻璃闸门将左侧已到达入库的信息与右侧未入库信号、事后结算账单明确隔离。",
    readingSteps: [
      "闸门左侧是截止前已落库的电表计量、旧版气象与排产计划。",
      "闸门顶部时钟象征唯一的决策锁定时点 decision_at（如 D−1 09:30）。",
      "右侧云雾与封缄信封代表晚到预报与延后标签，仅允许事后评分。",
    ],
    takeaway: "离线与线上哪怕模型权重一模一样，只要回测误用了闸门右侧的版本，就会产生严重的未来信息泄漏。",
    imageSrc: "./images/concepts/asof-timeline.webp",
  },
  {
    id: "three-clocks",
    title: "时间口径对齐：有效、发布、入库与决策四个时钟",
    chapter: "asof-cutoff",
    category: "data",
    kind: "教学结构图",
    summary: "统一以 D−1（2027-01-09）申报 D 日（2027-01-10）为例，一条轴看清 valid_at、published_at、available_at 与 decision_at。",
    readingSteps: [
      "先看数据预测的是哪一刻（valid_at = 2027-01-10 18:00），它与你何时能拿到这条数据毫无关系。",
      "再分清外部发布（空心圆 09:25）和你数据库真正可读（实心圆 available_at = 09:35）之间的同步延迟。",
      "只有实心圆落在红线（2027-01-09 09:30）左侧或线上的记录，才允许进入特征快照。",
    ],
    takeaway: "过滤铁律永远写 available_at ≤ decision_at，绝不能偷懒写 valid_at 或 published_at。",
    svg: `<svg viewBox="0 0 640 205" role="img" aria-label="四个时间口径对齐图">
      <line x1="56" y1="158" x2="594" y2="158" stroke="var(--border)" stroke-width="2"/>
      <line x1="330" y1="24" x2="330" y2="168" stroke="var(--pt-red)" stroke-width="2.5" stroke-dasharray="6 4"/>
      <text x="330" y="18" text-anchor="middle" font-size="11.5" font-weight="700" fill="var(--pt-red)">D−1（2027-01-09）decision_at 09:30</text>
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
      <text x="58" y="140" font-size="12" font-weight="650" fill="var(--muted)">实测账单（11 MWh）</text>
      <circle cx="540" cy="136" r="6" fill="var(--muted)"/>
      <text x="530" y="130" text-anchor="end" font-size="11" fill="var(--muted)">D+1（01-11）到达 · 仅评分</text>
      <text x="320" y="190" text-anchor="middle" font-size="11" fill="var(--muted)">空心圆 = 外部发布 published_at · 实心圆 = 系统可读 available_at（预测目标 valid_at 均为 2027-01-10 18:00）</text>
    </svg>`,
  },
  {
    id: "tsfm-tensor-patch",
    title: "时序大模型（Chronos-2）输入张量契约、组注意力与 13-Patch 滑窗图",
    chapter: "tsfm-benchmark",
    category: "data",
    kind: "教学结构图",
    summary: "完整画出 Y_hist、X_hist 与截止前已知未来 X_future_asof 如何经 Patch 切块送入时间注意力+组注意力主干，并在底部清晰展示双轨交错的 13 个示意滑窗块（真实配置为 11 块）。",
    readingSteps: [
      "看左侧输入契约：历史目标 Y_hist [32,168,1] 与历史协变量 X_hist [32,168,C_h] 拼接可见未来 X_future_asof [32,24,C_f]（未来目标位置加掩码）。",
      "看中部编码器：时间注意力提取单序列跨时段周期，组注意力在负荷/电价与气象预报通道间交换信息，输出经 sinh 逆缩放还原回 MWh 或元/MWh。",
      "看底部双层错位轨道：168h 按窗长 P=24、步长 S=12 切分，奇偶分行排开，一眼数清 0–24、12–36 … 144–168 共 (168−24)/12 + 1 = 13 个 Patch。",
    ],
    takeaway: "缩放器只能在训练窗口拟合；绝不允许把明天真实天气观测塞进 X_future_asof 冒充预报。",
    svg: `<svg viewBox="0 0 640 226" role="img" aria-label="教学模型输入张量、组注意力与 13 个滑窗 Patch 结构图">
      <rect x="20" y="22" width="164" height="44" rx="7" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="1.8"/>
      <text x="102" y="41" text-anchor="middle" font-size="11.5" font-weight="700" fill="var(--accent)">Y_hist [32, 168, 1]</text>
      <text x="102" y="57" text-anchor="middle" font-size="9.8" fill="var(--muted)">已披露历史负荷/电价</text>
      <rect x="20" y="72" width="164" height="36" rx="7" fill="var(--surface)" stroke="var(--border)" stroke-width="1.6"/>
      <text x="102" y="94" text-anchor="middle" font-size="11" fill="var(--text)">X_hist [32, 168, C_h]</text>
      <rect x="20" y="114" width="164" height="40" rx="7" fill="var(--pt-teal-soft)" stroke="var(--pt-teal)" stroke-width="1.8"/>
      <text x="102" y="132" text-anchor="middle" font-size="11" font-weight="700" fill="var(--pt-teal)">X_future_asof [32,24,C_f]</text>
      <text x="102" y="146" text-anchor="middle" font-size="9.5" fill="var(--muted)">仅截止前已入库预报/日历</text>
      <line x1="184" y1="44" x2="226" y2="74" stroke="var(--accent)" stroke-width="2"/>
      <line x1="184" y1="90" x2="226" y2="88" stroke="var(--muted)" stroke-width="1.8"/>
      <line x1="184" y1="134" x2="226" y2="104" stroke="var(--pt-teal)" stroke-width="2"/>
      <rect x="226" y="34" width="212" height="108" rx="10" fill="var(--surface)" stroke="var(--pt-violet)" stroke-width="2"/>
      <text x="332" y="58" text-anchor="middle" font-size="12" font-weight="700" fill="var(--pt-violet)">Chronos-2 编码主干</text>
      <rect x="242" y="68" width="180" height="28" rx="5" fill="var(--surface-soft)" stroke="var(--border)"/>
      <text x="332" y="86" text-anchor="middle" font-size="10.5" fill="var(--text)">时间注意力（单序列周期依赖）</text>
      <rect x="242" y="102" width="180" height="28" rx="5" fill="var(--surface-soft)" stroke="var(--border)"/>
      <text x="332" y="120" text-anchor="middle" font-size="10.5" fill="var(--text)">组注意力（目标 ↔ 协变量交互）</text>
      <line x1="438" y1="88" x2="472" y2="88" stroke="var(--pt-violet)" stroke-width="2.4"/>
      <polygon points="466,82 478,88 466,94" fill="var(--pt-violet)"/>
      <rect x="478" y="34" width="142" height="108" rx="10" fill="var(--surface)" stroke="var(--accent)" stroke-width="1.8"/>
      <text x="549" y="58" text-anchor="middle" font-size="11.5" font-weight="700" fill="var(--accent)">sinh 逆变换输出</text>
      <text x="549" y="82" text-anchor="middle" font-size="11" fill="var(--text)">21 组分位数 q_τ</text>
      <text x="549" y="102" text-anchor="middle" font-size="10" fill="var(--muted)">[32, 24, 21]</text>
      <text x="549" y="124" text-anchor="middle" font-size="9.8" fill="var(--pt-teal)">还原至 MWh / 元</text>
      ${Array.from({ length: 13 }, (_, i) => {
        const x = 36 + i * 42;
        const y = i % 2 === 0 ? 166 : 184;
        const col = i % 2 === 0 ? "var(--accent)" : "var(--pt-teal)";
        return `<g>
          <rect x="${x}" y="${y}" width="64" height="14" rx="3" fill="var(--surface)" stroke="${col}" stroke-width="1.5"/>
          <text x="${x + 32}" y="${y + 10.5}" text-anchor="middle" font-size="8.8" fill="var(--text)">#${i + 1}: ${i * 12}–${i * 12 + 24}</text>
        </g>`;
      }).join("")}
      <text x="320" y="216" text-anchor="middle" font-size="10.5" fill="var(--muted)">双轨展示滑窗切块（L=168, P=24, S=12）：共 (168−24)/12 + 1 = 13 个局部 Patch（相邻重叠 12h）</text>
    </svg>`,
  },
  {
    id: "marginal-vs-joint",
    title: "边际分位数相同、联合尾风险相差一倍（模型 G vs 模型 J）",
    chapter: "quantiles-risk",
    category: "data",
    kind: "教学结构图",
    summary: "补齐完整纵轴（100 / 500 元/MWh）、横轴（第 1 / 第 2 小时）与轨迹概率（各 50%），一眼看懂为什么逐时 p90 拼不出真实联合风险。",
    readingSteps: [
      "先看单小时切片：无论第 1 小时还是第 2 小时，G 和 J 都是 50% 取 500 元、50% 取 100 元，单点指标完全打平。",
      "再顺着连线看两小时组合：模型 G 同涨同跌（50% 连挨两小时 500 元高价），模型 J 一高一低交替（100% 必遇一次 500 元，但绝不连挨两次）。",
      "代入 1 小时容量储能：面对 J 每次都能稳稳挡住唯一的高价小时；面对 G 则有一半日子在第二小时电量耗尽、裸扛 500 元尖峰！",
    ],
    takeaway: "跨时段耦合任务（储能充放、粉磨排产、多小时购电）必须输入完整的联合情景轨迹，绝不能把逐小时分位数连成一条线代替。",
    svg: `<svg viewBox="0 0 640 212" role="img" aria-label="模型 G 与模型 J 两小时联合电价轨迹对比图">
      <rect x="22" y="22" width="284" height="162" rx="10" fill="var(--surface)" stroke="var(--pt-red)" stroke-width="2"/>
      <text x="164" y="46" text-anchor="middle" font-size="13" font-weight="700" fill="var(--pt-red)">模型 G（跨时段正相关：同高同低）</text>
      <text x="64" y="80" text-anchor="end" font-size="10.5" font-weight="650" fill="var(--pt-red)">500 元</text>
      <text x="64" y="132" text-anchor="end" font-size="10.5" font-weight="650" fill="var(--pt-teal)">100 元</text>
      <circle cx="102" cy="76" r="6" fill="var(--pt-red)"/><circle cx="234" cy="76" r="6" fill="var(--pt-red)"/>
      <line x1="102" y1="76" x2="234" y2="76" stroke="var(--pt-red)" stroke-width="3"/>
      <text x="168" y="70" text-anchor="middle" font-size="10" fill="var(--pt-red)">轨迹 1（概率 50%）：(500, 500)</text>
      <circle cx="102" cy="128" r="6" fill="var(--pt-teal)"/><circle cx="234" cy="128" r="6" fill="var(--pt-teal)"/>
      <line x1="102" y1="128" x2="234" y2="128" stroke="var(--pt-teal)" stroke-width="3"/>
      <text x="168" y="122" text-anchor="middle" font-size="10" fill="var(--pt-teal)">轨迹 2（概率 50%）：(100, 100)</text>
      <text x="102" y="152" text-anchor="middle" font-size="10.5" fill="var(--muted)">第 1 小时</text>
      <text x="234" y="152" text-anchor="middle" font-size="10.5" fill="var(--muted)">第 2 小时</text>
      <text x="164" y="172" text-anchor="middle" font-size="11" font-weight="650" fill="var(--text)">至少一次 500：50% · 连续两次 500：50%</text>

      <rect x="334" y="22" width="284" height="162" rx="10" fill="var(--surface)" stroke="var(--pt-violet)" stroke-width="2"/>
      <text x="476" y="46" text-anchor="middle" font-size="13" font-weight="700" fill="var(--pt-violet)">模型 J（跨时段负相关：高低错位）</text>
      <text x="376" y="80" text-anchor="end" font-size="10.5" font-weight="650" fill="var(--pt-violet)">500 元</text>
      <text x="376" y="132" text-anchor="end" font-size="10.5" font-weight="650" fill="var(--accent)">100 元</text>
      <circle cx="414" cy="76" r="6" fill="var(--pt-violet)"/><circle cx="546" cy="128" r="6" fill="var(--pt-violet)"/>
      <line x1="414" y1="76" x2="546" y2="128" stroke="var(--pt-violet)" stroke-width="3"/>
      <text x="480" y="68" text-anchor="middle" font-size="10" fill="var(--pt-violet)">轨迹 1（50%）：(500, 100)</text>
      <circle cx="414" cy="128" r="6" fill="var(--accent)"/><circle cx="546" cy="76" r="6" fill="var(--accent)"/>
      <line x1="414" y1="128" x2="546" y2="76" stroke="var(--accent)" stroke-width="3"/>
      <text x="480" y="140" text-anchor="middle" font-size="10" fill="var(--accent)">轨迹 2（50%）：(100, 500)</text>
      <text x="414" y="154" text-anchor="middle" font-size="10.5" fill="var(--muted)">第 1 小时</text>
      <text x="546" y="154" text-anchor="middle" font-size="10.5" fill="var(--muted)">第 2 小时</text>
      <text x="476" y="172" text-anchor="middle" font-size="11" font-weight="650" fill="var(--text)">至少一次 500：100% · 连续两次 500：0%</text>
      <text x="320" y="202" text-anchor="middle" font-size="11" fill="var(--muted)">结论：单步边际分布完全一致（每小时均 50% 为 100、50% 为 500），但自相关结构彻底改变多时段套利与尾部风险</text>
    </svg>`,
  },
  {
    id: "cvar-frontier",
    title: "均值—CVaR 有效前沿：α=95% 共线跳变 vs α=80% 凸折线双切换",
    chapter: "cvar-procurement",
    category: "strategy",
    kind: "教学结构图",
    summary: "按标准笛卡尔坐标 (x=CVaR, y=E[C]) 精确绘制：从右下（平均最省但尾部最险）移向左上（多付均值换尾部安全），并对比共线与严格凸折线两种几何形态。",
    readingSteps: [
      "认准坐标方向：横轴 x 是尾部风险 CVaR（越靠左越安全），纵轴 y 是期望电费 E[C]（越靠下平时越省钱）。",
      "沿着右下 → 左上移动（9 → 10 → 11 MWh）：在 α=95%（橙虚线）下三点共线，每多报 1 MWh 均值多花 32.5 元、CVaR 降 600 元，越过 λ*=0.0542 直接从 9 跳到 11。",
      "再看下方青实线（α=80%）：三点坐标为 (4425, 3557.5) → (4100, 3590) → (3800, 3622.5)，斜率两段不同，形成 λ₁*=0.1000 与 λ₂*≈0.1083 双切换点，中间区间 10 MWh 单独胜出！",
    ],
    takeaway: "严格按 (x=CVaR, y=E[C]) 读图：从右下向左上移动是用小额确定性保费置换极端行情下的尾部账单上限。",
    svg: `<svg viewBox="0 0 640 220" role="img" aria-label="均值与 CVaR 有效前沿几何对比图">
      <line x1="92" y1="168" x2="594" y2="168" stroke="var(--border)" stroke-width="2"/>
      <line x1="92" y1="28" x2="92" y2="168" stroke="var(--border)" stroke-width="2"/>
      <!-- alpha = 0.95 collinear line: x in [3800..5200] mapped to [130..550], y in [3557.5..3622.5] mapped to [142..50] -->
      <line x1="190" y1="50" x2="550" y2="142" stroke="var(--accent)" stroke-width="2.4" stroke-dasharray="6 4"/>
      <circle cx="550" cy="142" r="7" fill="var(--pt-red)"/>
      <text x="546" y="127" text-anchor="end" font-size="10.5" font-weight="700" fill="var(--pt-red)">Q=9 (CVaR=5200, E=3557.5)</text>
      <circle cx="370" cy="96" r="7" fill="var(--pt-violet)"/>
      <text x="378" y="83" text-anchor="start" font-size="10.5" font-weight="700" fill="var(--pt-violet)">Q=10 (4600, 3590)</text>
      <circle cx="190" cy="50" r="7" fill="var(--pt-teal)"/>
      <text x="198" y="42" text-anchor="start" font-size="10.5" font-weight="700" fill="var(--pt-teal)">Q=11 (4000, 3622.5)</text>
      <!-- alpha = 0.80 strictly convex polyline: (4425,3557.5)->(317.5,142), (4100,3590)->(220,96), (3800,3622.5)->(130,50) -->
      <polyline points="317.5,142 220,96 130,50" fill="none" stroke="var(--pt-teal)" stroke-width="2.4"/>
      <circle cx="317.5" cy="142" r="5" fill="var(--surface)" stroke="var(--pt-teal)" stroke-width="2"/>
      <circle cx="220" cy="96" r="5.5" fill="var(--surface)" stroke="var(--pt-violet)" stroke-width="2.2"/>
      <circle cx="130" cy="50" r="5" fill="var(--surface)" stroke="var(--pt-teal)" stroke-width="2"/>
      <text x="234" y="156" font-size="9.8" fill="var(--pt-teal)">α=80% 凸折线：λ₁*=0.1000, λ₂*≈0.1083（Q=10 可单独夺冠）</text>
      <text x="130" y="184" text-anchor="middle" font-size="10" fill="var(--muted)">3,800</text>
      <text x="190" y="184" text-anchor="middle" font-size="10" fill="var(--muted)">4,000</text>
      <text x="370" y="184" text-anchor="middle" font-size="10" fill="var(--muted)">4,600</text>
      <text x="550" y="184" text-anchor="middle" font-size="10" fill="var(--muted)">5,200</text>
      <text x="84" y="146" text-anchor="end" font-size="10" fill="var(--muted)">3,557.5</text>
      <text x="84" y="100" text-anchor="end" font-size="10" fill="var(--muted)">3,590.0</text>
      <text x="84" y="54" text-anchor="end" font-size="10" fill="var(--muted)">3,622.5</text>
      <text x="342" y="205" text-anchor="middle" font-size="11" fill="var(--muted)">横轴 x：尾部平均成本 CVaR（元）· 纵轴 y：期望电费 E[C]（元）· 沿右下 → 左上权衡</text>
      <text x="32" y="98" text-anchor="middle" font-size="11" fill="var(--muted)" transform="rotate(-90 32 98)">期望 E[C]</text>
    </svg>`,
  },
  {
    id: "flex-dispatch",
    title: "刚性回转窑 vs 柔性水泥球磨机、料仓缓冲与储能移峰",
    chapter: "industrial-flex",
    category: "strategy",
    kind: "概念插画",
    summary: "重新生成的工业柔性概念插画：左侧连续运转的回转窑代表不可中断刚性基荷，中央立式球磨机与透明熟料粉仓配合右侧电池柜在低谷蓄能备料、晚高峰避峰供货。",
    readingSteps: [
      "左侧高温回转窑必须 24 小时连续稳定运转，属于绝对不能随便拉闸的刚性负荷。",
      "中央球磨机与颗粒分层正常的熟料料仓构成“时间蓄水池”：低电价时段多磨粉存进仓，高电价时段停磨靠库存发货。",
      "右侧厂区储能柜与屋顶光伏进一步在电价尖峰期放电抵扣需量与高价电能量。",
    ],
    takeaway: "工业柔性调度搬运的是“买电的时间分布”，总产量和总耗电量（如开机 2h 固定 4 MWh）并未凭空消失。",
    imageSrc: "./images/concepts/flex-dispatch.webp",
  },
  {
    id: "dispatch-to-bidding-loop",
    title: "车间排产、储能充放与日前现货申报闭环联动图",
    chapter: "industrial-flex",
    category: "strategy",
    kind: "教学结构图",
    summary: "打通最容易脱节的最后一公里：车间改了粉磨启停或储能计划后，必须同步重算全厂 24h 净负荷曲线再提交日前申报，否则优化省下的钱会在实时偏差里亏回去。",
    readingSteps: [
      "左侧汇总不可调刚性负荷（回转窑基荷）与可调资源硬约束（料仓 0–80 t、启停费、min_up、储能 η=0.81 与 SOC 上下限）。",
      "中部联合 MILP 求解器根据日前/实时价格联合情景，同时解出最优排产 x_t、储能功率 (p_chg, p_dis) 与调整后总负荷曲线。",
      "右侧兵分两路同步下发：一路经生产主管确认下达车间 PLC/EMS，另一路经交易风控复核生成日前申报量 Q_{DA,t}。",
    ],
    takeaway: "排产计划和交易报单必须是同一个联合优化问题的两组耦合输出，绝不能车间改排产、交易员还在拿旧历史负荷盲报。",
    svg: `<svg viewBox="0 0 640 214" role="img" aria-label="工业柔性排产与日前现货申报闭环联动结构图">
      <rect x="22" y="28" width="168" height="148" rx="10" fill="var(--surface)" stroke="var(--border)" stroke-width="1.8"/>
      <text x="106" y="52" text-anchor="middle" font-size="12" font-weight="700" fill="var(--text)">车间物理边界输入</text>
      <text x="106" y="76" text-anchor="middle" font-size="10.5" fill="var(--muted)">1. 回转窑刚性基荷 L_rigid,t</text>
      <text x="106" y="98" text-anchor="middle" font-size="10.5" fill="var(--muted)">2. 粉磨 2 MW · 库容 [0, 80] t</text>
      <text x="106" y="120" text-anchor="middle" font-size="10.5" fill="var(--muted)">3. 启动费 + 最小开机 min_up</text>
      <text x="106" y="142" text-anchor="middle" font-size="10.5" fill="var(--muted)">4. 储能 η_rt=0.81 · 衰减 50 元</text>
      <text x="106" y="162" text-anchor="middle" font-size="10" fill="var(--pt-red)">硬约束一票否决（0 违约）</text>
      <line x1="190" y1="102" x2="224" y2="102" stroke="var(--accent)" stroke-width="2.4"/>
      <rect x="224" y="36" width="192" height="132" rx="10" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="2"/>
      <text x="320" y="62" text-anchor="middle" font-size="12.5" font-weight="700" fill="var(--accent)">购电—排产联合 MILP</text>
      <text x="320" y="86" text-anchor="middle" font-size="10.8" fill="var(--text)">min E[C] + λ · CVaR_α(C)</text>
      <text x="320" y="108" text-anchor="middle" font-size="10.5" fill="var(--text)">全厂净用电 = 窑 + 2x_t + p_chg − p_dis</text>
      <text x="320" y="130" text-anchor="middle" font-size="10" fill="var(--muted)">同步计入中长期 H_t 与需量红线</text>
      <text x="320" y="150" text-anchor="middle" font-size="10" fill="var(--pt-teal)">SciPy HiGHS 毫秒级精确求解</text>
      <line x1="416" y1="74" x2="454" y2="62" stroke="var(--pt-teal)" stroke-width="2.2"/>
      <line x1="416" y1="130" x2="454" y2="142" stroke="var(--pt-violet)" stroke-width="2.2"/>
      <rect x="454" y="28" width="164" height="66" rx="9" fill="var(--pt-teal-soft)" stroke="var(--pt-teal)" stroke-width="1.8"/>
      <text x="536" y="52" text-anchor="middle" font-size="11.5" font-weight="700" fill="var(--pt-teal)">输出 A：车间执行计划</text>
      <text x="536" y="72" text-anchor="middle" font-size="10" fill="var(--text)">粉磨启停 x_t + 储能充放曲线</text>
      <rect x="454" y="110" width="164" height="66" rx="9" fill="var(--surface)" stroke="var(--pt-violet)" stroke-width="1.8"/>
      <text x="536" y="134" text-anchor="middle" font-size="11.5" font-weight="700" fill="var(--pt-violet)">输出 B：日前申报 Q_DA,t</text>
      <text x="536" y="154" text-anchor="middle" font-size="10" fill="var(--text)">与新排产 1:1 对齐，防实时偏差</text>
      <text x="320" y="200" text-anchor="middle" font-size="10.8" fill="var(--muted)">若为二级零售用户，输出 B 同步发给合作售电公司用于次日批发集中申报（批零协同降本）</text>
    </svg>`,
  },
  {
    id: "production-boundary",
    title: "现代工业交易风控台：算法建议、确定性校验与人工授权闭环",
    chapter: "drift-ops",
    category: "ops",
    kind: "概念插画",
    summary: "现代控制室概念插画（已彻底替换旧版古典拱门印章图）：左侧预测区间与漂移仪表盘输入中央确定性规则校验屏，经工程师复核授权后写入右侧执行与清分对账台账。",
    readingSteps: [
      "左侧多屏展示概率预测扇形带与滚动覆盖率监控信号。",
      "中央工程师工作站代表物理硬约束拦截与人工风控审批（Human-in-the-Loop）。",
      "右侧执行终端与底部回馈闭环代表正式申报成交及 D+1 独立结算对账。",
    ],
    takeaway: "大模型与机器学习只产出“候选建议”，硬约束校验、金额核算和正式报单必须由确定性代码与授权人员把关。",
    imageSrc: "./images/concepts/production-boundary.webp",
  },
  {
    id: "seven-layer-ops",
    title: "生产七层分层与 LLM 职责边界",
    chapter: "drift-ops",
    category: "ops",
    kind: "教学结构图",
    summary: "生产系统七层流水线图：从第 1 层特征快照到第 7 层独立清分复盘，每一层谁负责、哪些环节严禁大模型幻觉介入一目了然。",
    readingSteps: [
      "第 1–2 层锁定 as-of 特征快照与模型版本，保证离线回放与线上推理同源。",
      "第 3–4 层由带生效日期（effective_from）的确定性规则配置包裹 LP/MILP 求解器。",
      "第 5–7 层严格隔离人工审批、真实成交台账与独立清分对账器。",
    ],
    takeaway: "严禁让文本大模型（LLM）直接心算电费金额或跳过确定性校验直连交易申报接口。",
    svg: `<svg viewBox="0 0 640 198" role="img" aria-label="生产七层分层架构图">
      ${[
        ["1.特征版本", "as-of 快照", "var(--pt-teal)"],
        ["2.预测服务", "模型+区间", "var(--pt-violet)"],
        ["3.规则约束", "确定性校验", "var(--accent)"],
        ["4.优化建议", "LP/MILP", "var(--accent)"],
        ["5.人工审查", "授权审批", "var(--pt-red)"],
        ["6.执行台账", "真实成交", "var(--pt-teal)"],
        ["7.清分复盘", "独立对账", "var(--muted)"],
      ]
        .map(([t, s, c], i) => {
          const x = 18 + i * 87;
          return `<rect x="${x}" y="44" width="79" height="84" rx="8" fill="var(--surface)" stroke="${c}" stroke-width="2"/>
          <text x="${x + 39.5}" y="78" text-anchor="middle" font-size="10.5" font-weight="700" fill="var(--text)">${t}</text>
          <text x="${x + 39.5}" y="102" text-anchor="middle" font-size="9.5" fill="var(--muted)">${s}</text>
          ${i < 6 ? `<line x1="${x + 79}" y1="86" x2="${x + 87}" y2="86" stroke="var(--muted)" stroke-width="2"/>` : ""}`;
        })
        .join("")}
      <rect x="192" y="146" width="166" height="32" rx="6" fill="var(--accent-soft)" stroke="var(--accent)"/>
      <text x="275" y="166" text-anchor="middle" font-size="11" fill="var(--accent)">确定性代码 · 禁止幻觉</text>
      <rect x="372" y="146" width="246" height="32" rx="6" fill="var(--surface-soft)" stroke="var(--border)"/>
      <text x="495" y="166" text-anchor="middle" font-size="11" fill="var(--muted)">LLM 仅用于规则条款检索、解释与复盘摘要</text>
    </svg>`,
  },
  {
    id: "audit-five-cards",
    title: "五表全链路审计追踪与 A/B/C/D 归因视觉卡片",
    chapter: "audit-replay",
    category: "ops",
    kind: "概念插画",
    summary: "编辑风概念插画：五张带时间戳与关联链条的数据档案卡从左至右串联决策请求、快照、预测、三数分离策略与最终结算单，下方四象限天平代表单变量归因。",
    readingSteps: [
      "上方五张互锁卡片象征每次交易申报不可篡改的血缘证据链。",
      "第四张卡片清晰分成三条并列刻度，对应建议量、风控批准量与市场成交量三数分离。",
      "下方 2×2 对照矩阵代表固定其他环节、每次只替换预测或策略以拆清真实净收益。",
    ],
    takeaway: "只有把每一分钱节省归因到具体模块且零物理违约，离线回放才具备上线说服力。",
    imageSrc: "./images/concepts/audit-five-cards.webp",
  },
  {
    id: "five-table-lineage",
    title: "五表全链路审计 Schema 主外键关系图",
    chapter: "audit-replay",
    category: "ops",
    kind: "教学结构图",
    summary: "用 case_id、feature_snapshot_id 与 rule_version 串联五张核心审计表，把模型误差、人工改单和市场未成交彻底剥离。",
    readingSteps: [
      "从表 1（decision_requests）出发：用主键 case_id 锁死 decision_at 与当日生效 rule_version。",
      "经外键 feature_snapshot_id 查表 2 与表 3：断言所有输入行 available_at ≤ decision_at，绑定不可变预测版本。",
      "看表 4（strategy_outputs）与表 5（actuals_bills）：三数分离列（proposed / approved / executed）连接事后计量真值 Q_A 与结算单版本。",
    ],
    takeaway: "决不能拿表 4 的市场成交量 executed_qty 当作表 5 的工厂真实负荷 Q_A 回灌训练预测模型！",
    svg: `<svg viewBox="0 0 640 206" role="img" aria-label="五表审计追踪主外键关联图">
      ${[
        ["1.决策请求表", "PK: case_id\ndecision_at / rule_ver", 18, "var(--border)"],
        ["2.特征快照表", "PK: snapshot_id\navailable_at ≤ dec", 142, "var(--pt-teal)"],
        ["3.发行预测表", "PK: forecast_id\nFK: snapshot_id", 266, "var(--pt-violet)"],
        ["4.策略结果表", "proposed / approved\nexecuted_qty 三列", 390, "var(--accent)"],
        ["5.实际与账单表", "计量 Q_A / P_settled\nbill_ver (日清/月结)", 514, "var(--pt-red)"],
      ]
        .map(
          ([t, s, x, col], i) => `<rect x="${x}" y="42" width="108" height="100" rx="9" fill="var(--surface)" stroke="${col}" stroke-width="2"/>
        <text x="${Number(x) + 54}" y="68" text-anchor="middle" font-size="11.5" font-weight="700" fill="var(--text)">${t}</text>
        <text x="${Number(x) + 54}" y="96" text-anchor="middle" font-size="9.6" fill="var(--muted)">${String(s).split("\n")[0]}</text>
        <text x="${Number(x) + 54}" y="116" text-anchor="middle" font-size="9.6" fill="var(--muted)">${String(s).split("\n")[1]}</text>
        ${i < 4 ? `<line x1="${Number(x) + 108}" y1="92" x2="${Number(x) + 124}" y2="92" stroke="var(--accent)" stroke-width="2.2"/>` : ""}`,
        )
        .join("")}
      <text x="320" y="24" text-anchor="middle" font-size="11" font-weight="650" fill="var(--accent)">全局血缘追踪键：case_id 贯穿表 1→3→4→5 · feature_snapshot_id 锁死表 1↔2↔3</text>
      <text x="320" y="178" text-anchor="middle" font-size="11" fill="var(--muted)">人工改单贡献 = Cost(approved) − Cost(proposed) · 撮合执行差异 = Cost(executed) − Cost(approved)</text>
    </svg>`,
  },
  {
    id: "python-pipeline-arch",
    title: "双层 Python 实战工坊架构与八周交付闭环图",
    chapter: "python-lab",
    category: "ops",
    kind: "教学结构图",
    summary: "展示入门级零依赖对账尺（power_market_lab.py）与进阶级 uv + SciPy HiGHS 全栈流水线（industrial_trading_pipeline）如何衔接八周通关作品集。",
    readingSteps: [
      "上层（零依赖标准库）：单文件复算两区精确 LP、中长期曲线分解、13,710 元账单、CVaR 与粉磨穷举，作为永不骗人的“基准对账尺”。",
      "下层（uv + ruff + SciPy HiGHS 工业级四步流水线）：step1 时点快照与变形测试 → step2 LEAR/分位数预测 → step3 200 条联合情景 → step4 24h 随机 CVaR + 粉磨储能 MILP。",
      "最右端输出三张验收成绩单（预测误差榜、CRPS/覆盖率概率榜、A/B/C/D 净电费与零违约决策榜），直接构成入职首月实战脚手架。",
    ],
    takeaway: "先用标准库把账算对一分不差，再上 uv + HiGHS 跑通 24 小时预测与联合 MILP 求解。",
    svg: `<svg viewBox="0 0 640 218" role="img" aria-label="双层 Python 实战工坊数据流架构图">
      <rect x="24" y="22" width="592" height="58" rx="9" fill="var(--surface)" stroke="var(--pt-teal)" stroke-width="1.8"/>
      <text x="42" y="46" font-size="12" font-weight="700" fill="var(--pt-teal)">第 1 层：零依赖标准库对账尺（power_market_lab.py）</text>
      <text x="42" y="66" font-size="10.5" fill="var(--muted)">Python 3.10+ 直接运行 · 精确核验两区 LP、中长期分解、13,710 元账单、NYISO Decimal、CVaR 与粉磨排产断言</text>

      <rect x="24" y="96" width="592" height="96" rx="10" fill="var(--surface)" stroke="var(--accent)" stroke-width="2"/>
      <text x="42" y="118" font-size="12" font-weight="700" fill="var(--accent)">第 2 层：工业级 24h 预测→优化流水线（industrial_trading_pipeline · uv + ruff + SciPy HiGHS）</text>
      ${[
        ["Step 1", "as-of 快照\n+ 变形测试", 40, "var(--pt-teal)"],
        ["Step 2", "Seasonal / LEAR\n+ 分位数回归", 182, "var(--pt-violet)"],
        ["Step 3", "S=200 联合情景\n+ CRPS / 协方差", 324, "var(--accent)"],
        ["Step 4", "HiGHS 24h MILP\n+ A/B/C/D 成绩单", 466, "var(--pt-red)"],
      ]
        .map(
          ([st, lb, x, col], i) => `<g>
        <rect x="${x}" y="128" width="126" height="52" rx="7" fill="var(--surface-soft)" stroke="${col}" stroke-width="1.6"/>
        <text x="${Number(x) + 63}" y="146" text-anchor="middle" font-size="10.5" font-weight="700" fill="${col}">${st}</text>
        <text x="${Number(x) + 63}" y="161" text-anchor="middle" font-size="9.5" fill="var(--text)">${String(lb).split("\n")[0]}</text>
        <text x="${Number(x) + 63}" y="174" text-anchor="middle" font-size="9.5" fill="var(--muted)">${String(lb).split("\n")[1]}</text>
        ${i < 3 ? `<line x1="${Number(x) + 126}" y1="154" x2="${Number(x) + 142}" y2="154" stroke="var(--accent)" stroke-width="2"/>` : ""}
      </g>`,
        )
        .join("")}
      <text x="320" y="209" text-anchor="middle" font-size="10.5" fill="var(--muted)">一键复现命令：uv run python run_all.py · 代码规范门禁：uvx ruff check .</text>
    </svg>`,
  },
];

export const diagramById = (id: string) => diagrams.find((d) => d.id === id);

export interface FrameworkCard {
  id: string;
  title: string;
  role: string;
  figureId: string;
  modules: string[];
}

const frameworkMap: Record<string, FrameworkCard[]> = {
  "settlement-bill": [
    { id: "bill-formula", title: "三段式与结算点", role: "批发结算骨架与参考点口径", figureId: "settlement-flow", modules: ["bill-three-part", "bill-ref-node"] },
    { id: "bill-retail-total", title: "零售套餐与到户账单", role: "批零风险缓冲与完整电费单", figureId: "retail-vs-proxy-bill", modules: ["bill-retail-plan", "bill-full-bill"] },
  ],
  "tsfm-benchmark": [
    { id: "tsfm-baseline-input", title: "强基线与张量契约", role: "先过 LEAR/GBDT、再对 Patch", figureId: "tsfm-tensor-patch", modules: ["tsfm-task-baseline", "tsfm-input-patch"] },
    { id: "tsfm-evidence-cost", title: "论文边界与账单检验", role: "协变量噪声与 330 元悖论", figureId: "settlement-flow", modules: ["tsfm-covariate-evidence", "tsfm-mae-cost"] },
  ],
  "cvar-procurement": [
    { id: "cvar-frontier-lp", title: "尾部均值与切换几何", role: "分数截断、双切换点与 R–U 线性化", figureId: "cvar-frontier", modules: ["cvar-tail-def", "cvar-lambda-lp"] },
    { id: "cvar-guardrail-spo", title: "非预见性与监管护栏", role: "防虚报回收与决策导向学习", figureId: "retail-wholesale-art", modules: ["cvar-non-anticipativity", "cvar-clawback-spo"] },
  ],
  "industrial-flex": [
    { id: "flex-mill-model", title: "粉磨排产 MILP", role: "刚性窑 vs 柔性磨与库容启停", figureId: "flex-dispatch", modules: ["mill-milp", "flex-bidding-sync"] },
    { id: "flex-storage-vpp", title: "储能套利与 VPP 履约", role: "往返损耗衰减与 357 号文连续响应", figureId: "dispatch-to-bidding-loop", modules: ["storage-vpp", "vpp-baseline-rule"] },
  ],
  "audit-replay": [
    { id: "ops-lineage", title: "回放边界与五表留痕", role: "不可变血缘与三数分离", figureId: "five-table-lineage", modules: ["replay-why-scope", "five-tables"] },
    { id: "ops-attribution", title: "单变量归因与开源分工", role: "A/B/C/D 成绩单与零 404 依赖", figureId: "audit-five-cards", modules: ["attribution-abcd", "repo-boundary"] },
  ],
};

const moduleFigureMap: Record<string, string> = {
  "bill-three-part": "settlement-flow",
  "bill-ref-node": "two-zone-congestion",
  "bill-retail-plan": "retail-wholesale-art",
  "bill-full-bill": "retail-vs-proxy-bill",
  "tsfm-task-baseline": "three-clocks",
  "tsfm-input-patch": "tsfm-tensor-patch",
  "tsfm-covariate-evidence": "tsfm-tensor-patch",
  "tsfm-mae-cost": "settlement-flow",
  "cvar-tail-def": "cvar-frontier",
  "cvar-lambda-lp": "cvar-frontier",
  "cvar-non-anticipativity": "marginal-vs-joint",
  "cvar-clawback-spo": "retail-wholesale-art",
  "mill-milp": "flex-dispatch",
  "flex-bidding-sync": "dispatch-to-bidding-loop",
  "storage-vpp": "dispatch-to-bidding-loop",
  "vpp-baseline-rule": "market-roles-topology",
  "replay-why-scope": "audit-five-cards",
  "five-tables": "five-table-lineage",
  "attribution-abcd": "audit-five-cards",
  "repo-boundary": "seven-layer-ops",
};

const foundationVisualMap: Record<string, string> = {
  "market-roles": "market-roles-topology",
  "nodal-pricing": "two-zone-congestion",
  "mid-long-term": "curve-decomposition-24h",
  "settlement-bill": "retail-vs-proxy-bill",
  "asof-cutoff": "three-clocks",
  "tsfm-benchmark": "tsfm-tensor-patch",
  "quantiles-risk": "marginal-vs-joint",
  "cvar-procurement": "cvar-frontier",
  "industrial-flex": "dispatch-to-bidding-loop",
  "drift-ops": "seven-layer-ops",
  "audit-replay": "five-table-lineage",
  "python-lab": "python-pipeline-arch",
  "roadmap-week1": "trading-timeline-d365",
  "answers-sources": "settlement-flow",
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
  return `<div class="framework-picker">${fws
    .map((fw, idx) => {
      const startIndex = Math.max(0, moduleIds.indexOf(fw.modules[0]));
      const d = diagramById(fw.figureId);
      return `<button type="button" class="framework-card" data-guide-framework="${e(fw.id)}" data-module-start="${startIndex}" aria-pressed="${idx === 0}"><span class="framework-preview${d?.imageSrc ? " is-raster-paper" : ""}">${d ? renderDiagramVisual(d) : ""}</span><span class="framework-copy"><span class="framework-role">${e(fw.role)}</span><strong>${e(fw.title)}</strong><span>${fw.modules.length} 个模块</span></span><span class="framework-open" aria-hidden="true">→</span></button>`;
    })
    .join("")}</div>`;
}

export function renderModuleVisual(_chapterId: string, moduleId: string): string {
  const d = diagramById(moduleFigureMap[moduleId] ?? "market-chain");
  if (!d) return "";
  const dataImg = d.imageSrc ? `data-image="${e(d.imageSrc)}" data-caption="${e(`${d.kind} · ${d.title}：${d.summary}`)}"` : "";
  return `<div class="guide-visual-pair">
    <figure class="guide-paper">
      <div class="guide-figure-meta"><span>${e(d.kind)}</span><span>${d.imageSrc ? "点击放大查看" : "代码确定性绘制"}</span></div>
      ${
        d.imageSrc
          ? `<button type="button" class="guide-paper-zoom is-raster-paper" ${dataImg} aria-label="放大查看：${e(d.title)}">${renderDiagramVisual(d)}</button>`
          : `<div class="guide-paper-zoom" style="cursor:default">${renderDiagramVisual(d)}</div>`
      }
      <figcaption><b>${e(d.title)}</b>${e(d.summary)}</figcaption>
    </figure>
    <aside class="guide-read-map"><span class="eyebrow">三步读图</span><ol>${d.readingSteps.map((s, i) => `<li><span>${i + 1}</span><p>${e(s)}</p></li>`).join("")}</ol><p class="guide-visual-takeaway">${e(d.takeaway)}</p></aside>
  </div>`;
}

export function renderInlineDiagram(figId: string): string {
  const d = diagramById(figId);
  if (!d) return "";
  return `<section class="guide-inline" data-inline-figure="${e(d.id)}"><div class="section-title"><div><span class="eyebrow">${e(d.kind)} · 核心机制图解</span><h3>${e(d.title)}</h3></div><a href="#/figures">去图解画廊 →</a></div><figure class="guide-sketch">${
    d.imageSrc
      ? `<button type="button" class="image-zoom is-raster-paper" data-image="${e(d.imageSrc)}" data-caption="${e(`${d.kind} · ${d.title}`)}" aria-label="放大图片：${e(d.title)}"><img src="${e(d.imageSrc)}" alt="${e(d.summary)}" loading="lazy"></button>`
      : d.svg ?? ""
  }<figcaption>${e(d.summary)}<span>${e(d.kind)}</span></figcaption><ol class="guide-flow">${d.readingSteps.map((s, i) => `<li><small>读图 0${i + 1}</small><span>${e(s)}</span></li>`).join("")}</ol></figure></section>`;
}

export function renderFoundationVisual(chapterId: string): string {
  const figId = foundationVisualMap[chapterId];
  if (!figId) return "";
  return renderInlineDiagram(figId);
}
