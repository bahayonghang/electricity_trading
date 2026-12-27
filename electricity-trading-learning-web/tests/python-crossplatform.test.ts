import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";

const rootUrl = new URL("../", import.meta.url);

interface PythonRunner {
  cmd: string;
  prefixArgs: string[];
}

function resolvePythonRunner(requireSciPy = false): PythonRunner {
  const candidates: PythonRunner[] = [
    { cmd: "python3", prefixArgs: [] },
    { cmd: "python", prefixArgs: [] },
    {
      cmd: "uv",
      prefixArgs: [
        "run",
        "--no-project",
        "--python",
        "3.11",
        "--with",
        "numpy==2.4.6",
        "--with",
        "scipy==1.17.1",
        "python",
        "-B",
      ],
    },
    { cmd: "py", prefixArgs: ["-3"] },
  ];
  const probeCode = requireSciPy
    ? "import sys, numpy, scipy.optimize; assert sys.version_info >= (3, 10)"
    : "import sys; assert sys.version_info >= (3, 10)";

  for (const cand of candidates) {
    const res = spawnSync(cand.cmd, [...cand.prefixArgs, "-c", probeCode], {
      encoding: "utf8",
      timeout: 15000,
    });
    if (!res.error && res.status === 0) {
      return cand;
    }
  }
  throw new Error(
    `No compatible Python >=3.10 runtime${requireSciPy ? " with numpy/scipy" : ""} found across python3/python/uv/py`,
  );
}

test("Tier-1 zero-dependency power_market_lab.py passes cross-platform verification", () => {
  const runner = resolvePythonRunner(false);
  const scriptPath = fileURLToPath(
    new URL("public/downloads/power_market_lab.py", rootUrl),
  );
  const res = spawnSync(runner.cmd, [...runner.prefixArgs, scriptPath], {
    encoding: "utf8",
    timeout: 20000,
  });
  assert.equal(res.status, 0, res.stderr || res.error?.message);
  assert.match(
    res.stdout,
    /Two-zone LP clearing \(congested \/ reverse uncongested\): \(32000\.0, 200\.0, 450\.0\) \(12000\.0, 200\.0, 200\.0\)/,
  );
  assert.match(
    res.stdout,
    /MLT 24h decomposition \(total \/ ratio \/ penalty\): 216\.0 0\.90 0\.00/,
  );
  assert.match(res.stdout, /Four-hour settlement:\s*13710/);
  assert.match(
    res.stdout,
    /Oracle\/forecast A\/forecast B:\s*13360 13660 13330/,
  );
  assert.match(
    res.stdout,
    /Risk: Q=10, mean=3590\.00, CVaR95=4600\.00, CVaR80=4100\.00/,
  );
  assert.match(res.stdout, /\(1200, \(1, 0, 1, 0\)\)/);
  assert.match(res.stdout, /All checks passed\./);
});

test("Tier-2 SciPy HiGHS 24h industrial_trading_pipeline runs end-to-end and zip package is present", () => {
  const zipPath = fileURLToPath(
    new URL("public/downloads/industrial_trading_pipeline.zip", rootUrl),
  );
  const checker = resolvePythonRunner();
  const check = spawnSync(
    checker.cmd,
    [
      ...checker.prefixArgs,
      fileURLToPath(new URL("scripts/package-course.py", rootUrl)),
      "--check",
    ],
    { encoding: "utf8" },
  );
  assert.equal(check.status, 0, check.stderr);
  assert.ok(existsSync(zipPath), "missing industrial_trading_pipeline.zip");
  assert.ok(
    statSync(zipPath).size > 5000,
    "industrial_trading_pipeline.zip unexpectedly small",
  );

  const runner = resolvePythonRunner(true);
  const pipelineDir = fileURLToPath(
    new URL("public/downloads/industrial_trading_pipeline", rootUrl),
  );
  const runAllPath = fileURLToPath(
    new URL("public/downloads/industrial_trading_pipeline/run_all.py", rootUrl),
  );
  const res = spawnSync(
    runner.cmd,
    [
      ...runner.prefixArgs,
      "-B",
      runAllPath,
      "--days",
      "2",
      "--scenarios",
      "20",
    ],
    {
      cwd: pipelineDir,
      encoding: "utf8",
      timeout: 60000,
    },
  );
  assert.equal(res.status, 0, res.stderr || res.error?.message);
  const unit = spawnSync(
    runner.cmd,
    [...runner.prefixArgs, "-B", "-m", "unittest", "discover"],
    { cwd: pipelineDir, encoding: "utf8", timeout: 60000 },
  );
  assert.equal(unit.status, 0, unit.stderr);
  assert.match(res.stdout, /As-Of Metamorphic Max Diff: 0\.0/);
  assert.match(res.stdout, /Hard Constraints OK: True/);
  assert.match(res.stdout, /Pipeline verification completed successfully\./);
});
