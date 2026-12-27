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
  solarUsed: number;
  solarCurtailed: number;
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

export interface BidStackInput {
  demand: number;
  solarCap: number;
  solarBid: number;
  coalBaseCap: number;
  coalBaseBid: number;
  coalPeakCap: number;
  coalPeakBid: number;
  mustRunMw: number;
}

export interface BidStackSegment {
  id: string;
  label: string;
  cap: number;
  bid: number;
  dispatched: number;
  cumStart: number;
  cumEnd: number;
  isMustRun: boolean;
  isMarginal: boolean;
}

export interface BidStackResult {
  segments: BidStackSegment[];
  clearingPrice: number;
  marginalUnit: string;
  totalDispatched: number;
  totalFuelCost: number;
  totalSettlementPay: number;
  inframarginalSurplus: number;
  solarCurtailed: number;
  netLoad: number;
  feasible: boolean;
  shortfall: number;
  negativePrice: boolean;
}

export type CurveProfileKind = "flat" | "tou" | "solar-dip";

export interface CurveDecompInput {
  prevYearDailyMwh: number;
  annualDailyMwh: number;
  monthlyDailyMwh: number;
  actualDailyMwh: number;
  mechSharePct: number;
  profile: CurveProfileKind;
}

export interface CurveDecompHour {
  hour: number;
  label: string;
  hContract: number;
  qActual: number;
  spotExposure: number;
  period: "谷" | "平" | "峰";
}

export interface CurveDecompResult {
  hourly: CurveDecompHour[];
  totalContractMwh: number;
  annualShareOfPrev: number;
  passesAnnual50: boolean;
  annualDeficitMwh: number;
  extraGuaranteeYuanDaily: number;
  extraGuaranteeYuanYearly: number;
  marketBaseMwh: number;
  netContractRatio: number;
  passesBand80to120: boolean;
  bandDeviationMwh: number;
  bandPenaltyRatePerMwh: number;
  bandPenaltyYuanDaily: number;
  maxAbsHourlyExposure: number;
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

export interface RiskSwitchPoint {
  fromQ: number;
  toQ: number;
  lambda: number;
}

export interface ProcurementOptionResult {
  q: number;
  costs: number[];
  clawbacks: number[];
  mean: number;
  cvar: number;
  objective: number;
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

interface TwoZoneDispatchOpt {
  feasible: boolean;
  totalCost: number;
  genA: number;
  genB: number;
  solarUsed: number;
  flowAtoB: number;
  shortfall: number;
}

/**
 * Exact closed-form 2-node LP solver for economic dispatch with 0-cost solar in Zone A
 * and bidirectional transmission limit -lineLimit <= flowAtoB <= lineLimit.
 */
export function solveTwoZoneDispatchLP(
  loadA: number,
  loadB: number,
  params: Omit<ClearingInput, "loadA" | "loadB">,
): TwoZoneDispatchOpt {
  const { capA, bidA, capB, bidB, solarA, lineLimit } = params;
  const fMax = Math.max(0, lineLimit);
  const supplyA = Math.max(0, capA) + Math.max(0, solarA);
  const supplyB = Math.max(0, capB);
  const totalDemand = loadA + loadB;

  const gbMin = Math.max(0, loadB - fMax, totalDemand - supplyA);
  const gbMax = Math.min(supplyB, loadB + fMax, totalDemand);

  if (gbMin > gbMax + 1e-11) {
    // Max-flow min-cut across {source -> A,B -> sink} gives exact maximum servable load.
    const maxServed = Math.min(
      totalDemand,
      supplyA + supplyB,
      supplyA + fMax + loadB,
      loadA + fMax + supplyB,
    );
    const shortfall = Math.max(0, totalDemand - maxServed);
    // Best-effort physical dispatch for display when infeasible.
    const solarLocal = Math.min(solarA, loadA);
    const remLoadA = loadA - solarLocal;
    const genALocal = Math.min(capA, remLoadA);
    const genBLocal = Math.min(capB, loadB);
    const spareA = Math.max(0, supplyA - loadA);
    const spareB = Math.max(0, supplyB - loadB);
    const flow =
      loadB > genBLocal
        ? Math.min(fMax, spareA, loadB - genBLocal)
        : -Math.min(fMax, spareB, Math.max(0, loadA - (solarLocal + genALocal)));
    const usedFromA = Math.min(supplyA, loadA + Math.max(0, flow));
    const solarUsed = Math.min(solarA, usedFromA);
    const genA = Math.max(0, usedFromA - solarUsed);
    const genB = Math.min(supplyB, Math.max(0, loadB - flow));
    return {
      feasible: false,
      totalCost: genA * bidA + genB * bidB,
      genA,
      genB,
      solarUsed,
      flowAtoB: flow,
      shortfall,
    };
  }

  // Piecewise-linear convex objective over g_B in [gbMin, gbMax]:
  // J(g_B) = bidB * g_B + bidA * max(0, K - g_B), where K = loadA + loadB - solarA.
  const kink = totalDemand - solarA;
  const candidates = [gbMin, gbMax];
  if (kink > gbMin + 1e-12 && kink < gbMax - 1e-12) {
    candidates.push(kink);
  }
  // Also include local-balance point g_B = loadB (flow = 0) if inside [gbMin, gbMax]
  // so equal-bid ties naturally minimize unnecessary cross-zone flow.
  const localBal = Math.min(gbMax, Math.max(gbMin, loadB));
  candidates.push(localBal);

  const evalCost = (gb: number) => bidB * gb + bidA * Math.max(0, kink - gb);
  let bestGb = candidates[0];
  let bestCost = evalCost(bestGb);
  for (const gb of candidates.slice(1)) {
    const c = evalCost(gb);
    if (
      c < bestCost - 1e-11 ||
      (Math.abs(c - bestCost) <= 1e-11 && Math.abs(loadB - gb) < Math.abs(loadB - bestGb) - 1e-11)
    ) {
      bestCost = c;
      bestGb = gb;
    }
  }

  const genB = bestGb;
  const flowAtoB = loadB - genB;
  const reqA = loadA + flowAtoB;
  const solarUsed = Math.min(solarA, Math.max(0, reqA));
  const genA = Math.max(0, reqA - solarUsed);

  return {
    feasible: true,
    totalCost: genA * bidA + genB * bidB,
    genA,
    genB,
    solarUsed,
    flowAtoB,
    shortfall: 0,
  };
}

export function twoZoneClearing(input: ClearingInput): ClearingResult {
  const { loadA, loadB, capA, bidA, capB, bidB, solarA, lineLimit } = input;
  const params = { capA, bidA, capB, bidB, solarA, lineLimit };
  const base = solveTwoZoneDispatchLP(loadA, loadB, params);
  const netLoadA = Math.max(0, loadA - solarA);

  let lmpA: number;
  let lmpB: number;
  const eps = 1e-4;

  if (!base.feasible) {
    const capPrice = Math.max(bidA, bidB);
    lmpA = capPrice;
    lmpB = capPrice;
  } else {
    const plusA = solveTwoZoneDispatchLP(loadA + eps, loadB, params);
    if (plusA.feasible) {
      lmpA = (plusA.totalCost - base.totalCost) / eps;
    } else if (loadA >= eps) {
      const minusA = solveTwoZoneDispatchLP(loadA - eps, loadB, params);
      lmpA = minusA.feasible ? (base.totalCost - minusA.totalCost) / eps : Math.max(bidA, bidB);
    } else {
      lmpA = Math.max(bidA, bidB);
    }

    const plusB = solveTwoZoneDispatchLP(loadA, loadB + eps, params);
    if (plusB.feasible) {
      lmpB = (plusB.totalCost - base.totalCost) / eps;
    } else if (loadB >= eps) {
      const minusB = solveTwoZoneDispatchLP(loadA, loadB - eps, params);
      lmpB = minusB.feasible ? (base.totalCost - minusB.totalCost) / eps : Math.max(bidA, bidB);
    } else {
      lmpB = Math.max(bidA, bidB);
    }
  }

  // Snap clean floating-point derivatives (e.g. 199.999999999943 -> 200).
  const snap = (v: number) => (Math.abs(v - Math.round(v)) < 1e-6 ? Math.round(v) : Number(v.toFixed(6)));
  lmpA = snap(lmpA);
  lmpB = snap(lmpB);
  const spread = snap(lmpB - lmpA);
  const atLineCap = lineLimit === 0 ? Math.abs(spread) > 1e-6 : Math.abs(Math.abs(base.flowAtoB) - lineLimit) < 1e-6;
  const congested = base.feasible && (Math.abs(spread) > 1e-6 || atLineCap);

  const costA = base.genA * bidA;
  const costB = base.genB * bidB;
  return {
    netLoadA,
    solarUsed: base.solarUsed,
    solarCurtailed: Math.max(0, solarA - base.solarUsed),
    genA: base.genA,
    genB: base.genB,
    flowAtoB: base.flowAtoB,
    costA,
    costB,
    totalCost: costA + costB,
    lmpA,
    lmpB,
    spread,
    congested,
    feasible: base.feasible,
    shortfall: base.shortfall,
    uniformSettlementB: loadB * lmpB,
  };
}

/**
 * Single-bus generator stepwise merit-order clearing with thermal must-run floor
 * and zero/negative renewable floor bids.
 */
export function meritOrderClearing(input: BidStackInput): BidStackResult {
  const {
    demand,
    solarCap,
    solarBid,
    coalBaseCap,
    coalBaseBid,
    coalPeakCap,
    coalPeakBid,
    mustRunMw,
  } = input;

  const mustRunCap = Math.min(Math.max(0, mustRunMw), Math.max(0, coalBaseCap));
  const flexBaseCap = Math.max(0, coalBaseCap - mustRunCap);

  const rawBlocks: { id: string; label: string; cap: number; bid: number; isMustRun: boolean }[] = [];
  if (mustRunCap > 0) {
    rawBlocks.push({
      id: "must-run",
      label: "火电最小技术出力（刚性底荷）",
      cap: mustRunCap,
      bid: coalBaseBid,
      isMustRun: true,
    });
  }
  const marketBlocks = [
    { id: "solar", label: "新能源场站（光伏/风电）", cap: Math.max(0, solarCap), bid: solarBid, isMustRun: false },
    { id: "coal-base", label: "基荷煤电可调段", cap: flexBaseCap, bid: coalBaseBid, isMustRun: false },
    { id: "coal-peak", label: "调峰火电/燃气段", cap: Math.max(0, coalPeakCap), bid: coalPeakBid, isMustRun: false },
  ]
    .filter((b) => b.cap > 1e-9)
    .sort((a, b) => a.bid - b.bid);

  const ordered = [...rawBlocks, ...marketBlocks];
  let rem = Math.max(0, demand);
  let cum = 0;
  let clearingPrice = ordered.length ? ordered[0].bid : 0;
  let marginalUnit = "无可用机组";

  const segments: BidStackSegment[] = ordered.map((blk) => {
    const dispatched = Math.min(blk.cap, rem);
    rem = Math.max(0, rem - dispatched);
    const cumStart = cum;
    cum += blk.cap;
    return {
      ...blk,
      dispatched,
      cumStart,
      cumEnd: cum,
      isMarginal: false,
    };
  });

  // Identify marginal segment: the highest-priority segment that still serves positive load
  // and either has headroom (dispatched < cap) or is the last dispatched unit.
  let marginalIdx = -1;
  for (let i = 0; i < segments.length; i += 1) {
    if (segments[i].dispatched > 1e-9) {
      marginalIdx = i;
      if (segments[i].dispatched < segments[i].cap - 1e-9 && !segments[i].isMustRun) {
        break;
      }
    }
  }
  // If demand <= mustRunCap (all demand swallowed by inflexible must-run), the lowest flexible bid sets clearing floor.
  if (marginalIdx === 0 && segments[0]?.isMustRun && demand <= mustRunCap + 1e-9) {
    const firstFlex = segments.findIndex((s) => !s.isMustRun);
    if (firstFlex >= 0) {
      marginalIdx = firstFlex;
    }
  }
  if (marginalIdx >= 0) {
    segments[marginalIdx].isMarginal = true;
    clearingPrice = segments[marginalIdx].bid;
    marginalUnit = segments[marginalIdx].label;
  }

  const totalDispatched = segments.reduce((a, s) => a + s.dispatched, 0);
  const shortfall = Math.max(0, demand - totalDispatched);
  const feasible = shortfall < 1e-9;
  if (!feasible && segments.length > 0) {
    clearingPrice = Math.max(...segments.map((s) => s.bid));
    marginalUnit = "全网满发（触及报价上限）";
  }

  const totalFuelCost = segments.reduce((a, s) => a + s.dispatched * s.bid, 0);
  const totalSettlementPay = totalDispatched * clearingPrice;
  const solarSeg = segments.find((s) => s.id === "solar");
  const solarUsed = solarSeg?.dispatched ?? 0;

  return {
    segments,
    clearingPrice,
    marginalUnit,
    totalDispatched,
    totalFuelCost,
    totalSettlementPay,
    inframarginalSurplus: totalSettlementPay - totalFuelCost,
    solarCurtailed: Math.max(0, solarCap - solarUsed),
    netLoad: Math.max(0, demand - solarCap),
    feasible,
    shortfall,
    negativePrice: clearingPrice < 0,
  };
}

// 安徽省 2026 年 12 月代理购电表，小时起点。合同权重不另设尖峰。
const ANHUI_PERIODS_24H = Array.from({length:24}, (_,h): "峰"|"平"|"谷" =>
  h >= 15 && h < 23 ? "峰" : (h < 6 || h === 23 || h === 12 || h === 13) ? "谷" : "平");

export function decemberBill(hours: number[]) {
  if (hours.length !== 744 || hours.some(x => !Number.isFinite(x) || x < 0)) throw new Error("需要 744 格非负小时电量");
  const energy = [0,0,0,0];
  hours.forEach((value,i)=>{
    const h=i%24;
    const band = i>=14*24 && (h===19 || h===20) ? 0 : {"峰":1,"平":2,"谷":3}[ANHUI_PERIODS_24H[h]];
    energy[band]+=value;
  });
  return {energy,yuan:energy.reduce((v,e,i)=>v+e*[1207.2,1027.8,617.5,316.7][i],0)};
}

export function retailCap(rows: [number,number,number][], fee:number, benchmark:number) {
  const volume=rows.reduce((s,[q])=>s+q,0);
  if (!(volume>0) || rows.some(r=>r[0]<0 || !r.every(Number.isFinite)) || ![fee,benchmark].every(Number.isFinite))
    throw new Error("请检查分时量价与费用，总量必须大于零");
  return rows.reduce((s,[q,p,a])=>s+q*(.8*p+.2*a),0)/volume + fee + .016*benchmark;
}

export function contractPosition(trades: [number,number][]) {
  const volume=trades.reduce((s,[q])=>s+q,0);
  const cash=trades.reduce((s,[q,k])=>s+q*k,0);
  return {volume,cash,price:Math.abs(volume)<1e-10?null:cash/volume};
}

const CEMENT_ACTUAL_WEIGHTS_24H = [
  0.84, 0.82, 0.82, 0.80, 0.82, 0.86,
  0.96, 1.04, 1.12, 1.14, 1.10, 1.02,
  0.92, 0.90, 1.04, 1.08, 1.16, 1.22,
  1.20, 1.14, 1.08, 1.02, 0.96, 0.94,
];

function normalizedWeights(raw: number[]): number[] {
  const s = raw.reduce((a, b) => a + b, 0);
  return raw.map((v) => v / s);
}

/**
 * 24-hour Mid-Long-Term (MLT) contract curve decomposition & Anhui 2027 52号文
 * 50% annual baseline + 80%~120% net trading band compliance calculator.
 */
export function decomposeMltCurve(input: CurveDecompInput): CurveDecompResult {
  const {
    prevYearDailyMwh,
    annualDailyMwh,
    monthlyDailyMwh,
    actualDailyMwh,
    mechSharePct,
    profile,
  } = input;

  const totalContractMwh = annualDailyMwh + monthlyDailyMwh;
  const rawContractWeights = ANHUI_PERIODS_24H.map((p, h) => {
    if (profile === "flat") return 1;
    if (profile === "tou") return p === "峰" ? 1.28 : p === "平" ? 1.0 : 0.72;
    // solar-dip: deeper midday hollow (11:00-15:00) to leave room for cheap spot solar
    if (h >= 11 && h <= 14) return 0.52;
    return p === "峰" ? 1.25 : p === "平" ? 1.02 : 0.85;
  });
  const wContract = normalizedWeights(rawContractWeights);
  const wActual = normalizedWeights(CEMENT_ACTUAL_WEIGHTS_24H);

  const hourly: CurveDecompHour[] = Array.from({ length: 24 }, (_, h) => {
    const hContract = totalContractMwh * wContract[h];
    const qActual = actualDailyMwh * wActual[h];
    return {
      hour: h,
      label: `${String(h).padStart(2, "0")}:00`,
      hContract,
      qActual,
      spotExposure: qActual - hContract,
      period: ANHUI_PERIODS_24H[h],
    };
  });

  const annualShareOfPrev = prevYearDailyMwh > 0 ? annualDailyMwh / prevYearDailyMwh : 1;
  const minAnnualReq = 0.5 * prevYearDailyMwh;
  const annualDeficitMwh = Math.max(0, minAnnualReq - annualDailyMwh);
  const passesAnnual50 = annualDeficitMwh <= 1e-9;
  // 0.05 元/kWh = 50 元/MWh performance guarantee add-on on annual deficit
  const extraGuaranteeYuanDaily = annualDeficitMwh * 50;
  const extraGuaranteeYuanYearly = extraGuaranteeYuanDaily * 365;

  const mechRatio = Math.max(0, Math.min(0.9, mechSharePct / 100));
  const marketBaseMwh = Math.max(1e-6, actualDailyMwh * (1 - mechRatio));
  const netContractRatio = totalContractMwh / marketBaseMwh;
  const lowerBound = 0.8 * marketBaseMwh;
  const upperBound = 1.2 * marketBaseMwh;
  const bandDeviationMwh =
    totalContractMwh < lowerBound - 1e-9
      ? lowerBound - totalContractMwh
      : totalContractMwh > upperBound + 1e-9
        ? totalContractMwh - upperBound
        : 0;
  const passesBand80to120 = bandDeviationMwh <= 1e-9;
  // 皖能源电力〔2026〕52号：燃煤基准价 0.3844 元/kWh × 30% = 0.11532 元/kWh = 115.32 元/MWh
  const bandPenaltyRatePerMwh = 115.32;
  const bandPenaltyYuanDaily = bandDeviationMwh * bandPenaltyRatePerMwh;
  const maxAbsHourlyExposure = Math.max(...hourly.map((x) => Math.abs(x.spotExposure)));

  return {
    hourly,
    totalContractMwh,
    annualShareOfPrev,
    passesAnnual50,
    annualDeficitMwh,
    extraGuaranteeYuanDaily,
    extraGuaranteeYuanYearly,
    marketBaseMwh,
    netContractRatio,
    passesBand80to120,
    bandDeviationMwh,
    bandPenaltyRatePerMwh,
    bandPenaltyYuanDaily,
    maxAbsHourlyExposure,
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
  const eligible = records.filter((r) => r.publishedMin <= r.availableMin && r.availableMin <= cutoffMin);
  const blocked = records.filter((r) => r.publishedMin > r.availableMin || r.availableMin > cutoffMin);
  const selected = eligible.length
    ? [...eligible].sort((a, b) => b.version - a.version || b.availableMin - a.availableMin)[0]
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
  fixedAnchorBase: number;
  oracleExpectedBase: number;
  rtExpectedPayment: number;
  totalExpectedBill: number;
  jointExpected: number;
  independentExpected: number;
  covContribution: number;
  rows: {
    name: string;
    prob: number;
    load: number;
    rt: number;
    oracleBill: number;
    gap: number;
    spread: number;
    product: number;
  }[];
} {
  const rows = [
    { name: "温和", prob: 0.55, load: 9, rt: 200 },
    { name: "平常", prob: 0.35, load: 10, rt: 450 },
    { name: "高温紧张", prob: 0.1, load: 11, rt: 1000 },
  ].map((s) => {
    const gap = s.load - 10;
    const spread = s.rt - 400;
    const oracleBill = 2800 + (s.load - 8) * 400;
    return { ...s, oracleBill, gap, spread, product: gap * spread };
  });
  const fixedAnchorBase = 2800 + (10 - 8) * 400; // 3,600 元
  const oracleExpectedBase = rows.reduce((a, r) => a + r.prob * r.oracleBill, 0); // 3,420 元
  const rtExpectedPayment = rows.reduce((a, r) => a + r.prob * r.gap * r.rt, 0); // -10 元
  const jointExpected = rows.reduce((a, r) => a + r.prob * r.product, 0); // +170 元
  const meanGap = rows.reduce((a, r) => a + r.prob * r.gap, 0);
  const meanSpread = rows.reduce((a, r) => a + r.prob * r.spread, 0);
  const independentExpected = meanGap * meanSpread; // 14.625 元
  return {
    fixedAnchorBase,
    oracleExpectedBase,
    rtExpectedPayment,
    totalExpectedBill: fixedAnchorBase + rtExpectedPayment, // 3,590 === 3,420 + 170
    jointExpected,
    independentExpected,
    covContribution: jointExpected - independentExpected, // 155.375 元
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

/**
 * Computes exact lower-envelope switch points for min_i (mean_i + lambda * cvar_i) on lambda >= 0.
 */
function computeEnvelopeSwitchPoints(
  options: { q: number; mean: number; cvar: number }[],
): RiskSwitchPoint[] {
  const switches: RiskSwitchPoint[] = [];
  const bestAt = (lam: number) =>
    options.reduce((best, cur) => {
      const vBest = best.mean + lam * best.cvar;
      const vCur = cur.mean + lam * cur.cvar;
      if (vCur < vBest - 1e-10) return cur;
      if (Math.abs(vCur - vBest) <= 1e-10 && cur.cvar < best.cvar) return cur;
      return best;
    });

  let current = bestAt(0);
  let cursor = 0;
  for (let guard = 0; guard < options.length + 2; guard += 1) {
    let nextLam = Infinity;
    let nextOpt: { q: number; mean: number; cvar: number } | null = null;
    for (const cand of options) {
      if (cand.q === current.q || cand.cvar >= current.cvar - 1e-10) continue;
      const lam = (cand.mean - current.mean) / (current.cvar - cand.cvar);
      if (lam > cursor + 1e-10) {
        if (lam < nextLam - 1e-10 || (Math.abs(lam - nextLam) <= 1e-10 && cand.cvar < (nextOpt?.cvar ?? Infinity))) {
          nextLam = lam;
          nextOpt = cand;
        }
      }
    }
    if (!nextOpt || !Number.isFinite(nextLam)) break;
    switches.push({ fromQ: current.q, toQ: nextOpt.q, lambda: nextLam });
    current = nextOpt;
    cursor = nextLam;
  }
  return switches;
}

/**
 * Day-ahead deviation excess-profit clawback (教学映射安徽用户侧日前申报偏差收益回收机制):
 * If |qDa - y| > toleranceBand * y AND rawCost < oracleCost (speculative gain from misreporting),
 * claw back the portion of speculative gain outside the tolerance band. Losses are never subsidized.
 */
export function deviationClawbackAmount(
  qDa: number,
  pDa: number,
  y: number,
  pRt: number,
  toleranceBandPct = 0.15,
): number {
  const band = Math.max(0, toleranceBandPct) * y;
  const absDev = Math.abs(qDa - y);
  if (absDev <= band + 1e-12) return 0;
  // Relative to truthful reporting qDa = y, cost diff is (y - qDa) * (pRt - pDa).
  // Profit occurs when (y - qDa) * (pRt - pDa) < 0, i.e. profit = (qDa - y) * (pRt - pDa) > 0.
  const unitArbitrage = qDa < y ? pDa - pRt : pRt - pDa;
  if (unitArbitrage <= 0) return 0;
  const excessMwh = absDev - band;
  return excessMwh * unitArbitrage;
}

// In the daily variant a bad hour offsets a good one before truncation.
export function recoveryTotal(rows:{q:number;y:number;spread:number}[],daily:boolean,band=.15){
 if(!(band>=0 && band<1))throw new RangeError("容忍比例必须在 [0,1) 内");
 const signed=rows.map(({q,y,spread})=>Math.sign(q-y)*Math.max(0,Math.abs(q-y)-y*band)*spread);
 return Math.max(0,signed.reduce((s,x)=>s+(daily?x:Math.max(0,x)),0));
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
  optionsCfg?: {
    candidateQs?: number[];
    enableClawback?: boolean;
    clawbackBandPct?: number;
  },
): {
  options: ProcurementOptionResult[];
  bestMeanQ: number;
  bestObjQ: number;
  switchLambda: number;
  switchPoints: RiskSwitchPoint[];
  rawWeightSum: number;
  normalizedWeights: [number, number, number];
  wasNormalized: boolean;
} {
  if (weights.some((w) => w < 0)) {
    throw new Error("情景概率不能为负数。");
  }
  const rawWeightSum = weights[0] + weights[1] + weights[2];
  if (rawWeightSum <= 1e-12) {
    throw new Error("三个情景概率之和必须大于 0。");
  }
  const wasNormalized = Math.abs(rawWeightSum - 1) > 1e-6;
  const normWeights: [number, number, number] = wasNormalized
    ? [weights[0] / rawWeightSum, weights[1] / rawWeightSum, weights[2] / rawWeightSum]
    : [weights[0], weights[1], weights[2]];

  const qs = optionsCfg?.candidateQs ?? [9, 10, 11];
  const useClawback = Boolean(optionsCfg?.enableClawback);
  const bandPct = optionsCfg?.clawbackBandPct ?? 0.15;

  const options: ProcurementOptionResult[] = qs.map((q) => {
    const clawbacks = states.map(([y, pRt]) =>
      useClawback ? deviationClawbackAmount(q, pDa, y, pRt, bandPct) : 0,
    );
    const costs = states.map(
      ([y, pRt], idx) => settlementLine(h, k, q, pDa, y, pRt).total + clawbacks[idx],
    );
    const mean = costs.reduce((acc, c, i) => acc + normWeights[i] * c, 0);
    const cvar = tailMean(costs, normWeights, alpha);
    return { q, costs, clawbacks, mean, cvar, objective: mean + lambda * cvar };
  });

  const bestMeanQ = options.reduce((a, b) => (b.mean < a.mean - 1e-9 ? b : a)).q;
  const bestObjQ = options.reduce((a, b) => (b.objective < a.objective - 1e-9 ? b : a)).q;
  const switchPoints = computeEnvelopeSwitchPoints(options);
  // Keep switchLambda backwards-compatible: first envelope transition (or 9->10 slope ratio if none).
  const opt9 = options.find((o) => o.q === 9) ?? options[0];
  const opt10 = options.find((o) => o.q === 10) ?? options[Math.min(1, options.length - 1)];
  const deltaMean = opt10.mean - opt9.mean;
  const deltaTail = opt9.cvar - opt10.cvar;
  const fallbackSwitch = deltaTail > 1e-9 ? deltaMean / deltaTail : Infinity;
  const switchLambda = switchPoints[0]?.lambda ?? fallbackSwitch;

  return {
    options,
    bestMeanQ,
    bestObjQ,
    switchLambda,
    switchPoints,
    rawWeightSum,
    normalizedWeights: normWeights,
    wasNormalized,
  };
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
