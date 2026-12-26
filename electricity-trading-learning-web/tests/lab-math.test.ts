import test from "node:test";
import assert from "node:assert/strict";
import {
  meritOrderClearing,
  twoZoneClearing,
  decomposeMltCurve,
  settlementLine,
  summarizeSettlement,
  defaultFourHourRows,
  nyisoObservedRows,
  latestAsOf,
  pinballLoss,
  jointTrajectoryStats,
  covarianceGapCase,
  tailMean,
  deviationClawbackAmount,
  evaluateProcurementRisk,
  evaluateMillSchedule,
  bestMillSchedule,
  storageArbitrage,
  vppComplianceCheck,
  driftDiagnosis,
  parseNumber,
} from "../src/lab-math";

test("parseNumber validates empty, non-finite, integer and bounds", () => {
  assert.throws(() => parseNumber("  ", "字段", 0, 10));
  assert.throws(() => parseNumber("NaN", "字段", 0, 10));
  assert.throws(() => parseNumber("1.5", "整数", 0, 10, true));
  assert.throws(() => parseNumber("12", "范围", 0, 10));
  assert.equal(parseNumber("7", "整数", 0, 10, true), 7);
});

test("bid-stack merit-order clearing covers peak, midday dip and negative price curtailment", () => {
  const peak = meritOrderClearing({
    demand: 160,
    solarCap: 20,
    solarBid: 0,
    coalBaseCap: 120,
    coalBaseBid: 260,
    coalPeakCap: 80,
    coalPeakBid: 480,
    mustRunMw: 30,
  });
  assert.equal(peak.clearingPrice, 480);
  assert.equal(peak.solarCurtailed, 0);

  const dip = meritOrderClearing({
    demand: 130,
    solarCap: 70,
    solarBid: 0,
    coalBaseCap: 120,
    coalBaseBid: 260,
    coalPeakCap: 80,
    coalPeakBid: 480,
    mustRunMw: 30,
  });
  assert.equal(dip.clearingPrice, 260);

  const neg = meritOrderClearing({
    demand: 95,
    solarCap: 85,
    solarBid: -50,
    coalBaseCap: 120,
    coalBaseBid: 260,
    coalPeakCap: 80,
    coalPeakBid: 480,
    mustRunMw: 30,
  });
  assert.equal(neg.clearingPrice, -50);
  assert.equal(neg.solarCurtailed, 20);
});

test("two-zone exact LP clearing matches Chapter 02, reverse flow and solar curtailment", () => {
  const base = twoZoneClearing({
    loadA: 30, loadB: 80, capA: 100, bidA: 200, capB: 70, bidB: 450, solarA: 0, lineLimit: 40,
  });
  assert.equal(base.genA, 70);
  assert.equal(base.genB, 40);
  assert.equal(base.flowAtoB, 40);
  assert.equal(base.totalCost, 32000);
  assert.equal(base.lmpA, 200);
  assert.equal(base.lmpB, 450);
  assert.equal(base.spread, 250);
  assert.equal(base.congested, true);

  const ex2a = twoZoneClearing({
    loadA: 30, loadB: 80, capA: 100, bidA: 200, capB: 70, bidB: 450, solarA: 0, lineLimit: 35,
  });
  assert.equal(ex2a.genA, 65);
  assert.equal(ex2a.genB, 45);
  assert.equal(ex2a.totalCost, 33250);
  assert.equal(ex2a.lmpA, 200);
  assert.equal(ex2a.lmpB, 450);

  const rev = twoZoneClearing({
    loadA: 30, loadB: 30, capA: 100, bidA: 450, capB: 100, bidB: 200, solarA: 0, lineLimit: 40,
  });
  assert.equal(rev.genA, 0);
  assert.equal(rev.genB, 60);
  assert.equal(rev.flowAtoB, -30);
  assert.equal(rev.totalCost, 12000);
  assert.equal(rev.lmpA, 200);
  assert.equal(rev.lmpB, 200);
  assert.equal(rev.congested, false);

  const curtail = twoZoneClearing({
    loadA: 30, loadB: 80, capA: 100, bidA: 200, capB: 70, bidB: 450, solarA: 80, lineLimit: 40,
  });
  assert.equal(curtail.solarUsed, 70);
  assert.equal(curtail.solarCurtailed, 10);
  assert.equal(curtail.totalCost, 18000);
  assert.equal(curtail.lmpA, 0);
  assert.equal(curtail.lmpB, 450);
});

test("MLT 24h curve decomposition enforces Anhui 50% annual and 80%-120% net contract bands", () => {
  const ok = decomposeMltCurve({
    prevYearDailyMwh: 240,
    annualDailyMwh: 132,
    monthlyDailyMwh: 84,
    actualDailyMwh: 240,
    mechSharePct: 0,
    profile: "tou",
  });
  assert.equal(ok.totalContractMwh, 216);
  assert.ok(Math.abs(ok.netContractRatio - 0.9) < 1e-9);
  assert.equal(ok.extraGuaranteeYuanDaily, 0);
  assert.equal(ok.bandPenaltyYuanDaily, 0);

  const overWithMech = decomposeMltCurve({
    prevYearDailyMwh: 240,
    annualDailyMwh: 132,
    monthlyDailyMwh: 120,
    actualDailyMwh: 240,
    mechSharePct: 20,
    profile: "solar-dip",
  });
  assert.ok(Math.abs(overWithMech.bandPenaltyYuanDaily - 21.6 * 115.32) < 1e-6);
});

test("four-hour settlement, A/B paradox and NYISO match Chapter 04/06/12", () => {
  const s = summarizeSettlement(defaultFourHourRows);
  assert.deepEqual(
    s.rows.map((r) => [r.cContract, r.cDa, r.cRt, r.total]),
    [
      [2800, 300, -260, 2840],
      [2040, 320, 90, 2450],
      [2800, 800, 700, 4300],
      [2660, 460, 1000, 4120],
    ],
  );
  assert.equal(s.totalContract, 10300);
  assert.equal(s.totalDa, 1880);
  assert.equal(s.totalRt, 1530);
  assert.equal(s.totalCost, 13710);
  assert.ok(Math.abs(s.unitCost - 13710 / 38) < 1e-9);
  assert.equal(s.simpleRetailMargin, 3390);
  assert.equal(s.totalOracle, 13360);

  const planA = summarizeSettlement(
    defaultFourHourRows.map((r, i) => ({ ...r, qDa: [8, 9, 10, 10][i] })),
  );
  const planB = summarizeSettlement(
    defaultFourHourRows.map((r, i) => ({ ...r, qDa: [8, 8, 11, 9][i] })),
  );
  assert.equal(planA.totalCost, 13660);
  assert.equal(planA.mae, 0.25);
  assert.equal(planB.totalCost, 13330);
  assert.equal(planB.mae, 0.5);

  const ex4 = settlementLine(6, 340, 9, 160, 9, 90);
  assert.equal(ex4.total, 2520);

  const ny = summarizeSettlement(nyisoObservedRows);
  assert.ok(Math.abs(ny.rows[0].total - 408.06) < 1e-9);
  assert.ok(Math.abs(ny.rows[1].total - 514.34) < 1e-9);
});

test("as-of cutoff blocks late versions under metamorphic mutation", () => {
  const early = { id: "v1", label: "v1", validLabel: "D18", publishedMin: 420, availableMin: 430, version: 1, value: 32 };
  const late = { id: "v2", label: "v2", validLabel: "D18", publishedMin: 565, availableMin: 575, version: 2, value: 36 };
  const mutated = { ...late, value: 99 };
  assert.equal(latestAsOf([early, late], 570).selected?.value, 32);
  assert.equal(latestAsOf([early, mutated], 570).selected?.value, 32);
  assert.equal(latestAsOf([late], 570).selected, null);
  assert.equal(latestAsOf([early, late], 580).selected?.value, 36);
});

test("pinball loss, G/J joint stats and covariance gap match Chapter 07", () => {
  assert.ok(Math.abs(pinballLoss(12, 10, 0.9) - 1.8) < 1e-9);
  assert.ok(Math.abs(pinballLoss(8, 10, 0.9) - 0.2) < 1e-9);
  assert.ok(Math.abs(pinballLoss(8, 10, 0.1) - 1.8) < 1e-9);
  assert.ok(Math.abs(pinballLoss(12, 10, 0.1) - 0.2) < 1e-9);

  const g = jointTrajectoryStats("G");
  const j = jointTrajectoryStats("J");
  assert.equal(g.probAtLeastOne500, 0.5);
  assert.equal(g.probBoth500, 0.5);
  assert.equal(g.probExactlyOne500, 0);
  assert.equal(j.probAtLeastOne500, 1);
  assert.equal(j.probBoth500, 0);
  assert.equal(j.probExactlyOne500, 1);

  const cov = covarianceGapCase();
  assert.ok(Math.abs(cov.jointExpected - 170) < 1e-9);
  assert.ok(Math.abs(cov.independentExpected - 14.625) < 1e-9);
  assert.ok(Math.abs(cov.covContribution - 155.375) < 1e-9);
});

test("CVaR dual switch points, unnormalized weights, clawback, mill, storage, VPP and PSI match Chapters 08-10", () => {
  const r95 = evaluateProcurementRisk([0.55, 0.35, 0.1], 0.95, 0.1);
  assert.equal(r95.bestMeanQ, 9);
  assert.equal(r95.bestObjQ, 11);
  assert.ok(Math.abs(r95.switchLambda - 32.5 / 600) < 1e-9);

  const r80 = evaluateProcurementRisk([0.55, 0.35, 0.1], 0.8, 0.105);
  assert.equal(r80.bestObjQ, 10);
  assert.equal(r80.switchPoints.length, 2);
  assert.ok(Math.abs(r80.switchPoints[0].lambda - 0.1) < 1e-9);
  assert.ok(Math.abs(r80.switchPoints[1].lambda - 32.5 / 300) < 1e-9);
  assert.ok(Math.abs(tailMean([3600, 3550, 4000], [0.55, 0.35, 0.1], 0.8) - 3800) < 1e-9);

  const rUnnorm = evaluateProcurementRisk([0.55, 0.35, 0.2], 0.95, 0.1);
  assert.equal(rUnnorm.wasNormalized, true);
  assert.ok(Math.abs(rUnnorm.normalizedWeights.reduce((a, b) => a + b, 0) - 1) < 1e-9);

  // deviationClawbackAmount(qDa, pDa, y, pRt, toleranceBandPct): Q=7 under-bidding when y=9, P_DA=400, P_RT=200
  assert.ok(Math.abs(deviationClawbackAmount(7, 400, 9, 200, 0.15) - 130) < 1e-9);

  assert.equal(evaluateMillSchedule([0, 0, 1, 1], 80, 1).feasible, false);
  assert.deepEqual(bestMillSchedule(80, 1).schedule, [1, 0, 1, 0]);
  assert.equal(bestMillSchedule(80, 1).totalCost, 1200);
  assert.equal(bestMillSchedule(80, 2).totalCost, 1360);
  assert.equal(bestMillSchedule(250, 1).totalCost, 1530);

  const st1 = storageArbitrage(0.9, 0.9, 180, 450, 50);
  assert.ok(Math.abs(st1.netProfit - 144) < 1e-9);
  const st2 = storageArbitrage(0.9, 0.9, 180, 260, 50);
  assert.ok(Math.abs(st2.netProfit - -9.9) < 1e-9);
  const st3 = storageArbitrage(0.8, 0.8, 180, 400, 50);
  assert.ok(Math.abs(st3.netProfit - 44) < 1e-9);
  assert.ok(Math.abs(st3.breakEvenDisPrice - 331.25) < 1e-9);

  const vpp = vppComplianceCheck(10, 10, 8, 1);
  assert.equal(vpp.passesAvgOnly, true);
  assert.equal(vpp.passesContinuous, false);

  const dr = driftDiagnosis({ windowN: 20, coveredK: 12, nominalRate: 0.8, scenario: "tail" });
  assert.equal(dr.empiricalCoverage, 0.6);
  assert.equal(dr.alert, true);
});
