import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as m from "../src/lab-math";
const examples = JSON.parse(
  readFileSync(
    new URL(
      "../public/downloads/industrial_trading_pipeline/examples.json",
      import.meta.url,
    ),
    "utf8",
  ),
);
test("winter metering, cap and contract cash are calculated from period data", () => {
  const bill = m.decemberBill(Array(744).fill(10));
  assert.deepEqual(bill.energy, [340, 2140, 2170, 2790]);
  assert.equal(bill.yuan, 4833508);
  assert.throws(() => m.decemberBill([10]));
  const { rows, fee, benchmark, cap } = examples.retail;
  assert.ok(Math.abs(m.retailCap(rows, fee, benchmark) - cap) < 1e-8);
  assert.equal(
    m.retailCap(
      [
        [1, 300, 400],
        [3, 400, 400],
      ],
      5,
      400,
    ),
    391.4,
  );
  assert.throws(() => m.retailCap([], 5, 400));
  assert.equal(
    m.contractPosition([
      [10, 350],
      [-10, 380],
    ]).cash,
    -300,
  );
  assert.equal(
    m.contractPosition([
      [10, 350],
      [-10, 380],
    ]).price,
    null,
  );
});
test("curve uses winter periods and actual exposures, not a synthetic sign reversal", () => {
  const d = m.decomposeMltCurve(examples.curve.input);
  assert.deepEqual(
    d.hourly.filter((x) => x.period === "峰").map((x) => x.hour),
    [15, 16, 17, 18, 19, 20, 21, 22],
  );
  assert.deepEqual(
    [12, 18].map((h) => Number(d.hourly[h].hContract.toFixed(4))),
    examples.curve.expected,
  );
});
test("fractional bids improve the discrete optimum only when permitted", () => {
  const a = examples.risk;
  const r = m.evaluateProcurementRisk(
    a.prob,
    a.alpha,
    a.lambda,
    undefined,
    8,
    350,
    400,
    { candidateQs: [9, 10, 10.8, 11] },
  );
  assert.equal(r.bestObjQ, 10.8);
  assert.ok(Math.abs(r.options[2].objective - a.continuous) < 1e-7);
  assert.ok(Math.abs(m.deviationClawbackAmount(7, 400, 9, 200) - 130) < 1e-8);
  const allowed = Array.from({ length: 16 }, (_, i) =>
    m.evaluateMillSchedule(
      [...i.toString(2).padStart(4, "0")].map(Number) as [
        number,
        number,
        number,
        number,
      ],
      80,
    ),
  ).filter((x) => x.feasible);
  assert.equal(allowed.length, 5);
});

test("a retransmitted old forecast cannot displace a newer visible version", () => {
  const newest = {
    id: "v2",
    label: "v2",
    validLabel: "D18",
    publishedMin: 565,
    availableMin: 568,
    version: 2,
    value: 36,
  };
  const old = { ...newest, id: "v1", version: 1, availableMin: 569, value: 32 };
  assert.equal(m.latestAsOf([old, newest], 570).selected?.value, 36);
  assert.equal(
    m.latestAsOf([{ ...newest, publishedMin: 571 }], 570).selected,
    null,
  );
});
test("signed daily recovery and hourly truncation have different results", () => {
  const rows = [
    { q: 7, y: 9, spread: -200 },
    { q: 7, y: 9, spread: 200 },
  ];
  assert.ok(Math.abs(m.recoveryTotal(rows, false) - 130) < 1e-8);
  assert.equal(m.recoveryTotal(rows, true), 0);
});

test("A-B reverses at 370 while the metered-volume comparison stays fixed", () => {
  for (const pRt of [300, 370, 700]) {
    const run = (q: number[]) =>
      m.summarizeSettlement(
        m.defaultFourHourRows.map((r, i) => ({
          ...r,
          qDa: q[i],
          pRt: i === 2 ? pRt : r.pRt,
        })),
      );
    const a = run([8, 9, 10, 10]),
      b = run([8, 8, 11, 9]);
    assert.equal(a.totalCost - b.totalCost, pRt - 370);
    assert.equal(a.totalOracle, 13360);
    if (pRt === 700)
      assert.equal(run(examples.bill.q).totalCost, examples.bill.cost);
  }
});
