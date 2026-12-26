import "./labs.css";
import { renderLabPlayer, mountLabPlayer, type LabPlayer } from "./lab-player";
import { mathHtml } from "./markdown";
import {
  parseNumber,
  twoZoneClearing,
  meritOrderClearing,
  decomposeMltCurve,
  summarizeSettlement,
  defaultFourHourRows,
  nyisoObservedRows,
  latestAsOf,
  pinballLoss,
  jointTrajectoryStats,
  covarianceGapCase,
  evaluateProcurementRisk,
  evaluateMillSchedule,
  bestMillSchedule,
  storageArbitrage,
  vppComplianceCheck,
  driftDiagnosis,
  type CurveProfileKind,
  type SettlementRow,
  type MillResult,
} from "./lab-math";

type Values = Record<string, number>;
type Field = {
  id: string;
  label: string;
  unit?: string;
  help: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  integer?: boolean;
  choices?: [number, string][];
  toggle?: boolean;
};
type Result = { html: string; snapshot: unknown };
export interface LabMeta {
  id: string;
  title: string;
  category: "market" | "data" | "strategy" | "ops";
  chapter: string;
  question: string;
  scope: string;
  source: string;
  article: string;
  fields: Field[];
  presets: { label: string; values: Values }[];
  calculate: (values: Values) => Result;
}

const esc = (value: unknown): string =>
  String(value).replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!,
  );
const fmt = (value: number, digits = 2): string =>
  Number.isFinite(value)
    ? value.toLocaleString("zh-CN", {
        maximumFractionDigits: digits,
        minimumFractionDigits: 0,
        useGrouping: false,
      })
    : "不可计算";
const metric = (label: string, value: string, tone = "") =>
  `<div class="pt-metric ${tone}"><span>${esc(label)}</span><strong>${esc(value)}</strong></div>`;
const equation = (latex: string, substitution: string) =>
  `<div class="pt-equation"><div class="pt-equation-math">${mathHtml(latex, false)}</div><p>${esc(substitution)}</p></div>`;
const note = (text: string, warning = false, actionHtml = "") =>
  `<p class="pt-interpretation${warning ? " pt-warning" : ""}">${esc(text)}${actionHtml}</p>`;
const table = (headings: string[], rows: (string | number)[][], caption?: string) =>
  `<div class="table-scroll" role="region" tabindex="0"><table>${caption ? `<caption>${esc(caption)}</caption>` : ""}<thead><tr>${headings.map((h) => `<th scope="col">${esc(h)}</th>`).join("")}</tr></thead><tbody>${rows.map((row) => `<tr>${row.map((cell) => `<td>${esc(cell)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;

const labs: Record<string, LabMeta> = {
  "bid-stack": {
    id: "bid-stack",
    title: "发电阶梯报价撮合：边际出清与深谷负电价模拟",
    category: "market",
    chapter: "nodal-pricing",
    question: "为什么午间光伏大发时现货电价会暴跌甚至出现负电价（−50 元/MWh）？最后一台“边际机组”又是怎样决定全网统一成交价的？",
    scope: "教学模拟 · 单母线无阻塞 1 小时竞价撮合，包含火电最小技术出力刚性底荷、新能源零/负报价段、基荷煤电与调峰机组四段阶梯。",
    source: "第 02 章（发电侧报量报价阶梯、净负荷鸭子曲线与负电价机制）",
    article: "02-unit-and-sced",
    fields: [
      { id: "demand", label: "系统总用电负荷", unit: "MW", help: "全网这一小时总需求；调低需求或调高光伏可观察边际机组左移", value: 160, min: 40, max: 260, step: 5 },
      { id: "solarCap", label: "新能源可用出力", unit: "MW", help: "光伏/风电当前最大可发功率", value: 20, min: 0, max: 160, step: 5 },
      { id: "solarBid", label: "新能源申报价格", unit: "元/MWh", help: "可设为 0 或负数（如 −50，反映绿证/机制外必发意愿或避免启停机会成本）", value: 0, min: -100, max: 200, step: 10 },
      { id: "mustRunMw", label: "火电最小技术出力底荷", unit: "MW", help: "煤电机组不停炉必须维持的最小刚性出力，优先占掉负荷空间", value: 30, min: 0, max: 90, step: 5 },
      { id: "coalBaseCap", label: "基荷煤电总容量", unit: "MW", help: "含最小技术出力在内的基荷煤电装机上限", value: 90, min: 20, max: 150, step: 5 },
      { id: "coalBaseBid", label: "基荷煤电报价", unit: "元/MWh", help: "高效大型煤电机组边际燃料报价", value: 260, min: 100, max: 500, step: 10 },
      { id: "coalPeakCap", label: "调峰机组总容量", unit: "MW", help: "高成本调峰煤电或燃气机组容量", value: 80, min: 20, max: 150, step: 5 },
      { id: "coalPeakBid", label: "调峰机组报价", unit: "元/MWh", help: "晚高峰顶峰机组的较高边际报价", value: 480, min: 200, max: 1000, step: 10 },
    ],
    presets: [
      { label: "晚高峰常规出清（480 元/MWh）", values: { demand: 160, solarCap: 20, solarBid: 0, mustRunMw: 30, coalBaseCap: 90, coalBaseBid: 260, coalPeakCap: 80, coalPeakBid: 480 } },
      { label: "午间光伏压低电价（260 元/MWh）", values: { demand: 130, solarCap: 70, solarBid: 0, mustRunMw: 30, coalBaseCap: 90, coalBaseBid: 260, coalPeakCap: 80, coalPeakBid: 480 } },
      { label: "节假日深谷负电价（−50 元/MWh）", values: { demand: 95, solarCap: 85, solarBid: -50, mustRunMw: 30, coalBaseCap: 90, coalBaseBid: 260, coalPeakCap: 80, coalPeakBid: 480 } },
    ],
    calculate(v) {
      const stack = meritOrderClearing({
        demand: v.demand,
        solarCap: v.solarCap,
        solarBid: v.solarBid,
        coalBaseCap: v.coalBaseCap,
        coalBaseBid: v.coalBaseBid,
        coalPeakCap: v.coalPeakCap,
        coalPeakBid: v.coalPeakBid,
        mustRunMw: v.mustRunMw,
      });
      const html =
        `<div class="pt-metrics">${metric("全市场统一出清价", `${fmt(stack.clearingPrice, 0)} 元/MWh`, stack.negativePrice ? "is-negative" : "is-positive")}${metric("决定电价的边际机组", stack.marginalUnit)}${metric("扣新能源后净负荷", `${fmt(stack.netLoad, 0)} MW`)}</div>` +
        equation(
          "P_{\\text{clear}} = b_{k^*}, \\quad \\text{其中 } \\sum_{i < k^*} Q_i^{\max} < D_{\\text{total}} \\le \\sum_{i \\le k^*} Q_i^{\max}",
          `总需求 ${fmt(v.demand, 0)} MW，实际成交 ${fmt(stack.totalDispatched, 0)} MW；系统可变燃料总成本 ${fmt(stack.totalFuelCost, 0)} 元，统一出清电能量结算总额 ${fmt(stack.totalSettlementPay, 0)} 元（边际内机组贡献毛利 ${fmt(stack.inframarginalSurplus, 0)} 元）。`,
        ) +
        table(
          ["出清顺序与报价段", "可用容量 (MW)", "申报电价 (元/MWh)", "中标出力 (MW)", "角色判定"],
          stack.segments.map((s, idx) => [
            `${idx + 1}. ${s.label}`,
            fmt(s.cap, 0),
            s.isMustRun ? `${fmt(s.bid, 0)}（刚性必发）` : fmt(s.bid, 0),
            fmt(s.dispatched, 0),
            s.isMarginal ? "★ 边际定价段" : s.dispatched > 0 ? "全额/底荷中标" : "未中标（报价过高）",
          ]),
          "单时段发电侧分段报价（Merit-Order Bid Stack）撮合明细",
        ) +
        (stack.feasible
          ? note(
              stack.negativePrice
                ? `负电价是怎么来的？火电为了不停炉保留了 ${fmt(v.mustRunMw, 0)} MW 最小技术出力，留给市场的净空间只剩 ${fmt(Math.max(0, v.demand - v.mustRunMw), 0)} MW，而报 ${fmt(v.solarBid, 0)} 元/MWh 的新能源有 ${fmt(v.solarCap, 0)} MW（发生弃光 ${fmt(stack.solarCurtailed, 0)} MW），新能源自己成了边际机组！这正是现货市场向储能和水泥粉磨发出的强烈“快在午间多用电”价格信号。`
                : `统一边际出清（Pay-as-Cleared）并不是“白送低价电厂暴利”：如果改成按各自报价结算（Pay-as-Bid），低成本煤电和光伏就会纷纷猜测最高边际价并把报价抬高到 ${fmt(stack.clearingPrice, 0)} 元附近，反而破坏按真实边际成本排队的经济调度效率。`,
            )
          : note(`系统总装机不足，缺口 ${fmt(stack.shortfall, 0)} MW！真实市场中将触发市场最高限价或需求响应有序用电。`, true));
      return { html, snapshot: { evidence: "教学模拟", stack } };
    },
  },

  clearing: {
    id: "clearing",
    title: "两区出清：线路阻塞怎样拉开两地电价",
    category: "market",
    chapter: "nodal-pricing",
    question: "A 区电便宜（200 元/MWh）、B 区电贵（450 元/MWh），为什么 B 区不能一直用 A 区的便宜电？把联络线上限从 40 MW 调到 35 MW 或把 B 区报价调低看看。",
    scope: "教学模拟 · 精确两节点 LP 经济调度 + 微扰边际定价（LMP = ∂C*/∂D），完整支持正反向跨区潮流、A 区弃光阻塞与满发边界。",
    source: "第 02 章（节点边际电价 LMP、阻塞影子价格与统一结算点）· 配套练习 2",
    article: "02-unit-and-sced",
    fields: [
      { id: "loadA", label: "A 区用电负荷", unit: "MW", help: "A 区这一小时总共要用多少电", value: 30, min: 0, max: 150, step: 5 },
      { id: "loadB", label: "B 区用电负荷", unit: "MW", help: "B 区（负荷中心）这一小时要用多少电", value: 80, min: 0, max: 150, step: 5 },
      { id: "capA", label: "A 区火电最大发电能力", unit: "MW", help: "A 区火电机组最多能发多少电", value: 100, min: 0, max: 200, step: 5 },
      { id: "bidA", label: "A 区火电报价", unit: "元/MWh", help: "A 区火电每发 1 MWh 电的报价", value: 200, min: 0, max: 1000, step: 10 },
      { id: "capB", label: "B 区火电最大发电能力", unit: "MW", help: "B 区本地火电最多能发多少电", value: 70, min: 0, max: 200, step: 5 },
      { id: "bidB", label: "B 区火电报价", unit: "元/MWh", help: "B 区火电每发 1 MWh 电的报价", value: 450, min: 0, max: 1000, step: 10 },
      { id: "solarA", label: "A 区零成本光伏出力", unit: "MW", help: "燃料边际成本为 0 的光伏电力；超过本地消纳+外送上限时会弃光", value: 0, min: 0, max: 120, step: 5 },
      { id: "lineLimit", label: "联络线双向输送上限", unit: "MW", help: "允许跨区输送的最大功率 |f| ≤ F；调小会触发输电阻塞", value: 40, min: 0, max: 120, step: 5 },
    ],
    presets: [
      { label: "默认场景：线路限 40 MW（阻塞）", values: { loadA: 30, loadB: 80, capA: 100, bidA: 200, capB: 70, bidB: 450, solarA: 0, lineLimit: 40 } },
      { label: "练习 2(a)：线路收紧到 35 MW", values: { loadA: 30, loadB: 80, capA: 100, bidA: 200, capB: 70, bidB: 450, solarA: 0, lineLimit: 35 } },
      { label: "反向送电 B→A 未阻塞（同价 200）", values: { loadA: 30, loadB: 30, capA: 100, bidA: 450, capB: 100, bidB: 200, solarA: 0, lineLimit: 40 } },
    ],
    calculate(v) {
      const clearing = twoZoneClearing({
        loadA: v.loadA, loadB: v.loadB, capA: v.capA, bidA: v.bidA,
        capB: v.capB, bidB: v.bidB, solarA: v.solarA, lineLimit: v.lineLimit,
      });
      const flowText =
        Math.abs(clearing.flowAtoB) < 1e-6
          ? "跨区潮流为 0 MW"
          : clearing.flowAtoB > 0
            ? `正向从 A 送往 B 为 ${fmt(clearing.flowAtoB, 0)} MW`
            : `反向从 B 送往 A 为 ${fmt(-clearing.flowAtoB, 0)} MW`;
      const priceExplanation = clearing.congested
        ? `联络线已满载阻塞！此时两地节点电价差 LMP_B − LMP_A = ${fmt(clearing.spread, 0)} 元/MWh，其绝对值 ${fmt(Math.abs(clearing.spread), 0)} 元/MWh 恰好等于把联络线扩容 1 MW 能为全系统节省的发电成本（拉格朗日影子价格）。`
        : "联络线尚未满载（无阻塞且忽略网损），全网共享同一台边际电源，因此 A、B 两区节点电价严格相等，价差为 0 元/MWh。";
      const html =
        `<div class="pt-metrics">${metric("两区最小总发电成本", `${fmt(clearing.totalCost, 0)} 元`)}${metric("节点电价 LMP（A / B）", `${fmt(clearing.lmpA, 0)} / ${fmt(clearing.lmpB, 0)} 元`)}${metric("阻塞价差（B 减 A）", `${fmt(clearing.spread, 0)} 元/MWh`, clearing.spread !== 0 ? "is-negative" : "is-positive")}</div>` +
        equation(
          "C^* = b_A g_A^* + b_B g_B^*, \\qquad \\text{LMP}_i = \\frac{\\partial C^*(D_A, D_B)}{\\partial D_i}",
          `${fmt(clearing.genA, 0)} MW × ${fmt(v.bidA, 0)} 元/MWh + ${fmt(clearing.genB, 0)} MW × ${fmt(v.bidB, 0)} 元/MWh = ${fmt(clearing.totalCost, 0)} 元（1 小时时段内功率 MW 与电量 MWh 数值相等）。`,
        ) +
        table(
          ["区域", "用电负荷 (MW)", "光伏实际消纳 (MW)", "火电发电 (MW)", "火电成本 (元)", "节点电价 LMP (元/MWh)"],
          [
            ["A 区", fmt(v.loadA, 0), `${fmt(clearing.solarUsed, 0)}${clearing.solarCurtailed > 0 ? `（弃光 ${fmt(clearing.solarCurtailed, 0)}）` : ""}`, fmt(clearing.genA, 0), fmt(clearing.costA, 0), fmt(clearing.lmpA, 0)],
            ["B 区", fmt(v.loadB, 0), "—", fmt(clearing.genB, 0), fmt(clearing.costB, 0), fmt(clearing.lmpB, 0)],
          ],
          "两区精确 LP 经济调度明细（支持正向 A→B、反向 B→A 与弃光边界）",
        ) +
        (clearing.feasible
          ? note(`当前潮流：${flowText}（输送上限 ±${fmt(v.lineLimit, 0)} MW）。${priceExplanation}`)
          : note(`当前总供电或跨区输送能力不足，电力缺口 ${fmt(clearing.shortfall, 0)} MW。请提高机组容量上限或联络线上限。`, true));
      return { html, snapshot: { evidence: "教学模拟", clearing } };
    },
  },

  "curve-decomp": {
    id: "curve-decomp",
    title: "中长期 24 时段曲线分解与 50% / 80%–120% 考核沙盘",
    category: "market",
    chapter: "mid-long-term",
    question: "签了年度长协和月度补仓合同后，怎么把一笔总电量拆成每天 24 个小时的持仓 H_t？为什么不能把中长期签得太少（<50% / <80%）或太多（>120%）？",
    scope: "教学模拟 · 对齐《皖能源电力〔2026〕52 号》年度签约 ≥50%（差额按 0.05 元/kWh 增补保函）及全年净合同电量 80%～120% 免考核区间（超界按燃煤基准价 0.3844×30% = 0.11532 元/kWh 回收）。",
    source: "第 03 章（中长期交易品种、24 时段分解曲线与区间考核红线）",
    article: "01-anhui-rules",
    fields: [
      { id: "prevYearDailyMwh", label: "上年日均实际用电基数", unit: "MWh/日", help: "240 MWh/日对应平均负荷 10 MW（年用电约 8,760 万 kWh）", value: 240, min: 100, max: 500, step: 10 },
      { id: "annualDailyMwh", label: "年度长协日折算电量", unit: "MWh/日", help: "规则要求不低于上年实际用电量的 50%（本默认基数下至少 120 MWh/日）", value: 132, min: 0, max: 400, step: 6 },
      { id: "monthlyDailyMwh", label: "月度与月内净补仓电量", unit: "MWh/日", help: "通过月度竞价或月内滚动撮合增减的净电量（可填负数代表转让卖出）", value: 84, min: -100, max: 300, step: 6 },
      { id: "actualDailyMwh", label: "当期日均实际用电量", unit: "MWh/日", help: "用来核算全年净合同电量占比是否落在 80%～120% 安全带", value: 240, min: 100, max: 500, step: 10 },
      { id: "mechSharePct", label: "扣减新能源机制电量比例", unit: "%", help: "52 号文规定 80%～120% 基数需扣减机制电量比例（方案预计约 20%，设 0 为不扣减粗算）", value: 0, min: 0, max: 40, step: 5 },
      { id: "profile", label: "24 时段曲线分解形状", help: "不同分解曲线决定每个小时锁定的 H_t，直接改变午间与晚高峰现货敞口", value: 1, min: 0, max: 2, step: 1, integer: true, choices: [[0, "平段均匀线（24 小时各占 1/24）"], [1, "安徽工商业峰平谷比例曲线"], [2, "午间光伏消纳凹陷曲线（11–15 时少锁长协）"]] },
    ],
    presets: [
      { label: "合规稳健底仓（年度 55% + 净仓 90%）", values: { prevYearDailyMwh: 240, annualDailyMwh: 132, monthlyDailyMwh: 84, actualDailyMwh: 240, mechSharePct: 0, profile: 1 } },
      { label: "年度未达 50% 红线（触发保函增补）", values: { prevYearDailyMwh: 240, annualDailyMwh: 96, monthlyDailyMwh: 108, actualDailyMwh: 240, mechSharePct: 0, profile: 0 } },
      { label: "扣 20% 机制电量后超 120% 上限（触发考核）", values: { prevYearDailyMwh: 240, annualDailyMwh: 144, monthlyDailyMwh: 108, actualDailyMwh: 240, mechSharePct: 20, profile: 2 } },
    ],
    calculate(v) {
      const profileKey: CurveProfileKind = (["flat", "tou", "solar-dip"] as const)[v.profile] ?? "tou";
      const decomp = decomposeMltCurve({
        prevYearDailyMwh: v.prevYearDailyMwh,
        annualDailyMwh: v.annualDailyMwh,
        monthlyDailyMwh: v.monthlyDailyMwh,
        actualDailyMwh: v.actualDailyMwh,
        mechSharePct: v.mechSharePct,
        profile: profileKey,
      });
      const sampleHours = [3, 9, 12, 18, 21].map((idx) => decomp.hourly[idx]);
      const html =
        `<div class="pt-metrics">${metric("年度长协占上年比例", `${(decomp.annualShareOfPrev * 100).toFixed(1)}%`, decomp.passesAnnual50 ? "is-positive" : "is-negative")}${metric("净合同占考核基数比例", `${(decomp.netContractRatio * 100).toFixed(1)}%`, decomp.passesBand80to120 ? "is-positive" : "is-negative")}${metric("超界/保函风险提示", !decomp.passesBand80to120 ? `日罚 ${fmt(decomp.bandPenaltyYuanDaily, 0)} 元` : !decomp.passesAnnual50 ? `补保函 ${fmt(decomp.extraGuaranteeYuanYearly / 10000, 1)} 万元/年` : "双项合规 · 0 罚金", decomp.passesAnnual50 && decomp.passesBand80to120 ? "is-positive" : "is-negative")}</div>` +
        equation(
          "H_t = (Q_{\\text{annual}} + Q_{\\text{monthly}}) \\cdot w_t, \\quad \\sum_{t=1}^{24} w_t = 1, \\quad \\text{现货敞口}_t = Q_{A,t} - H_t",
          `当日总中长期持仓 ${fmt(decomp.totalContractMwh, 1)} MWh（年度 ${fmt(v.annualDailyMwh, 1)} + 月度/月内 ${fmt(v.monthlyDailyMwh, 1)}），扣机制电量后市场化基数 ${fmt(decomp.marketBaseMwh, 1)} MWh。`,
        ) +
        table(
          ["代表时段", "分时属性", "分解后中长期持仓 H_t (MWh)", "水泥厂实际用电 Q_{A,t} (MWh)", "进入现货的净敞口 Q_{A,t}−H_t (MWh)"],
          sampleHours.map((h) => [
            h.label,
            `${h.period}段`,
            fmt(h.hContract, 2),
            fmt(h.qActual, 2),
            `${h.spotExposure >= 0 ? "+" : ""}${fmt(h.spotExposure, 2)}（${h.spotExposure >= 0 ? "现货补买" : "富余退回"}）`,
          ]),
          "24 时段曲线分解抽样核对表（第 04 章三段式公式中的 H 就是这里的 H_t！）",
        ) +
        note(
          `这两道红线一定要分清：① 50% 是“年度合同签约底线”（按上年用电 ${fmt(v.prevYearDailyMwh, 0)} MWh/日算，差额 ${fmt(decomp.annualDeficitMwh, 1)} MWh/日需在 1 个月内按 0.05 元/kWh = 50 元/MWh 增补履约保障，它是信用担保而非直接罚款）；② 80%～120% 是“全年净中长期合同电量考核带”（扣减机制电量比例后基数为 ${fmt(decomp.marketBaseMwh, 1)} MWh/日，越界部分按 0.3844×30% = 0.11532 元/kWh = 115.32 元/MWh 直接计收偏差回收费）。另外，选择“午间光伏凹陷曲线”能在 12:00 少锁高价长协、留出敞口去买便宜现货午谷电！`,
          !decomp.passesAnnual50 || !decomp.passesBand80to120,
        );
      return { html, snapshot: { evidence: "教学模拟+规则映射", decomp } };
    },
  },

  settlement: {
    id: "settlement",
    title: "四小时账单：为什么预测更准反而更费钱",
    category: "market",
    chapter: "settlement-bill",
    question: "模型 A 的平均预测误差只有 0.25 MWh，策略 B 的误差是 0.50 MWh，为什么结算下来模型 A 反而比策略 B 多花 330 元？",
    scope: "教学模拟 · 前三种模式用人民币合成账单；NYISO 模式采用 2026-12-15 官方观测总 LBMP（美元）搭配合成电量，仅用来理解价差正负方向。",
    source: "第 04 章三段式结算、第 06 章（MAE 与电费悖论）· 第 12 章 Python 算例",
    article: "03-settlement-equiv",
    fields: [
      { id: "mode", label: "选择账单方案", help: "注意：选模型 A 或策略 B 时用的是它们固定的四时段申报序列，下方“12:00 申报量”只对“自定义原计划”生效", value: 0, min: 0, max: 3, step: 1, integer: true, choices: [[0, "自定义原计划（默认 13,710 元）"], [1, "模型 A 固定申报 [8, 9, 10, 10]（13,660 元）"], [2, "策略 B 固定申报 [8, 8, 11, 9]（13,330 元）"], [3, "NYISO 观测电价（美元，无中长期合同）"]] },
      { id: "rt18", label: "18:00 实时电价", unit: "元/MWh", help: "只作用于人民币教学模式；把它从 700 改成 300，看看低报从吃亏变成省钱", value: 700, min: 0, max: 1500, step: 50 },
      { id: "qDa12", label: "12:00 日前申报量", unit: "MWh", help: "仅在“自定义原计划”模式下生效；改成 9 对应练习 4(a)（12:00 当小时费用变为 2,520 元）", value: 8, min: 0, max: 20, step: 1, integer: true },
      { id: "retailPrice", label: "简化零售卖电价", unit: "元/MWh", help: "教学简化假设：假设所有电量按同一固定价卖给用户，用来算电能量进销差", value: 450, min: 0, max: 1000, step: 10 },
    ],
    presets: [
      { label: "原计划默认（13,710 元）", values: { mode: 0, rt18: 700, qDa12: 8, retailPrice: 450 } },
      { label: "模型 A（MAE 0.25，13,660 元）", values: { mode: 1, rt18: 700, qDa12: 9, retailPrice: 450 } },
      { label: "NYISO 真实电价（美元）", values: { mode: 3, rt18: 700, qDa12: 8, retailPrice: 450 } },
    ],
    calculate(v) {
      let rows: SettlementRow[];
      let currency = "元";
      if (v.mode === 3) {
        rows = nyisoObservedRows.map((r) => ({ ...r }));
        currency = "美元";
      } else {
        const plan = v.mode === 1 ? [8, 9, 10, 10] : v.mode === 2 ? [8, 8, 11, 9] : [9, v.qDa12, 10, 8];
        rows = defaultFourHourRows.map((r, i) => ({
          ...r,
          qDa: plan[i],
          pRt: r.label === "18:00" ? v.rt18 : r.pRt,
        }));
      }
      const summary = summarizeSettlement(rows, v.retailPrice);
      const modeNote =
        v.mode === 3
          ? `这两行取自 NYISO 同一节点（CAPITL 区域 PTID 61757）在 2026-12-15 的真实日前与实时电价。09:00 EST 实时价（38.56）比日前（36.95）贵 1.61 美元，少报 1 MWh 就要在实时市场高价补买，多花 1.61 美元（408.06 对 406.45）；18:00 EST 实时价（42.54）比日前（47.18）便宜 4.64 美元，同样少报 1 MWh 反而少花 4.64 美元（514.34 对 518.98）。`
          : `当前方案四时段 MAE 为 ${fmt(summary.mae, 2)} MWh，总费用 ${fmt(summary.totalCost, 2)} 元；事后完美锚点（完全按实际用电报日前）为 ${fmt(summary.totalOracle, 0)} 元（相差 ${fmt(summary.totalCost - summary.totalOracle, 0)} 元）。对比模型 A（MAE=0.25，13,660 元）与策略 B（MAE=0.50，13,330 元）：模型 A 唯一的 1 MWh 低报偏偏撞上 18:00 实时比日前暴涨 300 元的尖峰，多花 300 元；策略 B 守住了 18:00，在 12:00 少报省 70 元、21:00 少报亏 40 元，结果比模型 A 省下整整 330 元！若按 ${fmt(v.retailPrice, 0)} 元/MWh 简化卖电，当前电能量进销差为 ${fmt(summary.simpleRetailMargin, 0)} 元。`;
      const html =
        `<div class="pt-metrics">${metric(`四时段总电费（${currency}）`, `${fmt(summary.totalCost, 2)}`)}${metric(`加权度电成本（${currency}/MWh）`, `${fmt(summary.unitCost, 2)}`)}${metric("预测平均绝对误差 MAE", `${fmt(summary.mae, 2)} MWh`, summary.totalDeviation <= 0 ? "is-positive" : "is-negative")}</div>` +
        equation(
          "C_t = H_t K_t + (Q_{\\text{DA},t} - H_t) P_{\\text{DA},t} + (Q_{A,t} - Q_{\\text{DA},t}) P_{\\text{RT},t}",
          v.mode === 3
            ? `本模式未设中长期合同（H = 0），总费用 ${fmt(summary.totalCost, 2)} 美元；相对全按日前购买的差额合计 ${fmt(summary.totalDeviation, 2)} 美元。`
            : `合同款合计 ${fmt(summary.totalContract, 0)} + 日前差量款合计 ${fmt(summary.totalDa, 0)} + 实时差量款合计 ${fmt(summary.totalRt, 0)} = ${fmt(summary.totalCost, 0)} 元（事后完美锚点 ${fmt(summary.totalOracle, 0)} 元）。`,
        ) +
        table(
          ["时段", "合同 H", "合同价 K", "日前申报 Q_DA", "日前价 P_DA", "实际用电 Q_A", "实时价 P_RT", "合同款", "日前差量款", "实时差量款", "本时合计"],
          summary.rows.map((r) => [
            r.label, r.h, r.k, r.qDa, r.pDa, r.qA, r.pRt,
            fmt(r.cContract, 2), fmt(r.cDa, 2), fmt(r.cRt, 2), fmt(r.total, 2),
          ]),
          v.mode === 3 ? "NYISO 官方观测总 LBMP（2026-12-15，美东时间 EST，合成电量，单位：美元）" : "四小时批发侧教学结算明细（单位：元）",
        ) +
        note(modeNote);
      return { html, snapshot: { evidence: v.mode === 3 ? "公开观测价格+合成电量" : "教学模拟", currency, summary } };
    },
  },

  asof: {
    id: "asof",
    title: "申报截止前，哪些数据真的能用",
    category: "data",
    chapter: "asof-cutoff",
    question: "在 D−1（2027-01-09）早上申报 D 日（2027-01-10）电量时，气象预报 v2 于 09:25 对外发布、但 09:35 才写入你的数据库：09:30 冻结申报能用它吗？",
    scope: "教学模拟 · 演示“按系统入库时间 available_at ≤ decision_at 过滤”的铁律，以及篡改晚到数据验证输出纹丝不动的变形测试。",
    source: "第 05 章（四时钟数据合同与 available_at 过滤）· 配套练习 5、练习 12(c)",
    article: "04-asof-join",
    fields: [
      { id: "cutoffMin", label: "申报决策截止时刻 decision_at", unit: "从 00:00 起的分钟数", help: "570 代表 09:30，580 代表 09:40", value: 570, min: 420, max: 615, step: 5, integer: true },
      { id: "v2AvailMin", label: "预报 v2 系统入库时刻 available_at", unit: "从 00:00 起的分钟数", help: "575 代表 09:35 入库；改成 569 表示提前到 09:29 入库", value: 575, min: 555, max: 600, step: 1, integer: true },
      { id: "v2Value", label: "预报 v2 的气温数值", unit: "℃", help: "试着改成 99：只要截止时刻早于入库时刻，选中的气温就必须纹丝不动", value: 36, min: -10, max: 120, step: 1 },
    ],
    presets: [
      { label: "09:30 正常截止（只能选 v1）", values: { cutoffMin: 570, v2AvailMin: 575, v2Value: 36 } },
      { label: "变形篡改测试：晚到 v2 改成 99℃", values: { cutoffMin: 570, v2AvailMin: 575, v2Value: 99 } },
      { label: "推迟到 09:40 截止（合法放行 v2）", values: { cutoffMin: 580, v2AvailMin: 575, v2Value: 36 } },
    ],
    calculate(v) {
      const records = [
        { id: "v1", label: "预报 v1", validLabel: "2027-01-10 18:00", publishedMin: 420, availableMin: 430, version: 1, value: 32 },
        { id: "v2", label: "预报 v2", validLabel: "2027-01-10 18:00", publishedMin: 565, availableMin: v.v2AvailMin, version: 2, value: v.v2Value },
      ];
      const asof = latestAsOf(records, v.cutoffMin);
      const baseline = latestAsOf(
        [records[0], { ...records[1], value: 36 }],
        v.cutoffMin,
      );
      const invariantPass = v.cutoffMin < v.v2AvailMin
        ? asof.selected?.id === baseline.selected?.id && asof.selected?.value === baseline.selected?.value
        : true;
      const fmtClock = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(Math.round(m % 60)).padStart(2, "0")}`;
      const html =
        `<div class="pt-metrics">${metric("D−1 冻结截止时刻", fmtClock(v.cutoffMin))}${metric("模型合法拿到的版本", asof.selected ? `${asof.selected.label}（${asof.selected.value}℃）` : "无可用数据", asof.selected ? "is-positive" : "is-negative")}${metric("篡改晚到数据不变性", v.cutoffMin < v.v2AvailMin ? (invariantPass ? "通过（未泄漏）" : "失败（发生泄漏）") : "截止已过入库点", invariantPass ? "is-positive" : "is-negative")}</div>` +
        equation(
          "x^*(t_{\\text{dec}}) = \\arg\\max_{r:\\, t_{\\text{avail}}(r) \\le t_{\\text{dec}}} \\big(t_{\\text{avail}}(r),\\, \\text{ver}(r)\\big)",
          `v2 在 D−1（2027-01-09）09:25 外部发布，但直到 ${fmtClock(v.v2AvailMin)} 才入库；当前截止时刻为 ${fmtClock(v.cutoffMin)}，因此${v.v2AvailMin <= v.cutoffMin ? "v2 已在库中，合法采用" : "v2 尚未入库，必须严格隔离"}。`,
        ) +
        table(
          ["版本", "预测目标时刻 valid_at", "外部发布 published_at", "系统入库 available_at", "气温 (℃)", "截止时刻判定"],
          records.map((r) => [r.label, r.validLabel, fmtClock(r.publishedMin), fmtClock(r.availableMin), r.value, r.availableMin <= v.cutoffMin ? (asof.selected?.id === r.id ? "选中（截止前最新入库）" : "可见（已被更新版本替代）") : "拦截（截止时尚未入库）"]),
        ) +
        note("跟水泥回转窑软测量里的游离氧化钙（f-CaO）离线滴定一模一样：09:00 从窑尾取样（valid_at），10:00 化验室才出结果录入 DCS（available_at），09:30 的控制器绝不可能未卜先知用上那条化验值！");
      return { html, snapshot: { evidence: "教学模拟", asof, invariantPass } };
    },
  },

  pinball: {
    id: "pinball",
    title: "分位数打分与联合极端风险",
    category: "data",
    chapter: "quantiles-risk",
    question: "为什么 G 和 J 两个模型在每个小时单独看时的概率分布完全一样，但“两小时里至少有一小时飙到 500”的概率，一个是 50%、另一个却是 100%？",
    scope: "教学模拟 · 上方滑块调 Pinball 打分参数；下方完整展示 G/J 联合轨迹对比与 18:00 负荷—价差协方差双恒等式对账。",
    source: "第 07 章（Pinball 损失 L_τ、CRPS、联合轨迹与 155.375 元协方差双恒等式）· 配套练习 7",
    article: "06-joint-scenarios",
    fields: [
      { id: "tau", label: "目标分位点 τ", help: "0.9 表示希望真实值有 90% 概率不超过预测（宁可报高怕报低）；0.1 是低分位", value: 0.9, min: 0.05, max: 0.95, step: 0.05 },
      { id: "q", label: "模型给出的分位预测值 q_τ", unit: "MWh", help: "模型预测的 τ 分位数电量", value: 10, min: 0, max: 20, step: 0.5 },
      { id: "y", label: "事后揭晓的实际值 y", unit: "MWh", help: "真实发生的电量（1 MWh = 1,000 度电）", value: 12, min: 0, max: 20, step: 0.5 },
    ],
    presets: [
      { label: "τ=0.9 报低了（损失 1.8）", values: { tau: 0.9, q: 10, y: 12 } },
      { label: "练习 7：τ=0.1 报高了（损失 1.8）", values: { tau: 0.1, q: 10, y: 8 } },
      { label: "τ=0.5 中位数（两边对称罚）", values: { tau: 0.5, q: 10, y: 12 } },
    ],
    calculate(v) {
      const loss = pinballLoss(v.y, v.q, v.tau);
      const g = jointTrajectoryStats("G");
      const j = jointTrajectoryStats("J");
      const cov = covarianceGapCase();
      const sideText = v.y >= v.q
        ? `实际值比预测高 ${fmt(v.y - v.q, 1)} MWh（报低了），乘系数 τ = ${fmt(v.tau, 2)}`
        : `实际值比预测低 ${fmt(v.q - v.y, 1)} MWh（报高了），乘系数 (1 − τ) = ${fmt(1 - v.tau, 2)}`;
      const html =
        `<div class="pt-metrics">${metric("本次 Pinball 损失 L_τ", fmt(loss, 3))}${metric("18:00 事后完美后悔值 E[g·d]", `${fmt(cov.jointExpected, 1)} 元`)}${metric("假设独立漏算的协方差", `+${fmt(cov.covContribution, 3)} 元`, "is-negative")}</div>` +
        equation(
          "L_{\\tau}(y, q_{\\tau}) = \\max\\big(\\tau(y - q_{\\tau}),\\, (\\tau - 1)(y - q_{\\tau})\\big)",
          `误差 y − q_τ = ${fmt(v.y, 1)} − ${fmt(v.q, 1)} = ${fmt(v.y - v.q, 1)} MWh，${sideText}，得 L_τ = ${fmt(loss, 3)}。`,
        ) +
        table(
          ["联合事件（每小时取值 100 或 500 元/MWh）", "模型 G（同向：(100,100) 与 (500,500) 各 50%）", "模型 J（错位：(100,500) 与 (500,100) 各 50%）"],
          [
            ["至少有一小时达到 500", `${g.probAtLeastOne500 * 100}%`, `${j.probAtLeastOne500 * 100}%`],
            ["两小时连续都是 500（1h 储能挡不住）", `${g.probBoth500 * 100}%`, `${j.probBoth500 * 100}%`],
            ["恰好只有一小时是 500", `${g.probExactlyOne500 * 100}%`, `${j.probExactlyOne500 * 100}%`],
          ],
          "单小时边际分位数完全相同，但跨时段耦合结构直接决定 1 小时储能的抗风险效果",
        ) +
        note(`18:00 协方差双恒等式严密对账（固定日前申报 Q_DA = 10 MWh）：① 按固定日前基准拆：固定项 3,600 元 + 实时差量期望 (−10 元) = 3,590 元；② 按事后完美锚点拆：完美锚点期望 ${fmt(cov.oracleExpectedBase, 0)} 元 + 事后后悔值 E[(y−10)(P_RT−400)] = 3,420 + ${fmt(cov.jointExpected, 0)} = 3,590 元！若错误假设负荷偏差与实时价差相互独立，后悔值会被算成 (−0.45)×(−32.5) = ${fmt(cov.independentExpected, 3)} 元，刚好漏掉了协方差项 Cov = +${fmt(cov.covContribution, 3)} 元。`);
      return { html, snapshot: { evidence: "教学模拟", loss, g, j, cov } };
    },
  },

  cvar: {
    id: "cvar",
    title: "批发侧风险购电优化：CVaR 权衡、双切换点与收益回收护栏",
    category: "strategy",
    chapter: "cvar-procurement",
    question: "风险权重 λ 调到多大时，最优日前申报会从 9 MWh 切到 10 或 11 MWh？开启安徽“日前超额偏差收益回收”后，极端虚报套利（如报 7 或 13 MWh）会发生什么？",
    scope: "教学模拟 · 固定 H=8 MWh、K=350、P_DA=400 元/MWh；三情景 (9 MWh, 200 元)、(10 MWh, 450 元)、(11 MWh, 1000 元)。支持任意调节单个概率滑块自动归一化。",
    source: "第 08 章（CVaR 线性化、α=0.80 双切换点与日前偏差超额收益回收护栏）· 配套练习 8",
    article: "07-cvar-sp",
    fields: [
      { id: "lambda", label: "风险厌恶权重 λ", help: "λ=0 只看平均电费；α=0.95 时越过 0.0542 直接从 9 切 11；α=0.80 时在 λ=0.105 处 10 MWh 单独夺冠", value: 0.1, min: 0, max: 0.16, step: 0.005 },
      { id: "alpha", label: "尾部置信水平 α", help: "0.95 聚焦最坏 5% 尾部；改成 0.80 观察三点变为严格凸折线、出现双切换点", value: 0.95, min: 0.5, max: 0.98, step: 0.05 },
      { id: "wCalm", label: "温和情景概率 (9 MWh, 200 元)", help: "直接拖动不会报错，系统若检测到总和≠1 会自动按比例归一化并提示", value: 0.55, min: 0, max: 1, step: 0.05 },
      { id: "wNorm", label: "平常情景概率 (10 MWh, 450 元)", help: "平常工况发生权重", value: 0.35, min: 0, max: 1, step: 0.05 },
      { id: "wPeak", label: "高温尖峰概率 (11 MWh, 1000 元)", help: "改成 0.20 并点“一键归一化概率”可验证高温风险翻倍时的切换点前移", value: 0.1, min: 0, max: 1, step: 0.05 },
      { id: "enableClawback", label: "启用日前超额偏差收益回收（±15% 容忍带）", help: "开启后同时加入极端虚报 Q=7 与 Q=13 对比：超出 ±15% 容忍带的套利盈余予以回收，亏损不补", value: 0, min: 0, max: 1, step: 1, integer: true, toggle: true },
    ],
    presets: [
      { label: "α=0.95 · λ=0.10（选 11 MWh）", values: { lambda: 0.1, alpha: 0.95, wCalm: 0.55, wNorm: 0.35, wPeak: 0.1, enableClawback: 0 } },
      { label: "练习 8(a)：α=0.95 · λ=0.05（选 9 MWh）", values: { lambda: 0.05, alpha: 0.95, wCalm: 0.55, wNorm: 0.35, wPeak: 0.1, enableClawback: 0 } },
      { label: "α=0.80 · λ=0.105 双切换点（10 MWh 夺冠！）", values: { lambda: 0.105, alpha: 0.8, wCalm: 0.55, wNorm: 0.35, wPeak: 0.1, enableClawback: 0 } },
    ],
    calculate(v) {
      const candidateQs = v.enableClawback ? [7, 9, 10, 11, 13] : [9, 10, 11];
      const risk = evaluateProcurementRisk(
        [v.wCalm, v.wNorm, v.wPeak],
        v.alpha,
        v.lambda,
        undefined,
        8,
        350,
        400,
        { candidateQs, enableClawback: Boolean(v.enableClawback), clawbackBandPct: 0.15 },
      );
      const probWarning = risk.wasNormalized
        ? note(
            `提示：你输入的三个情景原始概率之和为 ${fmt(risk.rawWeightSum, 3)}（不等于 1）。为避免界面中断，当前已自动按比例归一化为 (${risk.normalizedWeights.map((w) => fmt(w, 3)).join(" / ")}) 计算。`,
            true,
            ` <button type="button" class="inline-fix-btn" data-normalize-weights>一键写回归一化概率</button>`,
          )
        : "";
      const switchSummary =
        risk.switchPoints.length === 0
          ? "无切换点"
          : risk.switchPoints.map((s) => `${s.fromQ}→${s.toQ}: ${fmt(s.lambda, 4)}`).join("；");
      const html =
        `<div class="pt-metrics">${metric("只看期望 E[C] 最优申报", `${risk.bestMeanQ} MWh`)}${metric("含风险惩罚最优申报", `${risk.bestObjQ} MWh`, "is-positive")}${metric("有效前沿切换临界 λ*", switchSummary)}</div>` +
        probWarning +
        equation(
          "\\min_{Q_{\\text{DA}}} \\; \\mathbb{E}[C] + \\lambda \\cdot \\text{CVaR}_{\\alpha}(C), \\qquad \\text{CVaR}_{\\alpha}(C) = \\min_{\\eta} \\left\\{ \\eta + \\frac{1}{1-\\alpha} \\sum_s p_s z_s \\right\\}",
          `当前 α = ${fmt(v.alpha, 2)}、λ = ${fmt(v.lambda, 3)}${v.enableClawback ? "（已启用 ±15% 偏差超额收益回收护栏）" : ""}：综合目标最低为 ${risk.bestObjQ} MWh。`,
        ) +
        table(
          [
            "候选申报 Q_DA",
            "温和情景电费 (元)",
            "平常情景电费 (元)",
            "高温尖峰电费 (元)",
            "期望电费 E[C] (元)",
            `尾部均值 CVaR_${Math.round(v.alpha * 100)}% (元)`,
            "综合目标 E[C]+λ·CVaR",
          ],
          risk.options.map((o) => [
            `${o.q} MWh${o.q === 7 || o.q === 13 ? "（极端偏离）" : ""}`,
            `${fmt(o.costs[0], 0)}${o.clawbacks[0] > 0 ? `（含回收 +${fmt(o.clawbacks[0], 0)}）` : ""}`,
            `${fmt(o.costs[1], 0)}${o.clawbacks[1] > 0 ? `（含回收 +${fmt(o.clawbacks[1], 0)}）` : ""}`,
            `${fmt(o.costs[2], 0)}${o.clawbacks[2] > 0 ? `（含回收 +${fmt(o.clawbacks[2], 0)}）` : ""}`,
            fmt(o.mean, 2),
            fmt(o.cvar, 2),
            fmt(o.objective, 2),
          ]),
          v.enableClawback
            ? "开启日前超额偏差收益回收（±15% 容忍带）后的候选申报对比：虚报套利盈余被回收，尾部巨亏自担"
            : "三个候选申报量在三情景下的成本、期望与 CVaR 对比（越小越优）",
        ) +
        note(
          v.enableClawback
            ? "看 Q=7 MWh（故意大幅少报赌实时低价）和 Q=13 MWh（故意大幅多报赌实时高价）：在没有回收护栏时，Q=7 在温和情景能靠少报套利把成本压到 2,800 元；开启 ±15% 超额偏差收益回收后，温和情景超出容忍带的 130 元套利被回收（成本升至 2,930 元），而高温情景的 6,400 元巨亏一分钱不补！这就是安徽“报量不报价 + 超额偏差收益回收”迫使申报收敛回真实负荷预测附近的制度机理。"
            : "重点对比 α=0.95 与 α=0.80：当 α=0.95 时，三个方案的 (CVaR, E[C]) 恰巧共线，三条直线交于同一点 (λ*=0.0542, 3839.17 元)，10 MWh 不会单独夺冠；但切到 α=0.80 时，CVaR 变为 (4425, 4100, 3800)，形成严格凸折线，出现 λ₁*=0.1000（9→10）与 λ₂*≈0.1083（10→11）双切换点——在 λ=0.105 时 10 MWh 严格最优！",
        );
      return { html, snapshot: { evidence: "教学模拟", risk } };
    },
  },

  mill: {
    id: "mill",
    title: "水泥粉磨排产：电价低就一定该开机吗",
    category: "strategy",
    chapter: "industrial-flex",
    question: "第 3 小时电价最便宜（160 元/MWh），但第 2 小时末就要交货 40 吨——只挑便宜时段开机，为什么会违约？",
    scope: "教学模拟 · 磨机功率 2 MW，开机 1 小时耗电 2 MWh、产 40 t 水泥粉；开机 2 小时总耗电固定 4 MWh。初始库存 0 t、库容上限 80 t，第 2、4 小时末各发货 40 t，期末库存须回 0 t。",
    source: "第 09 章粉磨排产 MILP 模型 · 配套练习 9(a)、第 12 章 Python 算例",
    article: "07-mill-storage-vpp",
    fields: [
      { id: "x1", label: "第 1 小时开机（电价 360 元/MWh）", help: "开 1 小时耗电 2 MWh、产 40 t；默认开启（给第 2 小时交货提前备货）", value: 1, min: 0, max: 1, step: 1, integer: true, toggle: true },
      { id: "x2", label: "第 2 小时开机（电价 480 元/MWh）", help: "本小时末必须交货 40 t！库存不够就违约，哪怕第 3 小时电价再便宜也救不了", value: 0, min: 0, max: 1, step: 1, integer: true, toggle: true },
      { id: "x3", label: "第 3 小时开机（电价 160 元/MWh）", help: "全天电价最低，默认开启；用它为第 4 小时的交货生产", value: 1, min: 0, max: 1, step: 1, integer: true, toggle: true },
      { id: "x4", label: "第 4 小时开机（电价 230 元/MWh）", help: "本小时末要交货 40 t，且干完后期末总库存必须恰好为 0 t", value: 0, min: 0, max: 1, step: 1, integer: true, toggle: true },
      { id: "startCost", label: "每次启动费用", unit: "元/次", help: "从停机变开机算启动 1 次；改成 250 对应练习 9(a)，最优解会变为 (0,1,1,0)", value: 80, min: 0, max: 400, step: 10 },
      { id: "minUp", label: "最小连续开机时长", unit: "小时", help: "一旦启动至少要连续开几小时（1 或 2）；设为 2 时最优方案变成 (0,1,1,0)", value: 1, min: 1, max: 2, step: 1, integer: true },
    ],
    presets: [
      { label: "默认最优 (1,0,1,0)：1,200 元", values: { x1: 1, x2: 0, x3: 1, x4: 0, startCost: 80, minUp: 1 } },
      { label: "最小开机 2 小时：(0,1,1,0) · 1,360 元", values: { x1: 0, x2: 1, x3: 1, x4: 0, startCost: 80, minUp: 2 } },
      { label: "典型错误 (0,0,1,1)：只买便宜电但缺货", values: { x1: 0, x2: 0, x3: 1, x4: 1, startCost: 80, minUp: 1 } },
    ],
    calculate(v) {
      const mill = evaluateMillSchedule([v.x1, v.x2, v.x3, v.x4], v.startCost, v.minUp);
      let opt: MillResult | null = null;
      try {
        opt = bestMillSchedule(v.startCost, v.minUp);
      } catch {
        opt = null;
      }
      const optText = opt ? `${fmt(opt.totalCost, 0)} 元（${opt.schedule.join(", ")}）` : "当前参数无可行解";
      const html =
        `<div class="pt-metrics">${metric("当前方案可行性", mill.feasible ? "可行" : "不可行违约", mill.feasible ? "is-positive" : "is-negative")}${metric("当前方案总成本", `${fmt(mill.totalCost, 0)} 元`)}${metric("当前参数全局最优解", optText)}</div>` +
        equation(
          "I_t = I_{t-1} + 40 x_t - d_t, \\quad 0 \\le I_t \\le 80, \\quad I_4 = 0, \\quad u_t \\ge x_t - x_{t-1}",
          `电费 = 2 MW × 1h × 各开机时段电价之和 = ${fmt(mill.energyCost, 0)} 元（总耗电 ${mill.schedule.filter(Boolean).length * 2} MWh）；启动费 = ${mill.startCount} 次 × ${fmt(v.startCost, 0)} 元 = ${fmt(mill.startCostTotal, 0)} 元；合计 ${fmt(mill.totalCost, 0)} 元。`,
        ) +
        table(
          ["小时", "排产状态", "电价 (元/MWh)", "本小时发货 (t)", "期末库存 I_t (t)", "硬约束检查"],
          mill.hourly.map((h) => [
            `第 ${h.hour} 小时`,
            h.on ? "开机（2 MW，耗电 2 MWh，产 40 t）" : "停机",
            h.price,
            h.demand,
            h.inventory,
            h.invViolation || h.minUpViolation ? "违约！" : "正常",
          ]),
        ) +
        (mill.feasible
          ? note("这组排产通过了全部库存、交货、期末清零和最小连续开机检查。牢记两个关键事实：① 任何合法方案开机都是 2 小时、总耗电都是 4 MWh（不是 8 MWh！），移峰搬运的是买电时段，不是减少总耗电量；② 车间一旦改了排产，必须同步更新报给售电公司或批发市场的日前负荷申报曲线！")
          : note(`方案不可行，触发硬约束：${mill.reasons.join("；")}。违反物理约束的排产方案在优化器中必须直接剔除。`, true));
      return { html, snapshot: { evidence: "教学模拟", mill, optimal: opt } };
    },
  },

  storage: {
    id: "storage",
    title: "储能套利与虚拟电厂履约核查",
    category: "strategy",
    chapter: "industrial-flex",
    question: "低价 180 元/MWh 充电、高价 450 元/MWh 放电，账面价差 270 元，为什么每充 1 MWh 电最后只赚 144 元？放电价降到 260 元时为什么反而倒亏 9.90 元？",
    scope: "教学模拟 · 储能部分按“从电网充 1 MWh（1,000 度电）”为基准算账；VPP 部分设定基线负荷 10 MW、响应第 1 小时实际 10 MW、第 2 小时实际 8 MW。",
    source: "第 09 章储能与虚拟电厂小节（往返效率、衰减成本、357 号文与连续履约）· 配套练习 9(b)(c)",
    article: "07-mill-storage-vpp",
    fields: [
      { id: "etaChg", label: "充电效率 η_chg", help: "从电网买 1 MWh 电，实际存进电芯的比例（0～1）", value: 0.9, min: 0.5, max: 1, step: 0.02 },
      { id: "etaDis", label: "放电效率 η_dis", help: "从电芯取出 1 MWh 电，实际送到母线的比例（0～1）", value: 0.9, min: 0.5, max: 1, step: 0.02 },
      { id: "pChg", label: "低谷充电电价 P_chg", unit: "元/MWh", help: "默认 180 元/MWh（折合 0.18 元/度）", value: 180, min: 0, max: 800, step: 10 },
      { id: "pDis", label: "高峰放电替代电价 P_dis", unit: "元/MWh", help: "默认 450；改成 260 对应练习 9(b)，账面价差 80 元/MWh（8 分/度）却净亏 9.90 元", value: 450, min: 0, max: 1000, step: 10 },
      { id: "degradation", label: "放电侧电池衰减成本 c_deg", unit: "元/MWh", help: "每放出 1 MWh 电折算的循环寿命损耗（50 元/MWh = 0.05 元/度 = 5 分钱/度）", value: 50, min: 0, max: 200, step: 5 },
      { id: "vppReq", label: "VPP 每小时最低连续响应功率", unit: "MW", help: "考核要求连续每一小时压减负荷均不低于该值", value: 1, min: 0, max: 3, step: 0.5 },
    ],
    presets: [
      { label: "默认套利：放电 450（净赚 144 元）", values: { etaChg: 0.9, etaDis: 0.9, pChg: 180, pDis: 450, degradation: 50, vppReq: 1 } },
      { label: "练习 9(b)：放电 260（净亏 9.90 元）", values: { etaChg: 0.9, etaDis: 0.9, pChg: 180, pDis: 260, degradation: 50, vppReq: 1 } },
      { label: "低效率测试：80%×80%、放电 400（赚 44 元）", values: { etaChg: 0.8, etaDis: 0.8, pChg: 180, pDis: 400, degradation: 50, vppReq: 1 } },
    ],
    calculate(v) {
      const storage = storageArbitrage(v.etaChg, v.etaDis, v.pChg, v.pDis, v.degradation);
      const vpp = vppComplianceCheck(10, 10, 8, v.vppReq);
      const vppHtml = table(
        ["VPP 核查指标", "数值", "履约含义"],
        [
          ["核定基线功率", "10 MW", "按历史规则核定的未响应参考负荷（严禁响应前故意拉高负荷注水）"],
          ["第 1 小时实际用电 / 响应功率", `10 MW / ${fmt(vpp.respH1, 1)} MW`, "10 − 10 = 0 MW（第 1 小时完全未压负荷）"],
          ["第 2 小时实际用电 / 响应功率", `8 MW / ${fmt(vpp.respH2, 1)} MW`, "10 − 8 = 2 MW（第 2 小时压减 2 MW）"],
          ["两小时算术平均响应", `${fmt(vpp.avgMw, 2)} MW`, `${vpp.passesAvgOnly ? "≥" : "<"} 要求 ${fmt(v.vppReq, 1)} MW（仅看均值${vpp.passesAvgOnly ? "看似达标" : "不达标"}）`],
          ["逐时段连续履约判定", vpp.passesContinuous ? "通过" : "违约（不通过）", `要求每小时均 ≥ ${fmt(v.vppReq, 1)} MW，第 1 小时不达标即判违约`],
        ],
        "虚拟电厂（VPP）连续响应核查表",
      );
      const html =
        `<div class="pt-metrics">${metric("往返效率 η_rt", `${(storage.roundTrip * 100).toFixed(1)}%`)}${metric("盈亏平衡最低放电价", `${fmt(storage.breakEvenDisPrice, 2)} 元/MWh`)}${metric("每充 1 MWh 净收益", `${fmt(storage.netProfit, 2)} 元`, storage.profitable ? "is-positive" : "is-negative")}</div>` +
        equation(
          "\\pi_{\\text{net}} = \\eta_{\\text{chg}}\\eta_{\\text{dis}}(P_{\\text{dis}} - c_{\\text{deg}}) - P_{\\text{chg}}, \\qquad P_{\\text{dis}}^{\\text{break-even}} = \\frac{P_{\\text{chg}}}{\\eta_{\\text{chg}}\\eta_{\\text{dis}}} + c_{\\text{deg}}",
          `${fmt(storage.roundTrip, 4)} × (${fmt(v.pDis, 0)} − ${fmt(v.degradation, 0)}) − ${fmt(v.pChg, 0)} = ${fmt(storage.netProfit, 2)} 元；保本放电价 = ${fmt(v.pChg, 0)} ÷ ${fmt(storage.roundTrip, 2)} + ${fmt(v.degradation, 0)} = ${fmt(storage.breakEvenDisPrice, 2)} 元/MWh。`,
        ) +
        note(`注意量纲换算：180 元/MWh 买进、260 元/MWh 放出，账面价差是 80 元/MWh，折合每度电只差 8 分钱（0.08 元/kWh，不是 8 毛钱！）。因为充 1 MWh 只能放出 ${fmt(storage.roundTrip, 2)} MWh，还要扣每 MWh ${fmt(v.degradation, 0)} 元（每度 5 分钱）电池折旧，放电价低于 ${fmt(storage.breakEvenDisPrice, 2)} 元/MWh 就会越充越亏。`) +
        vppHtml +
        note(`VPP 核查结论：${vpp.passesContinuous ? "连续两小时均满足响应要求" : `未通过连续履约核查——虽然两小时平均响应 ${fmt(vpp.avgMw, 2)} MW 够数，但第 1 小时响应 ${fmt(vpp.respH1, 1)} MW < ${fmt(v.vppReq, 1)} MW`}。`, !vpp.passesContinuous);
      return { html, snapshot: { evidence: "教学模拟", storage, vpp } };
    },
  },

  drift: {
    id: "drift",
    title: "覆盖率告警与故障原因分诊",
    category: "ops",
    chapter: "drift-ops",
    question: "最近 20 条新数据的预测区间只罩住了 12 条（覆盖率 60%，目标 80%），应该马上重新训练模型，还是先查别的原因？",
    scope: "教学模拟 · 上方看滚动窗口覆盖率偏离；下方按现场伴随症状给出分诊建议与三层更新边界。",
    source: "第 10 章（覆盖率小样本波动、PSI 稳定性指标、五类漂移分诊与三层持续更新）· 配套练习 10",
    article: "08-drift-triage",
    fields: [
      { id: "windowN", label: "监控窗口样本条数 N", help: "最近积累了多少条标签已完整到达（label_available_at ≤ 当前）的样本", value: 20, min: 5, max: 200, step: 5, integer: true },
      { id: "coveredK", label: "实际落入预测区间的条数 k", help: "不能超过 N；默认 12 条（占 20 条的 60%）", value: 12, min: 0, max: 200, step: 1, integer: true },
      { id: "nominalRate", label: "模型承诺的名义覆盖率", help: "如 [q_0.10, q_0.90] 区间对应理论覆盖率 0.80（80%）", value: 0.8, min: 0.5, max: 0.95, step: 0.05 },
      { id: "scenario", label: "现场同时观察到的伴随症状", help: "覆盖率下降只是发烧表象，伴随症状才决定病因", value: 2, min: 0, max: 4, step: 1, integer: true, choices: [[0, "多个客户负荷数据同时突然变成 0"], [1, "整条产线扩建/检修后负荷水平上了一个台阶"], [2, "平均误差 MAE 没涨，但 p90 高分位老是被打穿"], [3, "预测误差没变化，但每张账单都统一多出一笔钱"], [4, "新接入的客户预测很差，老客户依然很准"]] },
    ],
    presets: [
      { label: "高分位被打穿（尾部覆盖 60%）", values: { windowN: 20, coveredK: 12, nominalRate: 0.8, scenario: 2 } },
      { label: "练习 10：预测准但账单对不上", values: { windowN: 20, coveredK: 16, nominalRate: 0.8, scenario: 3 } },
      { label: "上游采集故障（负荷大面积归零）", values: { windowN: 20, coveredK: 4, nominalRate: 0.8, scenario: 0 } },
    ],
    calculate(v) {
      const scenarioKey = (["zero", "shift", "tail", "rule", "domain"] as const)[v.scenario];
      const drift = driftDiagnosis({
        windowN: v.windowN,
        coveredK: Math.min(v.windowN, v.coveredK),
        nominalRate: v.nominalRate,
        scenario: scenarioKey,
      });
      const nEff = v.windowN;
      const kEff = Math.min(v.windowN, v.coveredK);
      const html =
        `<div class="pt-metrics">${metric(`实际覆盖率（${kEff}/${nEff}）`, `${(drift.empiricalCoverage * 100).toFixed(1)}%`, drift.alert ? "is-negative" : "is-positive")}${metric("偏离名义覆盖率", `${(drift.gap * 100).toFixed(1)}%`)}${metric("告警阈值判断（|Δ|≥15%）", drift.alert ? "触发分诊告警" : "暂在观察带内", drift.alert ? "is-negative" : "is-positive")}</div>` +
        equation(
          "\\hat{c}_N = \\frac{k}{N}, \\qquad \\text{PSI} = \\sum_{i=1}^{B} (q_i - p_i) \\ln\\frac{q_i}{p_i}",
          `当前经验覆盖率 ${kEff} ÷ ${nEff} = ${fmt(drift.empiricalCoverage, 4)}（目标 ${fmt(v.nominalRate, 2)}）；PSI 公式中 p_i 统一代表历史基准桶占比、q_i 代表当前监控窗口桶占比。`,
        ) +
        table(
          ["分诊步骤", "针对当前所选症状的处置建议"],
          [
            ["1. 最可能的根因", drift.cause],
            ["2. 第一时间核查字段", drift.inspectFirst],
            ["3. 第一步标准动作", drift.firstAction],
            ["4. 严禁执行的禁忌动作", drift.avoidAction],
          ],
          "五类常见线上异常的分诊与处置边界",
        ) +
        note("三层持续更新纪律：第 1 层（立即做）——修迟到或损坏数据、按 effective_from 切换最新规则参数；第 2 层（验证后做）——用近期残差做保形分位数区间校准（Conformal Calibration）；第 3 层（走审批留回滚）——确认 P(y|X) 概念漂移后才重训基座模型权重。");
      return { html, snapshot: { evidence: "教学模拟", drift } };
    },
  },
};

export const labKinds = Object.values(labs);

export function canonicalKind(id: string): string {
  return labs[id] ? id : id;
}

const activePlayers = new Set<LabPlayer>();
export function disposeLabs(): void {
  activePlayers.forEach((player) => player.dispose());
  activePlayers.clear();
}

export function renderLab(kind: string): string {
  const lab = labs[kind];
  if (!lab) return '<p class="empty-state">未找到对应实验。</p>';
  const controls = lab.fields
    .map((field) => {
      const inputId = `lab-${lab.id}-${field.id}`;
      if (field.choices) {
        return `<div class="pt-field"><label for="${inputId}">${esc(field.label)}</label><select id="${inputId}" data-field="${field.id}">${field.choices.map(([val, label]) => `<option value="${val}"${val === field.value ? " selected" : ""}>${esc(label)}</option>`).join("")}</select><small>${esc(field.help)}</small></div>`;
      }
      if (field.toggle) {
        return `<div class="pt-field pt-toggle"><label for="${inputId}">${esc(field.label)}</label><input id="${inputId}" type="checkbox" data-field="${field.id}"${field.value ? " checked" : ""}><small>${esc(field.help)}</small></div>`;
      }
      return `<div class="pt-field"><label for="${inputId}">${esc(field.label)}${field.unit ? `<span>${esc(field.unit)}</span>` : ""}</label><input id="${inputId}" type="number" data-field="${field.id}" value="${field.value}" min="${field.min}" max="${field.max}" step="${field.step ?? "any"}"><small>${esc(field.help)}（${field.min}～${field.max}）</small></div>`;
    })
    .join("");
  return `<section class="pt-lab" data-lab="${lab.id}">
    <div class="pt-lab-header"><span class="pt-lab-eyebrow">可复算教学实验</span><h2>${esc(lab.title)}</h2><p class="pt-lab-question">${esc(lab.question)}</p><p>${esc(lab.scope)}</p></div>
    ${renderLabPlayer(lab.id)}
    <div class="pt-presets" role="group" aria-label="快速预设">${lab.presets.map((p, i) => `<button type="button" data-preset="${i}" aria-pressed="${i === 0}">${esc(p.label)}</button>`).join("")}<span class="pt-preset-status" data-preset-status>当前：${esc(lab.presets[0].label)}</span></div>
    <div class="pt-controls">${controls}</div>
    <div class="pt-lab-toolbar"><button type="button" data-reset>恢复默认</button><button type="button" data-export>导出算例 JSON</button><span>所有计算均在浏览器本地完成</span></div>
    <div class="pt-lab-error" role="alert" hidden></div>
    <details class="pt-calculation-details" open><summary>核对公式与数值表</summary><div class="pt-lab-result"></div></details>
    <div class="pt-lab-footer"><span>${esc(lab.source)}</span><a href="#/knowledge/${esc(lab.article)}">阅读配套深度导读 →</a></div>
  </section>`;
}

export function mountLab(kind: string): void {
  const lab = labs[kind];
  if (!lab) return;
  const hosts = document.querySelectorAll<HTMLElement>(`.pt-lab[data-lab="${lab.id}"]`);
  hosts.forEach((host) => {
    if (host.dataset.mounted === "true") return;
    host.dataset.mounted = "true";
    const errorBox = host.querySelector<HTMLElement>(".pt-lab-error")!;
    const resultBox = host.querySelector<HTMLElement>(".pt-lab-result")!;
    const exportBtn = host.querySelector<HTMLButtonElement>("[data-export]")!;
    const resetBtn = host.querySelector<HTMLButtonElement>("[data-reset]")!;
    const statusEl = host.querySelector<HTMLElement>("[data-preset-status]")!;
    let latestSnapshot: unknown = null;

    const readValues = (): Values => {
      const out: Values = {};
      for (const field of lab.fields) {
        const el = host.querySelector<HTMLInputElement | HTMLSelectElement>(`[data-field="${field.id}"]`)!;
        if (field.toggle && el instanceof HTMLInputElement) {
          out[field.id] = el.checked ? 1 : 0;
          el.removeAttribute("aria-invalid");
        } else {
          try {
            out[field.id] = parseNumber(el.value, field.label, field.min, field.max, field.integer);
            el.removeAttribute("aria-invalid");
          } catch (err) {
            el.setAttribute("aria-invalid", "true");
            throw err;
          }
        }
      }
      return out;
    };

    const applyValues = (vals: Values): void => {
      for (const field of lab.fields) {
        const el = host.querySelector<HTMLInputElement | HTMLSelectElement>(`[data-field="${field.id}"]`);
        if (!el || vals[field.id] === undefined) continue;
        if (field.toggle && el instanceof HTMLInputElement) el.checked = Boolean(vals[field.id]);
        else el.value = String(vals[field.id]);
      }
    };

    const readValuesSafe = (): Values => {
      const out: Values = {};
      for (const f of lab.fields) out[f.id] = f.value;
      try {
        return readValues();
      } catch {
        return out;
      }
    };

    const player = mountLabPlayer(host, lab.id, (patch) => {
      const current = readValuesSafe();
      const next = { ...current, ...patch };
      applyValues(next);
      statusEl.textContent = "当前：自定义修改";
      host.querySelectorAll<HTMLButtonElement>("[data-preset]").forEach((b) => b.setAttribute("aria-pressed", "false"));
      recompute();
    });
    activePlayers.add(player);

    const recompute = (restart = false): void => {
      try {
        const values = readValues();
        const res = lab.calculate(values);
        errorBox.hidden = true;
        errorBox.textContent = "";
        resultBox.innerHTML = res.html;
        latestSnapshot = { lab: lab.id, title: lab.title, scope: lab.scope, values, result: res.snapshot };
        exportBtn.disabled = false;
        player.update(values, res.snapshot, restart);
      } catch (err) {
        const msg = err instanceof Error ? err.message : "输入无效。";
        errorBox.hidden = false;
        errorBox.textContent = msg;
        resultBox.innerHTML = "";
        latestSnapshot = null;
        exportBtn.disabled = true;
        player.invalidate(msg);
      }
    };

    resultBox.addEventListener("click", (ev) => {
      const btn = ev.target instanceof Element ? ev.target.closest("[data-normalize-weights]") : null;
      if (!btn) return;
      const cur = readValuesSafe();
      const s = (cur.wCalm ?? 0) + (cur.wNorm ?? 0) + (cur.wPeak ?? 0);
      if (s > 0) {
        const w1 = Number((cur.wCalm / s).toFixed(4));
        const w2 = Number((cur.wNorm / s).toFixed(4));
        const w3 = Number(Math.max(0, 1 - w1 - w2).toFixed(4));
        applyValues({ wCalm: w1, wNorm: w2, wPeak: w3 });
        recompute();
      }
    });

    host.querySelectorAll<HTMLInputElement | HTMLSelectElement>("[data-field]").forEach((el) => {
      el.addEventListener("input", () => {
        statusEl.textContent = "当前：自定义修改";
        host.querySelectorAll<HTMLButtonElement>("[data-preset]").forEach((b) => b.setAttribute("aria-pressed", "false"));
        recompute();
      });
      el.addEventListener("change", () => recompute());
    });
    host.querySelectorAll<HTMLButtonElement>("[data-preset]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.dataset.preset);
        const preset = lab.presets[idx];
        if (!preset) return;
        applyValues(preset.values);
        host.querySelectorAll<HTMLButtonElement>("[data-preset]").forEach((b, i) => b.setAttribute("aria-pressed", String(i === idx)));
        statusEl.textContent = `当前：${preset.label}`;
        recompute(true);
      });
    });
    resetBtn.addEventListener("click", () => {
      const def: Values = {};
      for (const f of lab.fields) def[f.id] = f.value;
      applyValues(def);
      host.querySelectorAll<HTMLButtonElement>("[data-preset]").forEach((b, i) => b.setAttribute("aria-pressed", String(i === 0)));
      statusEl.textContent = `当前：${lab.presets[0].label}`;
      recompute(true);
    });
    exportBtn.addEventListener("click", () => {
      if (!latestSnapshot) return;
      const blob = new Blob([JSON.stringify(latestSnapshot, null, 2)], { type: "application/json;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${lab.id}-example.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 500);
    });

    recompute();
  });
}
