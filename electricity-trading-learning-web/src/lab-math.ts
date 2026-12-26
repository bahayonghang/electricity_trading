export interface ClearingInput {
  loadA: number;
  loadB: number;
  capA: number;
  bidA: number;
  capB: number;
  bidB: number;
  solarA: number;
  lineLimit: number;
}

export interface ClearingResult {
  netLoadA: number;
  genA: number;
  genB: number;
  flowAtoB: number;
  costA: number;
  costB: number;
  totalCost: number;
  lmpA: number;
  lmpB: number;
  spread: number;
  congested: boolean;
  feasible: boolean;
  shortfall: number;
  uniformSettlementB: number;
}

export interface SettlementRow {
  label: string;
  h: number;
  k: number;
  qDa: number;
  pDa: number;
  qA: number;
  pRt: number;
}

export interface SettlementRowResult extends SettlementRow {
  cContract: number;
  cDa: number;
  cRt: number;
  total: number;
  oracleCost: number;
  deviationCost: number;
  absErr: number;
}

export interface SettlementSummary {
  rows: SettlementRowResult[];
  totalContract: number;
  totalDa: number;
  totalRt: number;
  totalCost: number;
  totalActual: number;
  unitCost: number;
  totalOracle: number;
  totalDeviation: number;
  mae: number;
  simpleRetailMargin: number;
}

export interface AsOfRecord {
  id: string;
  label: string;
  validLabel: string;
  publishedMin: number;
  availableMin: number;
  version: number;
  value: number;
}

export interface AsOfResult {
  cutoffMin: number;
  eligible: AsOfRecord[];
  blocked: AsOfRecord[];
  selected: AsOfRecord | null;
}

export interface MillResult {
  schedule: number[];
  hourly: {
    hour: number;
    on: number;
    price: number;
    demand: number;
    inventory: number;
    startsHere: boolean;
    invViolation: boolean;
    minUpViolation: boolean;
  }[];
  energyCost: number;
  startCount: number;
  startCostTotal: number;
  totalCost: number;
  feasible: boolean;
  endInventory: number;
  reasons: string[];
}

export function parseNumber(
  raw: string,
  name: string,
  min: number,
  max: number,
  integer = false,
): number {
  const trimmed = raw.trim();
  if (!trimmed) throw new Error(`${name}不能为空。`);
  const value = Number(trimmed);
  if (!Number.isFinite(value)) throw new Error(`${name}必须是有限数字。`);
  if (integer && !Number.isInteger(value)) throw new Error(`${name}必须是整数。`);
  if (value < min || value > max) {
    throw new Error(`${name}超出允许范围（${min}～${max}）。`);
  }
  return value;
}

export function twoZoneClearing(input: ClearingInput): ClearingResult {
  const { loadA, loadB, capA, bidA, capB, bidB, solarA, lineLimit } = input;
  const netLoadA = Math.max(0, loadA - solarA);
  const surplusSolar = Math.max(0, solarA - loadA);
  const effectiveLoadB = Math.max(0, loadB - Math.min(surplusSolar, lineLimit));
  const usedSolarFlow = loadB - effectiveLoadB;
  const remainingLine = Math.max(0, lineLimit - usedSolarFlow);

  // Dispatch cheaper generator first, respecting transmission limit from A to B.
  const aServesB = bidA <= bidB
    ? Math.min(Math.max(0, capA - netLoadA), effectiveLoadB, remainingLine)
    : 0;
  const bServesA = bidB < bidA
    ? Math.min(Math.max(0, capB - effectiveLoadB), netLoadA, remainingLine)
    : 0;

  let genA = Math.min(capA, netLoadA + aServesB - bServesA);
  let genB = Math.min(capB, effectiveLoadB - aServesB + bServesA);

  // Fallback if one zone cannot cover its own load locally.
  const deficitA = netLoadA - (genA - aServesB + bServesA);
  const deficitB = effectiveLoadB - (genB + aServesB - bServesA);
  let extraFlowAtoB = 0;
  if (deficitB > 0) {
    const canSend = Math.min(deficitB, Math.max(0, capA - genA), Math.max(0, remainingLine - aServesB));
    genA += canSend;
    extraFlowAtoB += canSend;
  }
  if (deficitA > 0) {
    const canSend = Math.min(deficitA, Math.max(0, capB - genB), Math.max(0, remainingLine - bServesA));
    genB += canSend;
    extraFlowAtoB -= canSend;
  }

  const flowAtoB = usedSolarFlow + aServesB - bServesA + extraFlowAtoB;
  const served = solarA - Math.max(0, solarA - loadA - usedSolarFlow) + genA + genB;
  const shortfall = Math.max(0, loadA + loadB - served);
  const feasible = shortfall < 1e-9;
  const congested = Math.abs(Math.abs(flowAtoB) - lineLimit) < 1e-9 && lineLimit >= 0;

  // Marginal prices in the two-zone economic dispatch model.
  const marginalGenA = solarA >= loadA && aServesB === 0 && extraFlowAtoB === 0 && flowAtoB < lineLimit - 1e-9
    ? 0
    : genA < capA - 1e-9
      ? bidA
      : Math.max(bidA, bidB);
  const lmpA = !feasible ? Math.max(bidA, bidB) : marginalGenA;
  const lmpB = !feasible
    ? Math.max(bidA, bidB)
    : congested && flowAtoB > 0
      ? (genB < capB - 1e-9 ? bidB : Math.max(bidA, bidB))
      : genA > 0 && genA < capA - 1e-9 && bidA <= bidB && flowAtoB < lineLimit - 1e-9
        ? bidA
        : genB > 0
          ? bidB
          : lmpA;

  const costA = genA * bidA;
  const costB = genB * bidB;
  return {
    netLoadA,
    genA,
    genB,
    flowAtoB,
    costA,
    costB,
    totalCost: costA + costB,
    lmpA,
    lmpB,
    spread: lmpB - lmpA,
    congested,
    feasible,
    shortfall,
    uniformSettlementB: loadB * lmpB,
  };
}

export function settlementLine(
  h: number,
  k: number,
  qDa: number,
  pDa: number,
  qA: number,
  pRt: number,
): { cContract: number; cDa: number; cRt: number; total: number } {
  const cContract = h * k;
  const cDa = (qDa - h) * pDa;
  const cRt = (qA - qDa) * pRt;
  return { cContract, cDa, cRt, total: cContract + cDa + cRt };
}

export function summarizeSettlement(
  rows: SettlementRow[],
  retailPrice = 450,
): SettlementSummary {
  const evaluated = rows.map((row) => {
    const s = settlementLine(row.h, row.k, row.qDa, row.pDa, row.qA, row.pRt);
    const oracle = settlementLine(row.h, row.k, row.qA, row.pDa, row.qA, row.pRt).total;
    return {
      ...row,
      ...s,
      oracleCost: oracle,
      deviationCost: (row.qA - row.qDa) * (row.pRt - row.pDa),
      absErr: Math.abs(row.qA - row.qDa),
    };
  });
  const totalContract = evaluated.reduce((a, r) => a + r.cContract, 0);
  const totalDa = evaluated.reduce((a, r) => a + r.cDa, 0);
  const totalRt = evaluated.reduce((a, r) => a + r.cRt, 0);
  const totalCost = totalContract + totalDa + totalRt;
  const totalActual = evaluated.reduce((a, r) => a + r.qA, 0);
  const totalOracle = evaluated.reduce((a, r) => a + r.oracleCost, 0);
  const totalDeviation = evaluated.reduce((a, r) => a + r.deviationCost, 0);
  const mae = evaluated.length
    ? evaluated.reduce((a, r) => a + r.absErr, 0) / evaluated.length
    : 0;
  return {
    rows: evaluated,
    totalContract,
    totalDa,
    totalRt,
    totalCost,
    totalActual,
    unitCost: totalActual > 0 ? totalCost / totalActual : 0,
    totalOracle,
    totalDeviation,
    mae,
    simpleRetailMargin: totalActual * retailPrice - totalCost,
  };
}

export const defaultFourHourRows: SettlementRow[] = [
  { label: "03:00", h: 8, k: 350, qDa: 9, pDa: 300, qA: 8, pRt: 260 },
  { label: "12:00", h: 6, k: 340, qDa: 8, pDa: 160, qA: 9, pRt: 90 },
  { label: "18:00", h: 8, k: 350, qDa: 10, pDa: 400, qA: 11, pRt: 700 },
  { label: "21:00", h: 7, k: 380, qDa: 8, pDa: 460, qA: 10, pRt: 500 },
];

export const nyisoObservedRows: SettlementRow[] = [
  { label: "09:00 EST", h: 0, k: 0, qDa: 10, pDa: 36.95, qA: 11, pRt: 38.56 },
  { label: "18:00 EST", h: 0, k: 0, qDa: 10, pDa: 47.18, qA: 11, pRt: 42.54 },
];

export function latestAsOf(records: AsOfRecord[], cutoffMin: number): AsOfResult {
  const eligible = records.filter((r) => r.availableMin <= cutoffMin);
  const blocked = records.filter((r) => r.availableMin > cutoffMin);
  const selected = eligible.length
    ? [...eligible].sort((a, b) => b.availableMin - a.availableMin || b.version - a.version)[0]
    : null;
  return { cutoffMin, eligible, blocked, selected };
}

export function pinballLoss(y: number, q: number, tau: number): number {
  if (!(tau > 0 && tau < 1)) throw new Error("分位点 τ 必须严格位于 (0, 1)。");
  const e = y - q;
  return e >= 0 ? tau * e : (1 - tau) * -e;
}

export function jointTrajectoryStats(mode: "G" | "J"): {
  trajectories: [number, number][];
  probAtLeastOne500: number;
  probBoth500: number;
  probExactlyOne500: number;
} {
  const trajectories: [number, number][] =
    mode === "G"
      ? [
          [100, 100],
          [500, 500],
        ]
      : [
          [100, 500],
          [500, 100],
        ];
  const counts = trajectories.map(([a, b]) => (a === 500 ? 1 : 0) + (b === 500 ? 1 : 0));
  return {
    trajectories,
    probAtLeastOne500: counts.filter((c) => c >= 1).length / trajectories.length,
    probBoth500: counts.filter((c) => c === 2).length / trajectories.length,
    probExactlyOne500: counts.filter((c) => c === 1).length / trajectories.length,
  };
}

export function covarianceGapCase(): {
  jointExpected: number;
  independentExpected: number;
  covContribution: number;
  rows: { name: string; prob: number; load: number; rt: number; gap: number; spread: number; product: number }[];
} {
  const rows = [
    { name: "温和", prob: 0.55, load: 9, rt: 200 },
    { name: "平常", prob: 0.35, load: 10, rt: 450 },
    { name: "高温紧张", prob: 0.1, load: 11, rt: 1000 },
  ].map((s) => {
    const gap = s.load - 10;
    const spread = s.rt - 400;
    return { ...s, gap, spread, product: gap * spread };
  });
  const jointExpected = rows.reduce((a, r) => a + r.prob * r.product, 0);
  const meanGap = rows.reduce((a, r) => a + r.prob * r.gap, 0);
  const meanSpread = rows.reduce((a, r) => a + r.prob * r.spread, 0);
  const independentExpected = meanGap * meanSpread;
  return {
    jointExpected,
    independentExpected,
    covContribution: jointExpected - independentExpected,
    rows,
  };
}

export function tailMean(costs: number[], weights: number[], alpha: number): number {
  if (costs.length !== weights.length || costs.length === 0) {
    throw new Error("成本与权重数组长度必须一致且非空。");
  }
  if (!(alpha > 0 && alpha < 1)) {
    throw new Error("置信水平 α 必须严格位于 (0, 1)。");
  }
  const weightSum = weights.reduce((a, b) => a + b, 0);
  if (weights.some((w) => w < 0) || Math.abs(weightSum - 1) > 1e-6) {
    throw new Error("情景概率必须非负且总和为 1。");
  }
  const pairs = costs.map((cost, i) => ({ cost, weight: weights[i] }));
  pairs.sort((a, b) => b.cost - a.cost);
  let remaining = 1 - alpha;
  let total = 0;
  for (const { cost, weight } of pairs) {
    const take = Math.min(weight, remaining);
    total += take * cost;
    remaining -= take;
    if (remaining <= 1e-12) break;
  }
  return total / (1 - alpha);
}

export function evaluateProcurementRisk(
  weights: [number, number, number],
  alpha: number,
  lambda: number,
  states: [number, number][] = [
    [9, 200],
    [10, 450],
    [11, 1000],
  ],
  h = 8,
  k = 350,
  pDa = 400,
): {
  options: { q: number; costs: number[]; mean: number; cvar: number; objective: number }[];
  bestMeanQ: number;
  bestObjQ: number;
  switchLambda: number;
} {
  const qs = [9, 10, 11];
  const options = qs.map((q) => {
    const costs = states.map(([y, pRt]) => settlementLine(h, k, q, pDa, y, pRt).total);
    const mean = costs.reduce((acc, c, i) => acc + weights[i] * c, 0);
    const cvar = tailMean(costs, weights, alpha);
    return { q, costs, mean, cvar, objective: mean + lambda * cvar };
  });
  const bestMeanQ = options.reduce((a, b) => (b.mean < a.mean ? b : a)).q;
  const bestObjQ = options.reduce((a, b) => (b.objective < a.objective - 1e-9 ? b : a)).q;
  const deltaMean = options[1].mean - options[0].mean;
  const deltaTail = options[0].cvar - options[1].cvar;
  const switchLambda = deltaTail > 1e-9 ? deltaMean / deltaTail : Infinity;
  return { options, bestMeanQ, bestObjQ, switchLambda };
}

export const MILL_DEMAND = [0, 40, 0, 40];
export const MILL_PRICES = [360, 480, 160, 230];
export const MILL_CAP = 80;

export function evaluateMillSchedule(
  schedule: [number, number, number, number],
  startCost: number,
  minUp = 1,
): MillResult {
  let inv = 0;
  let prev = 0;
  let startCount = 0;
  const reasons: string[] = [];
  const hourly = schedule.map((rawOn, t) => {
    const on = rawOn ? 1 : 0;
    inv += 40 * on - MILL_DEMAND[t];
    const invViolation = inv < 0 || inv > MILL_CAP;
    if (inv < 0) reasons.push(`第 ${t + 1} 小时结束缺货（库存 ${inv} t）`);
    if (inv > MILL_CAP) reasons.push(`第 ${t + 1} 小时超库容（库存 ${inv} t > ${MILL_CAP} t）`);
    const startsHere = on > prev;
    let minUpViolation = false;
    if (startsHere) {
      startCount += 1;
      if (t + minUp > 4 || !schedule.slice(t, t + minUp).every((v) => v === 1)) {
        minUpViolation = true;
        reasons.push(`第 ${t + 1} 小时启动不满足最小连续开机 ${minUp} 小时`);
      }
    }
    prev = on;
    return {
      hour: t + 1,
      on,
      price: MILL_PRICES[t],
      demand: MILL_DEMAND[t],
      inventory: inv,
      startsHere,
      invViolation,
      minUpViolation,
    };
  });
  if (inv !== 0) reasons.push(`期末库存为 ${inv} t，未回到约定 0 t`);
  const energyCost = 2 * schedule.reduce((acc, on, t) => acc + (on ? MILL_PRICES[t] : 0), 0);
  const startCostTotal = startCount * startCost;
  return {
    schedule: [...schedule],
    hourly,
    energyCost,
    startCount,
    startCostTotal,
    totalCost: energyCost + startCostTotal,
    feasible: reasons.length === 0,
    endInventory: inv,
    reasons,
  };
}

export function bestMillSchedule(startCost: number, minUp = 1): MillResult {
  let best: MillResult | null = null;
  for (let mask = 0; mask < 16; mask += 1) {
    const sched: [number, number, number, number] = [
      (mask >> 3) & 1,
      (mask >> 2) & 1,
      (mask >> 1) & 1,
      mask & 1,
    ];
    const r = evaluateMillSchedule(sched, startCost, minUp);
    if (r.feasible && (!best || r.totalCost < best.totalCost)) {
      best = r;
    }
  }
  if (!best) throw new Error("当前参数下不存在可行排产方案。");
  return best;
}

export function storageArbitrage(
  etaChg: number,
  etaDis: number,
  pChg: number,
  pDis: number,
  degradation: number,
): {
  roundTrip: number;
  netProfit: number;
  breakEvenDisPrice: number;
  profitable: boolean;
} {
  const roundTrip = etaChg * etaDis;
  if (roundTrip <= 0) throw new Error("往返效率必须大于 0。");
  const netProfit = roundTrip * (pDis - degradation) - pChg;
  const breakEvenDisPrice = pChg / roundTrip + degradation;
  return { roundTrip, netProfit, breakEvenDisPrice, profitable: netProfit > 0 };
}

export function vppComplianceCheck(
  baselineMw: number,
  actualH1Mw: number,
  actualH2Mw: number,
  requiredContinuousMw: number,
): {
  respH1: number;
  respH2: number;
  totalEnergyMwh: number;
  avgMw: number;
  passesAvgOnly: boolean;
  passesContinuous: boolean;
} {
  const respH1 = baselineMw - actualH1Mw;
  const respH2 = baselineMw - actualH2Mw;
  const totalEnergyMwh = respH1 + respH2;
  const avgMw = totalEnergyMwh / 2;
  return {
    respH1,
    respH2,
    totalEnergyMwh,
    avgMw,
    passesAvgOnly: avgMw >= requiredContinuousMw - 1e-9,
    passesContinuous: respH1 >= requiredContinuousMw - 1e-9 && respH2 >= requiredContinuousMw - 1e-9,
  };
}

export function driftDiagnosis(params: {
  windowN: number;
  coveredK: number;
  nominalRate: number;
  scenario: "tail" | "zero" | "shift" | "rule" | "domain";
}): {
  empiricalCoverage: number;
  gap: number;
  alert: boolean;
  cause: string;
  inspectFirst: string;
  firstAction: string;
  avoidAction: string;
} {
  const { windowN, coveredK, nominalRate, scenario } = params;
  if (coveredK > windowN) throw new Error("覆盖条数不能大于窗口样本总数。");
  const empiricalCoverage = windowN > 0 ? coveredK / windowN : 0;
  const gap = empiricalCoverage - nominalRate;
  const alert = Math.abs(gap) >= 0.15;
  const map = {
    zero: {
      cause: "上游采集、时钟、倍率或单位异常",
      inspectFirst: "缺失率、时间戳、同源设备告警",
      firstAction: "立即隔离坏数据，修采集或降级回退基线",
      avoidAction: "绝不用归零坏数据触发模型重训",
    },
    shift: {
      cause: "产线扩建、检修或运行工况水平换挡",
      inspectFirst: "客户与排产切片、历史分位点漂移",
      firstAction: "重组工况特征，先做局部适配验证",
      avoidAction: "直接用全量旧分布覆盖当前新工况",
    },
    tail: {
      cause: "尾部漂移或少见高温/尖峰状态聚集",
      inspectFirst: "分组覆盖率、区间宽度、上尾共同出现频次",
      firstAction: "在有代表性验证样本到达后再做残差重校准",
      avoidAction: "仅凭相关性很强的 20 条样本立即重训基座",
    },
    rule: {
      cause: "市场规则、参考点或费用口径发生切换",
      inspectFirst: "单项清分差额、规则生效日期、主体与单位符号",
      firstAction: "按版本校对账单与规则清单，必要时回滚旧规则",
      avoidAction: "试图靠重训预测模型去修复结算公式错误",
    },
    domain: {
      cause: "新老客户域差异或跨站负迁移",
      inspectFirst: "按客户、站点、电价制度留出验证",
      firstAction: "先独立校准或弱共享，有证据再微调",
      avoidAction: "不加留出检验就把所有客户强行合并训练",
    },
  };
  return {
    empiricalCoverage,
    gap,
    alert,
    ...map[scenario],
  };
}
