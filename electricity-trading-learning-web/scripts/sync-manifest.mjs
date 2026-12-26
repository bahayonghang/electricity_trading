import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";

function parseFrontmatter(raw, id) {
  const front = raw.match(/^---\s*\n([\s\S]*?)\n---/);
  if (!front) throw new Error(`${id}: 缺少 frontmatter`);
  const extract = (key) =>
    front[1]
      .match(new RegExp(`^${key}:\\s*(.+)$`, "m"))?.[1]
      ?.trim()
      ?.replace(/^['"]|['"]$/g, "");
  return { front: front[1], extract };
}

// 1. Sync public/knowledge/manifest.json
const knowledgeUrl = new URL("../public/knowledge/manifest.json", import.meta.url);
const knowledgeList = JSON.parse(readFileSync(knowledgeUrl, "utf8"));
for (const item of knowledgeList) {
  const raw = readFileSync(
    new URL(`../public/knowledge/${item.file}`, import.meta.url),
    "utf8",
  );
  const { extract } = parseFrontmatter(raw, item.id);
  for (const key of ["title", "summary", "section", "chapter"]) {
    const value = extract(key);
    if (!value) throw new Error(`${item.id}: 缺少 ${key}`);
    item[key] = value;
  }
}
writeFileSync(knowledgeUrl, JSON.stringify(knowledgeList, null, 2) + "\n");

// 2. Sync public/chapters/manifest.json if chapter Markdown files exist
const chaptersDir = new URL("../public/chapters/", import.meta.url);
if (existsSync(chaptersDir)) {
  const files = readdirSync(chaptersDir)
    .filter((f) => f.endsWith(".md"))
    .sort();
  if (files.length > 0) {
    const chapterManifest = files.map((file) => {
      const raw = readFileSync(new URL(file, chaptersDir), "utf8");
      const { extract } = parseFrontmatter(raw, file);
      const id = extract("id");
      const number = extract("number");
      const title = extract("title");
      const stage = extract("stage");
      const summary = extract("summary");
      if (!id || !number || !title || !summary) {
        throw new Error(`章节 ${file}: frontmatter 必须包含 id, number, title, summary`);
      }
      return { id, number, stage: stage ?? "", title, summary, file };
    });
    writeFileSync(
      new URL("manifest.json", chaptersDir),
      JSON.stringify(chapterManifest, null, 2) + "\n",
    );
    console.log(`已同步 ${knowledgeList.length} 篇深度导读与 ${chapterManifest.length} 章主干教材清单。`);
  }
} else {
  console.log(`已同步 ${knowledgeList.length} 篇导读的标题与摘要。`);
}
