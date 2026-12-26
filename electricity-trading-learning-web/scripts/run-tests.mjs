import { readdirSync } from "node:fs";
import { spawnSync } from "node:child_process";

const files = readdirSync(new URL("../tests/", import.meta.url))
  .filter((x) => x.endsWith(".test.ts"))
  .sort()
  .map((x) => `tests/${x}`);

const result = spawnSync(
  process.execPath,
  ["--import", "./scripts/css-ignore-hook.mjs", "--import", "tsx", "--test", ...files],
  { stdio: "inherit", cwd: new URL("../", import.meta.url) },
);
if (result.error) console.error(result.error.message);
process.exit(result.status ?? 1);
