import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import {
  twoZoneClearing,
  settlementLine,
  summarizeSettlement,
  defaultFourHourRows,
  nyisoObservedRows,
  latestAsOf,
  pinballLoss,
  jointTrajectoryStats,
  covarianceGapCase,
  tailMean,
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

test("two-zone clearing matches Chapter 02 and Exercise 2", () => {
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

  const ex2 = twoZoneClearing({
    loadA: 30, loadB: 80, capA: 100, bidA: 200, capB: 70, bidB: 450, solarA: 0, lineLimit: 35,
  });
  assert.equal(ex2.genA, 65);
  assert.equal(ex2.genB, 45);
  assert.equal(ex2.totalCost, 33250);
  assert.equal(ex2.lmpA, 200);
  assert.equal(ex2.lmpB, 450);

  const solar = twoZoneClearing({
    loadA: 100, loadB: 0, capA: 80, bidA: 200, capB: 60, bidB: 450, solarA: 30, lineLimit: 40,
  });
  assert.equal(solar.genA, 70);
  assert.equal(solar.genB, 0);
  assert.equal(solar.lmpA, 200);
});

test("four-hour settlement, A/B paradox, Exercise 3 and NYISO match Chapter 03/05/11", () => {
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

  const ex3 = settlementLine(6, 340, 9, 160, 9, 90);
  assert.equal(ex3.total, 2520);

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

test("pinball loss, G/J joint stats and covariance gap match Chapter 06", () => {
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

test("CVaR, mill scheduling, storage, VPP and drift triage match Chapter 07/08/11", () => {
  const r = evaluateProcurementRisk([0.55, 0.35, 0.1], 0.95, 0.1);
  assert.equal(r.bestMeanQ, 9);
  assert.equal(r.bestObjQ, 11);
  assert.ok(Math.abs(r.options[0].mean - 3557.5) < 1e-9);
  assert.ok(Math.abs(r.options[1].mean - 3590.0) < 1e-9);
  assert.ok(Math.abs(r.options[2].mean - 3622.5) < 1e-9);
  assert.deepEqual(r.options.map((o) => o.cvar), [5200, 4600, 4000]);
  assert.ok(Math.abs(r.switchLambda - 32.5 / 600) < 1e-9);
  assert.ok(Math.abs(tailMean([3200, 3650, 5200], [0.55, 0.35, 0.1], 0.8) - 4425) < 1e-9);
  assert.equal(evaluateProcurementRisk([0.55, 0.35, 0.1], 0.95, 0.05).bestObjQ, 9);

  assert.equal(evaluateMillSchedule([0, 0, 1, 1], 80, 1).feasible, false);
  const m1 = bestMillSchedule(80, 1);
  assert.equal(m1.totalCost, 1200);
  assert.deepEqual(m1.schedule, [1, 0, 1, 0]);
  const m2 = bestMillSchedule(80, 2);
  assert.equal(m2.totalCost, 1360);
  assert.deepEqual(m2.schedule, [0, 1, 1, 0]);
  const m3 = bestMillSchedule(250, 1);
  assert.equal(m3.totalCost, 1530);
  assert.deepEqual(m3.schedule, [0, 1, 1, 0]);

  const st1 = storageArbitrage(0.9, 0.9, 180, 450, 50);
  assert.ok(Math.abs(st1.roundTrip - 0.81) < 1e-9);
  assert.ok(Math.abs(st1.netProfit - 144) < 1e-9);
  assert.ok(Math.abs(st1.breakEvenDisPrice - (180 / 0.81 + 50)) < 1e-9);
  const st2 = storageArbitrage(0.9, 0.9, 180, 260, 50);
  assert.ok(Math.abs(st2.netProfit - -9.9) < 1e-9);

  const vpp = vppComplianceCheck(10, 10, 8, 1);
  assert.equal(vpp.passesAvgOnly, true);
  assert.equal(vpp.passesContinuous, false);

  const dr = driftDiagnosis({ windowN: 20, coveredK: 12, nominalRate: 0.8, scenario: "tail" });
  assert.equal(dr.empiricalCoverage, 0.6);
  assert.equal(dr.alert, true);
});

test("Chapter 11 Python reference script runs cleanly and matches expected output", () => {
  const scriptPath = fileURLToPath(new URL("../public/downloads/power_market_lab.py", import.meta.url));
  const res = spawnSync("python", [scriptPath], { encoding: "utf8" });
  if (res.error) {
    assert.fail(`Python unavailable to cross-check lab script: ${res.error.message}`);
  }
  assert.equal(res.status, 0, res.stderr);
  assert.match(res.stdout, /Four-hour settlement:\s*13710/);
  assert.match(res.stdout, /Oracle\/forecast A\/forecast B:\s*13360 13660 13330/);
  assert.match(res.stdout, /\(1200, \(1, 0, 1, 0\)\)/);
  assert.match(res.stdout, /All checks passed\./);
});
