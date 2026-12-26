import "./labs.css";
import { renderLabPlayer, mountLabPlayer, type LabPlayer } from "./lab-player";
import {
  parseNumber,
  twoZoneClearing,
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
const equation = (formula: string, substitution: string) =>
  `<div class="pt-equation"><b>${esc(formula)}</b><p>${esc(substitution)}</p></div>`;
const note = (text: string, warning = false) =>
  `<p class="pt-interpretation${warning ? " pt-warning" : ""}">${esc(text)}</p>`;
const table = (headings: string[], rows: (string | number)[][], caption?: string) =>
  `<div class="table-scroll" role="region" tabindex="0"><table>${caption ? `<caption>${esc(caption)}</caption>` : ""}<thead><tr>${headings.map((h) => `<th scope="col">${esc(h)}</th>`).join("")}</tr></thead><tbody>${rows.map((row) => `<tr>${row.map((cell) => `<td>${esc(cell)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;

const labs: Record<string, LabMeta> = {
  clearing: {
    id: "clearing",
    title: "两区出清：线路阻塞怎样拉开两地电价",
    category: "market",
    chapter: "nodal-pricing",
    question: "A 区电便宜（200 元/MWh）、B 区电贵（450 元/MWh），为什么 B 区不能一直用 A 区的便宜电？把联络线上限从 40 MW 调到 35 MW 看看。",
    scope: "教学模拟 · 只看 1 个小时，暂时忽略网损、机组启停和电压约束，专门演示经济调度与阻塞定价。",
    source: "第 02 章 2.2～2.5 节（边际电价、阻塞分量与节点价）· 配套练习 2",
    article: "02-unit-and-sced",
    fields: [
      { id: "loadA", label: "A 区用电负荷", unit: "MW", help: "A 区这一小时总共要用多少电", value: 30, min: 0, max: 150, step: 5 },
      { id: "loadB", label: "B 区用电负荷", unit: "MW", help: "B 区（负荷中心）这一小时要用多少电", value: 80, min: 0, max: 150, step: 5 },
      { id: "capA", label: "A 区火电最大发电能力", unit: "MW", help: "A 区低价火电机组最多能发多少电", value: 100, min: 0, max: 200, step: 5 },
      { id: "bidA", label: "A 区火电报价", unit: "元/MWh", help: "A 区火电每发 1 MWh 电要的价钱", value: 200, min: 0, max: 1000, step: 10 },
      { id: "capB", label: "B 区火电最大发电能力", unit: "MW", help: "B 区本地高价火电最多能发多少电", value: 70, min: 0, max: 200, step: 5 },
      { id: "bidB", label: "B 区火电报价", unit: "元/MWh", help: "B 区火电每发 1 MWh 电要的价钱", value: 450, min: 0, max: 1000, step: 10 },
      { id: "solarA", label: "A 区光伏出力", unit: "MW", help: "优先使用、燃料成本近似为 0 的光伏电力", value: 0, min: 0, max: 100, step: 5 },
      { id: "lineLimit", label: "联络线 A→B 最大输送功率", unit: "MW", help: "正方向允许从 A 送往 B 的功率上限；调小会触发阻塞", value: 40, min: 0, max: 120, step: 5 },
    ],
    presets: [
      { label: "默认场景：线路限 40 MW（阻塞）", values: { loadA: 30, loadB: 80, capA: 100, bidA: 200, capB: 70, bidB: 450, solarA: 0, lineLimit: 40 } },
      { label: "练习 2(a)：线路收紧到 35 MW", values: { loadA: 30, loadB: 80, capA: 100, bidA: 200, capB: 70, bidB: 450, solarA: 0, lineLimit: 35 } },
      { label: "A 区接入 30 MW 光伏", values: { loadA: 100, loadB: 0, capA: 80, bidA: 200, capB: 60, bidB: 450, solarA: 30, lineLimit: 40 } },
    ],
    calculate(v) {
      const clearing = twoZoneClearing({
        loadA: v.loadA, loadB: v.loadB, capA: v.capA, bidA: v.bidA,
        capB: v.capB, bidB: v.bidB, solarA: v.solarA, lineLimit: v.lineLimit,
      });
      const flowText = clearing.flowAtoB >= 0
        ? `从 A 送往 B 为 ${fmt(clearing.flowAtoB, 0)} MW`
        : `反向（从 B 送往 A）为 ${fmt(-clearing.flowAtoB, 0)} MW`;
      const priceExplanation = clearing.congested
        ? `线路已经满载，A 区便宜电送不过来，B 区不得不用本地机组补缺口。只要开机组合不变，联络线每多送 1 MW 便宜电，就能按两地价差（B 减 A，当前 ${fmt(clearing.spread, 0)} 元/MWh）省下约 ${fmt(clearing.spread, 0)} 元总成本。`
        : "联络线还没塞满，两区可以互相调剂、共享便宜电源，所以没有明显的阻塞价差。";
      const html =
        `<div class="pt-metrics">${metric("两区总发电成本", `${fmt(clearing.totalCost, 0)} 元`)}${metric("两地电价 LMP（A 区 / B 区）", `${fmt(clearing.lmpA, 0)} / ${fmt(clearing.lmpB, 0)} 元`)}${metric("价差（B 区减 A 区）", `${fmt(clearing.spread, 0)} 元/MWh`, clearing.congested ? "is-negative" : "is-positive")}</div>` +
        equation("总发电成本 = A 区发电量 × A 区报价 + B 区发电量 × B 区报价", `${fmt(clearing.genA, 0)} MW × ${fmt(v.bidA, 0)} 元/MWh + ${fmt(clearing.genB, 0)} MW × ${fmt(v.bidB, 0)} 元/MWh = ${fmt(clearing.totalCost, 0)} 元（1 小时时段电量数值等于功率数值）`) +
        table(
          ["区域", "用电负荷 (MW)", "A 区扣光伏后净负荷 (MW)", "火电发电 (MW)", "火电成本 (元)", "节点电价 LMP (元/MWh)"],
          [
            ["A 区", fmt(v.loadA, 0), fmt(clearing.netLoadA, 0), fmt(clearing.genA, 0), fmt(clearing.costA, 0), fmt(clearing.lmpA, 0)],
            ["B 区", fmt(v.loadB, 0), "—", fmt(clearing.genB, 0), fmt(clearing.costB, 0), fmt(clearing.lmpB, 0)],
          ],
          "两区经济调度明细（1 小时时段；光伏富余外送与火电跨区互济均计入潮流）",
        ) +
        (clearing.feasible
          ? note(`当前线路潮流：${flowText}（正向 A→B 上限 ${fmt(v.lineLimit, 0)} MW）。${priceExplanation} 小提示：如果把 B 区报价调到比 A 区低，潮流方向可能反过来（B→A），此时 flowAtoB 为负数。`)
          : note(`当前总供电能力不足，电力缺口 ${fmt(clearing.shortfall, 0)} MW。请提高机组发电能力上限或联络线上限后重试。`, true));
      return { html, snapshot: { evidence: "教学模拟", clearing } };
    },
  },

  settlement: {
    id: "settlement",
    title: "四小时账单：为什么预测更准反而更费钱",
    category: "market",
    chapter: "settlement-bill",
    question: "模型 A 的平均预测误差只有 0.25 MWh，策略 B 的误差是 0.50 MWh，为什么结算下来模型 A 反而比策略 B 多花 330 元？",
    scope: "教学模拟 · 前三种模式用人民币合成账单；NYISO 模式采用 2026-12-15 官方观测总 LBMP（美元）搭配合成电量，仅用来理解价差正负方向。",
    source: "第 03 章三段式结算、第 05 章 5.5 节（MAE 与电费悖论）· 第 11 章 Python 算例",
    article: "03-settlement-equiv",
    fields: [
      { id: "mode", label: "选择账单方案", help: "注意：选模型 A 或策略 B 时用的是它们固定的四时段申报序列，下方“12:00 申报量”只对“自定义原计划”生效", value: 0, min: 0, max: 3, step: 1, integer: true, choices: [[0, "自定义原计划（默认 13,710 元）"], [1, "模型 A 固定申报 [8, 9, 10, 10]"], [2, "策略 B 固定申报 [8, 8, 11, 9]"], [3, "NYISO 观测电价（美元，无中长期合同）"]] },
      { id: "rt18", label: "18:00 实时电价", unit: "元/MWh", help: "只作用于人民币教学模式；把它从 700 改成 300，看看低报从捡便宜变成吃亏", value: 700, min: 0, max: 1500, step: 50 },
      { id: "qDa12", label: "12:00 日前申报量", unit: "MWh", help: "仅在“自定义原计划”模式下生效；改成 9 对应练习 3(a)（12:00 当小时费用变为 2,520 元）", value: 8, min: 0, max: 20, step: 1, integer: true },
      { id: "retailPrice", label: "简化零售卖电价", unit: "元/MWh", help: "教学简化假设：假设所有电量都按这一个固定价卖给用户，用来算电能量进销差（真实零售套餐见第 03 章）", value: 450, min: 0, max: 1000, step: 10 },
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
          ? `这两行取自 NYISO 同一节点（CAPITL 区域 PTID 61757）在 2026-12-15 的真实日前与实时电价。09:00 EST 实时价比日前贵 1.61 美元（38.56 − 36.95），少报 1 MWh 就要在实时市场高价补买，比全按日前买多花 1.61 美元（408.06 对 406.45）；18:00 EST 实时价比日前便宜 4.64 美元（42.54 − 47.18），同样少报 1 MWh 反而少花 4.64 美元（514.34 对 518.98）。这说明：偏差本身没有绝对的好坏，赚还是亏取决于“实时减日前”的价差方向。`
          : `当前方案四时段 MAE 为 ${fmt(summary.mae, 2)} MWh，总费用 ${fmt(summary.totalCost, 2)} 元；而“提前知道实际用电、完全按实际量报日前”的事后理想账单是 ${fmt(summary.totalOracle, 0)} 元（当前相差 ${fmt(summary.totalCost - summary.totalOracle, 0)} 元，正数表示比事后理想多花）。把三组数字放在一起看，规律一目了然：① 模型 A 报 [8, 9, 10, 10]，有 3 个小时和实际用电一模一样，唯一的 1 MWh 误差偏偏落在 18:00（实时 700、日前 400），少报 1 MWh 被迫按 700 补买，白多花 700 − 400 = 300 元，所以总账单是 13,360 + 300 = 13,660 元；② 策略 B 报 [8, 8, 11, 9]，虽然错了 2 个小时（MAE 翻倍到 0.50），但它错在 18:00 报准了避开尖峰，12:00 少报的 1 MWh 撞上实时（90）比日前（160）便宜，反而少花 70 元，只有 21:00 的 1 MWh 低报亏了 500 − 460 = 40 元，两相抵消后 13,360 − 70 + 40 = 13,330 元，居然比“事后诸葛亮”还少 30 元！把 18:00 实时电价从 700 改成 300（低于日前 400），18:00 低报也会从亏钱变成省钱。若按 ${fmt(v.retailPrice, 0)} 元/MWh 简化卖电，当前电能量进销差为 ${fmt(summary.simpleRetailMargin, 0)} 元。`;
      const html =
        `<div class="pt-metrics">${metric(`四时段总电费（${currency}）`, `${fmt(summary.totalCost, 2)}`)}${metric(`平均度电成本（${currency}/MWh）`, `${fmt(summary.unitCost, 2)}`)}${metric("预测平均绝对误差 MAE", `${fmt(summary.mae, 2)} MWh`, summary.totalDeviation <= 0 ? "is-positive" : "is-negative")}</div>` +
        equation(
          "每小时费用 = 合同电量 H × 合同价 K + (日前申报 Q_DA − H) × 日前价 P_DA + (实际用电 Q_A − 日前申报 Q_DA) × 实时价 P_RT",
          v.mode === 3
            ? `本模式未设中长期合同（H = 0），总费用 ${fmt(summary.totalCost, 2)} 美元；相对全部按日前价格购买的差额合计 ${fmt(summary.totalDeviation, 2)} 美元（正数表示多花钱）。`
            : `合同款合计 ${fmt(summary.totalContract, 0)} + 日前差量款合计 ${fmt(summary.totalDa, 0)} + 实时差量款合计 ${fmt(summary.totalRt, 0)} = ${fmt(summary.totalCost, 0)} 元（事后理想锚点 ${fmt(summary.totalOracle, 0)} 元）。`,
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
    question: "气象预报 v2 在 09:25 已经对外发布，但 09:35 才同步进你的数据库：09:30 冻结申报数据时，能用它吗？",
    scope: "教学模拟 · 演示“按系统入库时间 available_at 过滤”的规则，以及把晚到数据改得离谱后验证结果不变的变形测试。",
    source: "第 04 章（四个时钟与 available_at 过滤）· 配套练习 4、练习 11(c)",
    article: "04-asof-join",
    fields: [
      { id: "cutoffMin", label: "申报决策截止时刻 decision_at", unit: "从 00:00 起的分钟数", help: "570 代表 09:30，580 代表 09:40", value: 570, min: 420, max: 615, step: 5, integer: true },
      { id: "v2AvailMin", label: "预报 v2 系统入库时刻 available_at", unit: "从 00:00 起的分钟数", help: "575 代表 09:35 入库；改成 569 表示提前到 09:29 入库", value: 575, min: 555, max: 600, step: 1, integer: true },
      { id: "v2Value", label: "预报 v2 的气温数值", unit: "℃", help: "试着改成 99：只要截止时刻早于入库时刻，选中的气温就必须纹丝不动", value: 36, min: -10, max: 120, step: 1 },
    ],
    presets: [
      { label: "09:30 正常截止（只能选 v1）", values: { cutoffMin: 570, v2AvailMin: 575, v2Value: 36 } },
      { label: "篡改测试：把晚到的 v2 改成 99℃", values: { cutoffMin: 570, v2AvailMin: 575, v2Value: 99 } },
      { label: "推迟到 09:40 截止（放行 v2）", values: { cutoffMin: 580, v2AvailMin: 575, v2Value: 36 } },
    ],
    calculate(v) {
      const records = [
        { id: "v1", label: "预报 v1", validLabel: "D 日 18:00", publishedMin: 420, availableMin: 430, version: 1, value: 32 },
        { id: "v2", label: "预报 v2", validLabel: "D 日 18:00", publishedMin: 565, availableMin: v.v2AvailMin, version: 2, value: v.v2Value },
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
        `<div class="pt-metrics">${metric("数据冻结截止时刻", fmtClock(v.cutoffMin))}${metric("模型实际拿到的最新版本", asof.selected ? `${asof.selected.label}（${asof.selected.value}℃）` : "无可用数据", asof.selected ? "is-positive" : "is-negative")}${metric("篡改晚到数据后结果不变", v.cutoffMin < v.v2AvailMin ? (invariantPass ? "通过（未泄漏）" : "失败（发生泄漏）") : "截止已过入库点", invariantPass ? "is-positive" : "is-negative")}</div>` +
        equation("可用数据 = 满足“入库时间 available_at ≤ 决策截止 decision_at”的所有记录中，入库最晚的一条", `v2 虽然在 09:25 就对外发布了，但直到 ${fmtClock(v.v2AvailMin)} 才进你的数据库；当前截止时刻是 ${fmtClock(v.cutoffMin)}，所以${v.v2AvailMin <= v.cutoffMin ? "v2 已经合法躺在库里，允许选中" : "截止那一刻你的数据库里还没有 v2，必须拦截"}。`) +
        table(
          ["版本", "外部发布时间 published_at", "系统入库时间 available_at", "气温数值 (℃)", "在截止时刻的判定"],
          records.map((r) => [r.label, fmtClock(r.publishedMin), fmtClock(r.availableMin), r.value, r.availableMin <= v.cutoffMin ? (asof.selected?.id === r.id ? "选中（截止前最新入库）" : "可见（已被更新版本替代）") : "隔离（截止时尚未入库）"]),
        ) +
        note("关键区别：外部发布时间 published_at ≤ 截止，不等于你的系统当时就能查到这条数据。如果回测代码偷懒用 published_at 过滤，09:30 的模型就会“提前偷看”到 09:35 才同步进来的 36℃ 预报——回测成绩虚高，实盘却复现不出来。");
      return { html, snapshot: { evidence: "教学模拟", asof, invariantPass } };
    },
  },

  pinball: {
    id: "pinball",
    title: "分位数打分与联合极端风险",
    category: "data",
    chapter: "quantiles-risk",
    question: "为什么 G 和 J 两个模型在每个小时单独看时的概率分布完全一样，但“两小时里至少有一小时飙到 500”的概率，一个是 50%、另一个却是 100%？",
    scope: "教学模拟 · 上方滑块调 Pinball 打分参数；下方表格固定展示第 06 章的 G/J 两小时联合轨迹对比与 18:00 价差协方差算例。",
    source: "第 06 章（Pinball 损失、CRPS、联合轨迹与协方差）· 配套练习 6",
    article: "06-joint-scenarios",
    fields: [
      { id: "tau", label: "目标分位点 τ", help: "0.9 表示希望实际值有 90% 的概率不超过它（偏保守的高分位）；0.1 是低分位", value: 0.9, min: 0.05, max: 0.95, step: 0.05 },
      { id: "q", label: "模型给出的分位预测值 q", unit: "MWh", help: "你预测的这个分位数是多少", value: 10, min: 0, max: 20, step: 0.5 },
      { id: "y", label: "事后揭晓的实际值 y", unit: "MWh", help: "真实发生的电量或负荷是多少", value: 12, min: 0, max: 20, step: 0.5 },
    ],
    presets: [
      { label: "τ=0.9 报低了（损失 1.8）", values: { tau: 0.9, q: 10, y: 12 } },
      { label: "练习 6：τ=0.1 报高了（损失 1.8）", values: { tau: 0.1, q: 10, y: 8 } },
      { label: "τ=0.5 中位数（两边一样罚）", values: { tau: 0.5, q: 10, y: 12 } },
    ],
    calculate(v) {
      const loss = pinballLoss(v.y, v.q, v.tau);
      const g = jointTrajectoryStats("G");
      const j = jointTrajectoryStats("J");
      const cov = covarianceGapCase();
      const sideText = v.y >= v.q
        ? `实际值比预测高 ${fmt(v.y - v.q, 1)}（报低了），乘惩罚系数 τ = ${fmt(v.tau, 2)}`
        : `实际值比预测低 ${fmt(v.q - v.y, 1)}（报高了），乘惩罚系数 (1 − τ) = ${fmt(1 - v.tau, 2)}`;
      const html =
        `<div class="pt-metrics">${metric("本次 Pinball 损失（越小越好）", fmt(loss, 3))}${metric("18:00 联合情景期望偏差成本", `${fmt(cov.jointExpected, 1)} 元`)}${metric("被“假设独立”漏掉的协方差", `${fmt(cov.covContribution, 3)} 元`, "is-negative")}</div>` +
        equation("当 y ≥ q 时：损失 = τ × (y − q)；当 y < q 时：损失 = (1 − τ) × (q − y)", `e = y − q = ${fmt(v.y, 1)} − ${fmt(v.q, 1)} = ${fmt(v.y - v.q, 1)}，属于${sideText}，所以损失 = ${fmt(loss, 3)}。`) +
        table(
          ["联合事件（每小时取值 100 或 500）", "模型 G（同高或同低：(100,100) 与 (500,500) 各 50%）", "模型 J（一高一低：(100,500) 与 (500,100) 各 50%）"],
          [
            ["至少有一小时是 500", `${g.probAtLeastOne500 * 100}%`, `${j.probAtLeastOne500 * 100}%`],
            ["两小时同时都是 500", `${g.probBoth500 * 100}%`, `${j.probBoth500 * 100}%`],
            ["恰好只有一小时是 500", `${g.probExactlyOne500 * 100}%`, `${j.probExactlyOne500 * 100}%`],
          ],
          "单小时边际分布一模一样（都是一半 100、一半 500），但两个小时的组合方式不同，业务风险完全不同",
        ) +
        note(`再看 18:00 的钱：当“实际负荷缺口”（实际用电 − 10 MWh 基准）和“实时减日前价差”（实时价 − 400 元/MWh 基准）同涨同跌时，按联合情景算出的期望偏差成本是 ${fmt(cov.jointExpected, 2)} 元；如果错误地假设两者互不相干（相互独立），算出来只有 ${fmt(cov.independentExpected, 2)} 元。中间漏掉的 ${fmt(cov.covContribution, 3)} 元，就是协方差项的贡献——越是负荷超用的时候电价越容易飙高，盲目假设独立会严重低估账单风险。`);
      return { html, snapshot: { evidence: "教学模拟", loss, g, j, cov } };
    },
  },

  cvar: {
    id: "cvar",
    title: "购电组合优化：均值与 CVaR 怎么权衡",
    category: "strategy",
    chapter: "decision-opt",
    question: "风险权重 λ 调到多大时，最划算的日前申报量会从 9 MWh（平时最省钱）切换到 11 MWh（极端高温最保险）？",
    scope: "教学模拟 · 固定中长期合同 H=8 MWh、K=350 元/MWh，日前价 P_DA=400 元/MWh；三种情景的实际用电与实时价分别为 (9 MWh, 200 元)、(10 MWh, 450 元)、(11 MWh, 1000 元)。",
    source: "第 07 章 CVaR 尾部均值与风险权重小节 · 配套练习 7(a)、第 11 章 tail_mean 代码",
    article: "07-cvar-sp",
    fields: [
      { id: "lambda", label: "风险厌恶权重 λ", help: "λ=0 表示只关心平均电费；默认参数下 λ 超过约 0.0542，最优选择就从 9 变成 11 MWh", value: 0.1, min: 0, max: 0.16, step: 0.005 },
      { id: "alpha", label: "置信水平 α", help: "0.95 表示只盯着最坏 5% 的极端情景；0.80 表示盯着最坏 20% 的情景", value: 0.95, min: 0.5, max: 0.98, step: 0.05 },
      { id: "wCalm", label: "温和情景概率", help: "三种情景概率之和必须等于 1（本例温和情景：实际用 9 MWh、实时 200 元）", value: 0.55, min: 0, max: 1, step: 0.05 },
      { id: "wNorm", label: "平常情景概率", help: "平常情景：实际用 10 MWh、实时 450 元/MWh", value: 0.35, min: 0, max: 1, step: 0.05 },
      { id: "wPeak", label: "高温紧张情景概率", help: "高温情景：实际用 11 MWh、实时飙到 1000 元/MWh", value: 0.1, min: 0, max: 1, step: 0.05 },
    ],
    presets: [
      { label: "λ=0.10 偏保守（选 11 MWh）", values: { lambda: 0.1, alpha: 0.95, wCalm: 0.55, wNorm: 0.35, wPeak: 0.1 } },
      { label: "练习 7(a)：λ=0.05 偏平均（选 9 MWh）", values: { lambda: 0.05, alpha: 0.95, wCalm: 0.55, wNorm: 0.35, wPeak: 0.1 } },
      { label: "α=0.80 看最坏 20%（CVaR 为 4,425）", values: { lambda: 0.1, alpha: 0.8, wCalm: 0.55, wNorm: 0.35, wPeak: 0.1 } },
    ],
    calculate(v) {
      const risk = evaluateProcurementRisk([v.wCalm, v.wNorm, v.wPeak], v.alpha, v.lambda);
      const weightSum = v.wCalm + v.wNorm + v.wPeak;
      const probWarning = Math.abs(weightSum - 1) > 1e-6
        ? note(`注意：你填写的三个情景概率相加是 ${fmt(weightSum, 3)}，不等于 1！均值和 CVaR 的数值都会因此失真，请先把概率之和调回 1 再看结论。`, true)
        : "";
      const html =
        `<div class="pt-metrics">${metric("只看平均电费的最优申报", `${risk.bestMeanQ} MWh`)}${metric("加入风险惩罚后的最优申报", `${risk.bestObjQ} MWh`, "is-positive")}${metric("9 → 10 MWh 的切换临界 λ*", Number.isFinite(risk.switchLambda) ? fmt(risk.switchLambda, 4) : "不存在")}</div>` +
        equation("综合目标 = 平均电费 E[C] + λ × 尾部平均电费 CVaR_α（两者都是越小越好）", `当前 α = ${fmt(v.alpha, 2)}、λ = ${fmt(v.lambda, 3)}：选中 ${risk.bestObjQ} MWh（它的综合目标最低）。注意：λ 单位是“概率权重”，CVaR 单位是“元”，所以切换点 λ* 表示你愿意为压低估尾部账单付出多少平均电费代价。`) +
        table(
          ["日前申报 Q_DA", "温和情景电费 (元)", "平常情景电费 (元)", "高温紧张电费 (元)", "平均电费 E[C] (元)", `最坏尾部均值 CVaR_${Math.round(v.alpha * 100)}% (元)`, "综合目标 E[C]+λ·CVaR (元)"],
          risk.options.map((o) => [`${o.q} MWh`, fmt(o.costs[0], 0), fmt(o.costs[1], 0), fmt(o.costs[2], 0), fmt(o.mean, 2), fmt(o.cvar, 2), fmt(o.objective, 2)]),
          "三个候选申报量在三种情景下的电费对比（费用越低越好）",
        ) +
        probWarning +
        note("CVaR 怎么从表里算出来？把三种情景按“电费从高到低”排队，从最贵的那一档开始往下截取概率，凑满最坏 (1 − α) 的概率质量后算加权平均（再除以 1 − α）。比如 α=0.95 时最坏 5% 正好全落在“高温紧张”这一格（它本身概率就是 10%，只取其中一半权重），所以 CVaR₉₅% 就等于高温格的费用 5,200 元。现实中的 λ 应来自企业风险预算和审批，不要直接照搬教学切换点。");
      return { html, snapshot: { evidence: "教学模拟", risk } };
    },
  },

  mill: {
    id: "mill",
    title: "水泥粉磨排产：电价低就一定该开机吗",
    category: "strategy",
    chapter: "decision-opt",
    question: "第 3 小时电价最便宜（160 元/MWh），但第 2 小时末就要交货 40 吨——只挑便宜时段开机，为什么会违约？",
    scope: "教学模拟 · 开机 1 小时耗电 2 MWh、生产 40 t 熟料粉；初始库存 0 t、库容上限 80 t，第 2、4 小时末各发货 40 t，第 4 小时末总库存须回到 0 t。可直接点击上方画布时段块切换启停。",
    source: "第 07 章粉磨排产简化模型 · 配套练习 7(b)、第 11 章穷举代码",
    article: "07-mill-storage-vpp",
    fields: [
      { id: "x1", label: "第 1 小时开机（电价 360 元/MWh）", help: "开 1 小时耗电 2 MWh、产 40 t；默认开启（给第 2 小时交货提前备货）", value: 1, min: 0, max: 1, step: 1, integer: true, toggle: true },
      { id: "x2", label: "第 2 小时开机（电价 480 元/MWh）", help: "本小时末必须交货 40 t！库存不够就违约，哪怕第 3 小时电价再便宜也救不了", value: 0, min: 0, max: 1, step: 1, integer: true, toggle: true },
      { id: "x3", label: "第 3 小时开机（电价 160 元/MWh）", help: "全天电价最低，默认开启；用它为第 4 小时的交货生产", value: 1, min: 0, max: 1, step: 1, integer: true, toggle: true },
      { id: "x4", label: "第 4 小时开机（电价 230 元/MWh）", help: "本小时末要交货 40 t，且干完后期末总库存必须恰好为 0 t", value: 0, min: 0, max: 1, step: 1, integer: true, toggle: true },
      { id: "startCost", label: "每次启动费用", unit: "元/次", help: "从停机变开机算启动 1 次；改成 250 对应练习 7(b)，最优解会改变", value: 80, min: 0, max: 400, step: 10 },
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
        `<div class="pt-metrics">${metric("当前方案状态", mill.feasible ? "可行" : "不可行违约", mill.feasible ? "is-positive" : "is-negative")}${metric("当前方案总成本", `${fmt(mill.totalCost, 0)} 元`)}${metric("当前参数下的最优方案", optText)}</div>` +
        equation("每小时末库存 I_t = 上小时末库存 + 40 × 是否开机 − 本小时发货量；约束：0 ≤ I_t ≤ 80，且 I_4 = 0", `电费 = 2 MWh × 各开机小时电价之和 = ${fmt(mill.energyCost, 0)} 元；启动费 = ${mill.startCount} 次 × ${fmt(v.startCost, 0)} 元 = ${fmt(mill.startCostTotal, 0)} 元；合计 ${fmt(mill.totalCost, 0)} 元。`) +
        table(
          ["小时", "是否开机", "电价 (元/MWh)", "本小时发货 (t)", "本小时末库存 (t)", "约束检查"],
          mill.hourly.map((h) => [
            `第 ${h.hour} 小时`,
            h.on ? "开机（2 MW，产 40 t）" : "停机",
            h.price,
            h.demand,
            h.inventory,
            h.invViolation || h.minUpViolation ? "违约！" : "正常",
          ]),
        ) +
        (mill.feasible
          ? note("这组排产通过了全部库存、交货、期末清零和最小开机时长检查。注意：只要开机总小时数不变，总耗电量就固定是 4 MWh——粉磨移峰省的是“什么时候买这 4 MWh 电”的钱，并没有省总电量；如果排产改了，第二天给售电公司报的用电预测曲线也要跟着改。")
          : note(`方案不可行，触发了以下硬约束：${mill.reasons.join("；")}。在真实业务里，这样的排产不能直接下发给车间。`, true));
      return { html, snapshot: { evidence: "教学模拟", mill, optimal: opt } };
    },
  },

  storage: {
    id: "storage",
    title: "储能套利与虚拟电厂履约核查",
    category: "strategy",
    chapter: "decision-opt",
    question: "低价 180 元充电、高价 450 元放电，账面价差明明有 270 元，为什么每充 1 MWh 电最后只赚 144 元？放电价降到 260 元时还会亏钱吗？",
    scope: "教学模拟 · 储能部分按“从电网充 1 MWh 电”为基准算账；下方 VPP 部分固定设定基线用电 10 MW、响应第 1 小时实际用 10 MW、第 2 小时实际用 8 MW。",
    source: "第 07 章储能与虚拟电厂小节（往返效率、衰减成本、连续响应）· 配套练习 7(c)(d)",
    article: "07-mill-storage-vpp",
    fields: [
      { id: "etaChg", label: "充电效率 η_chg", help: "充进去 1 MWh，实际能存进电池的电量比例（0～1）", value: 0.9, min: 0.5, max: 1, step: 0.02 },
      { id: "etaDis", label: "放电效率 η_dis", help: "电池里存 1 MWh，真正能送回电网的电量比例（0～1）", value: 0.9, min: 0.5, max: 1, step: 0.02 },
      { id: "pChg", label: "充电电价（买 1 MWh 的价钱）", unit: "元/MWh", help: "默认低谷充电价 180 元/MWh", value: 180, min: 0, max: 800, step: 10 },
      { id: "pDis", label: "放电替代电价（少买高价电省下的单价）", unit: "元/MWh", help: "默认 450；改成 260 就是练习 7(c)，净收益会变成 −9.90 元", value: 450, min: 0, max: 1000, step: 10 },
      { id: "degradation", label: "放电侧电池衰减成本", unit: "元/MWh", help: "每向外放出 1 MWh 电，电池寿命损耗折算的钱（默认 50 元）", value: 50, min: 0, max: 200, step: 5 },
      { id: "vppReq", label: "VPP 每小时最低响应功率要求", unit: "MW", help: "考核要求“连续每一小时”压减的负荷都不低于这个数；改成 0 则 0 MW 响应也能过", value: 1, min: 0, max: 3, step: 0.5 },
    ],
    presets: [
      { label: "默认套利：放电 450（净赚 144 元）", values: { etaChg: 0.9, etaDis: 0.9, pChg: 180, pDis: 450, degradation: 50, vppReq: 1 } },
      { label: "练习 7(c)：放电 260（净亏 9.90 元）", values: { etaChg: 0.9, etaDis: 0.9, pChg: 180, pDis: 260, degradation: 50, vppReq: 1 } },
      { label: "低效率压力测试：80% × 80%", values: { etaChg: 0.8, etaDis: 0.8, pChg: 180, pDis: 350, degradation: 50, vppReq: 1 } },
    ],
    calculate(v) {
      const storage = storageArbitrage(v.etaChg, v.etaDis, v.pChg, v.pDis, v.degradation);
      const vpp = vppComplianceCheck(10, 10, 8, v.vppReq);
      const vppHtml =
        table(
          ["VPP 核查指标", "数值", "大白话解释"],
          [
            ["基线用电（不响应时本该用多少）", "10 MW", "电网事先约定好的参考负荷曲线"],
            ["第 1 小时实际用电 / 实际响应", `10 MW / ${fmt(vpp.respH1, 1)} MW`, "基线 10 减去实际 10 = 响应 0 MW（根本没少用电）"],
            ["第 2 小时实际用电 / 实际响应", `8 MW / ${fmt(vpp.respH2, 1)} MW`, "基线 10 减去实际 8 = 响应 2 MW（少用了 2 MW）"],
            ["两小时平均响应", `${fmt(vpp.avgMw, 2)} MW`, `${vpp.passesAvgOnly ? "≥" : "<"} 要求 ${fmt(v.vppReq, 1)} MW，单看平均值${vpp.passesAvgOnly ? "达标" : "不达标"}`],
            ["连续每小时都达标判定", vpp.passesContinuous ? "通过" : "违约（不通过）", `第 1 小时响应 ${fmt(vpp.respH1, 1)} MW ${vpp.respH1 >= v.vppReq ? "≥" : "<"} ${fmt(v.vppReq, 1)}；第 2 小时响应 ${fmt(vpp.respH2, 1)} MW ${vpp.respH2 >= v.vppReq ? "≥" : "<"} ${fmt(v.vppReq, 1)}`],
          ],
          "虚拟电厂（VPP）响应核查：为什么“平均达标”不能替代“连续达标”",
        );
      const html =
        `<div class="pt-metrics">${metric("往返效率（充 1 度能放回几度）", `${(storage.roundTrip * 100).toFixed(1)}%`)}${metric("不亏钱所需的最低放电价", `${fmt(storage.breakEvenDisPrice, 2)} 元/MWh`)}${metric("每充 1 MWh 的净收益", `${fmt(storage.netProfit, 2)} 元`, storage.profitable ? "is-positive" : "is-negative")}</div>` +
        equation("每充 1 MWh 的净收益 = (充电效率 × 放电效率) × (放电抵扣价 − 衰减成本) − 充电电价", `${fmt(storage.roundTrip, 4)} × (${fmt(v.pDis, 0)} − ${fmt(v.degradation, 0)}) − ${fmt(v.pChg, 0)} = ${fmt(storage.netProfit, 2)} 元；最低放电价 = ${fmt(v.pChg, 0)} ÷ ${fmt(storage.roundTrip, 2)} + ${fmt(v.degradation, 0)} = ${fmt(storage.breakEvenDisPrice, 2)} 元/MWh`) +
        note(`为什么只赚 ${fmt(storage.netProfit, 2)} 元而不是 270 元？因为你从电网买进来的是整整 1.00 MWh（花了 ${fmt(v.pChg, 0)} 元），经过充电和放电两道损耗，最后只能放出 ${fmt(storage.roundTrip, 2)} MWh；这 ${fmt(storage.roundTrip, 2)} MWh 帮你省下的电费还要先扣掉 ${fmt(v.degradation, 0)} 元/MWh 的电池折旧。把放电价从 450 降到 272.22 元以下（默认效率下），套利就会由赚转亏。`) +
        vppHtml +
        note(`当前 VPP 考核结论：${vpp.passesContinuous ? "通过连续履约检查" : `未通过连续履约检查——虽然两小时平均响应 ${fmt(vpp.avgMw, 2)} MW 看起来够数，但第 1 小时只响应了 ${fmt(vpp.respH1, 1)} MW，没达到每小时至少 ${fmt(v.vppReq, 1)} MW 的硬要求。电网调峰要的是关键时刻顶得上，不能靠第二小时多压一点来弥补第一小时的缺席`}。`, !vpp.passesContinuous);
      return { html, snapshot: { evidence: "教学模拟", storage, vpp } };
    },
  },

  drift: {
    id: "drift",
    title: "覆盖率告警与故障原因分诊",
    category: "ops",
    chapter: "drift-ops",
    question: "最近 20 条新数据的预测区间只罩住了 12 条（覆盖率 60%，目标 80%），应该马上重新训练模型，还是先查别的原因？",
    scope: "教学模拟 · 上方看滚动窗口覆盖率偏离；下方按你选的具体症状给出分诊建议（注意：覆盖率告警只代表“区间不准了”，不告诉你病因）。",
    source: "第 08 章（覆盖率正常波动、五类漂移分诊与三层持续更新）· 配套练习 8",
    article: "08-drift-triage",
    fields: [
      { id: "windowN", label: "监控窗口样本条数 N", help: "最近积累了多少条已经拿到真实结果（标签已发布）的样本", value: 20, min: 5, max: 200, step: 5, integer: true },
      { id: "coveredK", label: "实际落入预测区间的条数 k", help: "不能超过窗口总数 N；默认 12 条（占 20 条的 60%）", value: 12, min: 0, max: 200, step: 1, integer: true },
      { id: "nominalRate", label: "模型承诺的名义覆盖率", help: "比如用 p10～p90 区间做预测，理论覆盖率就是 0.80（80%）", value: 0.8, min: 0.5, max: 0.95, step: 0.05 },
      { id: "scenario", label: "现场同时观察到的其他症状", help: "覆盖率下降只是表象，真正决定怎么处理的是伴随症状", value: 2, min: 0, max: 4, step: 1, integer: true, choices: [[0, "多个客户负荷数据同时突然变成 0"], [1, "整条产线扩建/检修后负荷水平上了一个台阶"], [2, "平均误差 MAE 没涨，但 p90 高分位老是被打穿"], [3, "预测误差没变化，但每张账单都统一多出一笔钱"], [4, "新接入的客户预测很差，老客户依然很准"]] },
    ],
    presets: [
      { label: "高分位被打穿（尾部覆盖 60%）", values: { windowN: 20, coveredK: 12, nominalRate: 0.8, scenario: 2 } },
      { label: "练习 8：预测准但账单对不上", values: { windowN: 20, coveredK: 16, nominalRate: 0.8, scenario: 3 } },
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
        `<div class="pt-metrics">${metric(`实际覆盖率（${kEff}/${nEff}）`, `${(drift.empiricalCoverage * 100).toFixed(1)}%`, drift.alert ? "is-negative" : "is-positive")}${metric("与名义覆盖率的差值", `${(drift.gap * 100).toFixed(1)}%`)}${metric("监控阈值判断（偏离 ≥15 个百分点）", drift.alert ? "触发关注告警" : "暂在观察带内", drift.alert ? "is-negative" : "is-positive")}</div>` +
        equation("经验覆盖率 = 落入预测区间的样本数 k ÷ 窗口总样本数 N", `${kEff} ÷ ${nEff} = ${fmt(drift.empiricalCoverage, 4)}（目标 ${fmt(v.nominalRate, 2)}，偏离 ${fmt(drift.gap, 4)}）。注意：即使模型完全没问题，20 条样本里恰好只中 12 条也不是不可能发生的小概率事件。`) +
        table(
          ["分诊步骤", "针对当前所选症状的处置建议"],
          [
            ["1. 最可能的病因", drift.cause],
            ["2. 先去翻哪些数据/字段", drift.inspectFirst],
            ["3. 第一步该做什么", drift.firstAction],
            ["4. 千万别做什么（禁忌）", drift.avoidAction],
          ],
          "五类常见异常的分诊与处置边界",
        ) +
        note("处置力度分三层，千万别一上来就“推倒重训”：第 1 层（立即做）——修好迟到或错误的输入数据、更新可见特征；第 2 层（先验证再做）——用近期有代表性的残差重新校准预测区间宽度；第 3 层（必须走审批、留回滚版本）——只有确认底层用电规律真的变了，才动基座模型权重。另外，如果 k 填得比 N 大，程序会拒绝计算并提示你修正。");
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
  const host = document.querySelector<HTMLElement>(`.pt-lab[data-lab="${lab.id}"]`);
  if (!host) return;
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

  const player = mountLabPlayer(host, lab.id, (patch) => {
    const current = readValuesSafe();
    const next = { ...current, ...patch };
    applyValues(next);
    statusEl.textContent = "当前：自定义修改";
    host.querySelectorAll<HTMLButtonElement>("[data-preset]").forEach((b) => b.setAttribute("aria-pressed", "false"));
    recompute();
  });
  activePlayers.add(player);

  const readValuesSafe = (): Values => {
    const out: Values = {};
    for (const f of lab.fields) out[f.id] = f.value;
    try {
      return readValues();
    } catch {
      return out;
    }
  };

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
}
