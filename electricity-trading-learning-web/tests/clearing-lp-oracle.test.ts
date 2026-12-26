import test from "node:test";
import assert from "node:assert/strict";
import { twoZoneClearing, type ClearingInput } from "../src/lab-math";

/**
 * Independent brute-force / vertex enumeration LP oracle for 2-node economic dispatch:
 *   min  bidA * gA + bidB * gB + 0 * sUsed
 *   s.t. 0 <= gA <= capA, 0 <= gB <= capB, 0 <= sUsed <= solarA
 *        sUsed + gA - F = loadA   =>  0 <= loadA + F <= capA + solarA  => -loadA <= F <= capA + solarA - loadA
 *        gB + F = loadB           =>  0 <= loadB - F <= capB           => loadB - capB <= F <= loadB
 *        -lineLimit <= F <= lineLimit
 */
function independentOracleCost(inp: ClearingInput): number | null {
  const fLow = Math.max(-inp.lineLimit, inp.loadB - inp.capB, -inp.loadA);
  const fHigh = Math.min(inp.lineLimit, inp.capA + inp.solarA - inp.loadA, inp.loadB);
  if (fLow > fHigh + 1e-9) return null;

  const pts = new Set<number>([fLow, fHigh]);
  const kink = inp.solarA - inp.loadA;
  if (kink >= fLow && kink <= fHigh) pts.add(kink);
  const steps = 4000;
  for (let i = 1; i < steps; i++) {
    pts.add(fLow + ((fHigh - fLow) * i) / steps);
  }

  let best = Number.POSITIVE_INFINITY;
  for (const f of pts) {
    const gB = inp.loadB - f;
    const needA = inp.loadA + f;
    if (gB < -1e-9 || gB > inp.capB + 1e-9 || needA < -1e-9) continue;
    const sUsed = Math.min(inp.solarA, Math.max(0, needA));
    const gA = Math.max(0, needA - sUsed);
    if (gA > inp.capA + 1e-9) continue;
    const cost = inp.bidA * gA + inp.bidB * Math.max(0, gB);
    if (cost < best) best = cost;
  }
  return Number.isFinite(best) ? best : null;
}

test("twoZoneClearing matches independent LP oracle and marginal shadow prices across 200 random samples", () => {
  let state = 0x20270109;
  const rand = () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  let verified = 0;
  let attempts = 0;
  const eps = 1e-4;

  while (verified < 200 && attempts < 2000) {
    attempts++;
    const sample: ClearingInput = {
      loadA: Math.round(10 + rand() * 90),
      loadB: Math.round(10 + rand() * 90),
      capA: Math.round(30 + rand() * 110),
      bidA: Math.round(120 + rand() * 400),
      capB: Math.round(30 + rand() * 110),
      bidB: Math.round(120 + rand() * 400),
      solarA: Math.round(rand() * 80),
      lineLimit: Math.round(5 + rand() * 70),
    };

    const c0 = independentOracleCost(sample);
    const cDa = independentOracleCost({ ...sample, loadA: sample.loadA + eps });
    const cDb = independentOracleCost({ ...sample, loadB: sample.loadB + eps });
    if (c0 === null || cDa === null || cDb === null) continue;

    const res = twoZoneClearing(sample);
    assert.equal(res.feasible, true);
    assert.ok(
      Math.abs(res.totalCost - c0) < 1e-3,
      `sample #${verified} cost mismatch: got ${res.totalCost}, oracle ${c0}`,
    );

    const oracleLmpA = (cDa - c0) / eps;
    const oracleLmpB = (cDb - c0) / eps;
    assert.ok(
      Math.abs(res.lmpA - oracleLmpA) < 1e-2,
      `sample #${verified} lmpA mismatch: got ${res.lmpA}, oracle ${oracleLmpA}`,
    );
    assert.ok(
      Math.abs(res.lmpB - oracleLmpB) < 1e-2,
      `sample #${verified} lmpB mismatch: got ${res.lmpB}, oracle ${oracleLmpB}`,
    );

    assert.ok(Math.abs(res.solarUsed + res.genA - res.flowAtoB - sample.loadA) < 1e-6);
    assert.ok(Math.abs(res.genB + res.flowAtoB - sample.loadB) < 1e-6);
    assert.ok(Math.abs(res.flowAtoB) <= sample.lineLimit + 1e-9);
    if (Math.abs(res.flowAtoB) < sample.lineLimit - 1e-6) {
      assert.equal(res.congested, false);
      assert.ok(Math.abs(res.lmpA - res.lmpB) < 1e-4, "uncongested line must equalize nodal LMPs");
    }
    verified++;
  }

  assert.equal(verified, 200, "Failed to generate 200 feasible LP samples");
});
