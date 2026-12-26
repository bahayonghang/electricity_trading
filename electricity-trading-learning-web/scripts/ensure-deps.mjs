import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const [nodeMajor, nodeMinor, nodePatch] = process.versions.node.split(".").map(Number);
const supported =
  (nodeMajor === 22 && (nodeMinor > 22 || (nodeMinor === 22 && nodePatch >= 2))) ||
  (nodeMajor === 24 && nodeMinor >= 15) ||
  nodeMajor >= 26;
if (!supported) {
  console.error("需要 Node.js 22.22.2+（22 系列）、24.15+（24 系列）或 26+；推荐 24 系列。");
  process.exit(1);
}
const lockPath = resolve(root, "package-lock.json");
const hasLock = existsSync(lockPath);
const fingerprint = createHash("sha256")
  .update(
    [
      readFileSync(resolve(root, "package.json"), "utf8"),
      hasLock ? readFileSync(lockPath, "utf8") : "no-lock",
      process.platform,
      process.arch,
      String(nodeMajor),
    ].join("\n"),
  )
  .digest("hex");
const stamp = resolve(root, "node_modules/.pt-deps-fingerprint");
const entrypoints = [
  "vite/bin/vite.js",
  "typescript/bin/tsc",
  "tsx/dist/loader.mjs",
  "katex/package.json",
  "dompurify/package.json",
  "jsdom/package.json",
];
const ready =
  hasLock &&
  existsSync(stamp) &&
  readFileSync(stamp, "utf8").trim() === fingerprint &&
  entrypoints.every((path) => existsSync(resolve(root, "node_modules", path)));
if (ready) {
  console.log("依赖与锁文件一致，可直接启动。");
  process.exit(0);
}
const installCmd = hasLock ? "npm ci --no-audit --no-fund" : "npm install --no-audit --no-fund";
console.log(`依赖缺失或运行环境已变化，执行 ${installCmd}…`);
const result =
  process.platform === "win32"
    ? spawnSync("cmd.exe", ["/d", "/c", installCmd], {
        cwd: root,
        stdio: "inherit",
      })
    : spawnSync("npm", hasLock ? ["ci", "--no-audit", "--no-fund"] : ["install", "--no-audit", "--no-fund"], {
        cwd: root,
        stdio: "inherit",
      });
if (result.error) console.error(result.error.message);
if (result.status !== 0) process.exit(result.status ?? 1);
writeFileSync(stamp, fingerprint + "\n");
