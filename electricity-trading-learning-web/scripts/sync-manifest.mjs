import { readFileSync, writeFileSync } from "node:fs";

const url = new URL("../public/knowledge/manifest.json", import.meta.url);
const list = JSON.parse(readFileSync(url, "utf8"));
for (const item of list) {
  const raw = readFileSync(
    new URL(`../public/knowledge/${item.file}`, import.meta.url),
    "utf8",
  );
  const front = raw.match(/^---\s*\n([\s\S]*?)\n---/);
  if (!front) throw new Error(`${item.id}: 缺少 frontmatter`);
  for (const key of ["title", "summary"]) {
    const value = front[1]
      .match(new RegExp(`^${key}:\\s*(.+)$`, "m"))?.[1]
      ?.trim();
    if (!value) throw new Error(`${item.id}: 缺少 ${key}`);
    item[key] = value.replace(/^['"]|['"]$/g, "");
  }
}
writeFileSync(url, JSON.stringify(list, null, 2) + "\n");
console.log(`已同步 ${list.length} 篇导读的标题与摘要。`);
