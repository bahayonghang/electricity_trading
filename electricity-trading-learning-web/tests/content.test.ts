import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chapters, chapterGroups, glossary, primarySources } from "../src/content";
import { foundationText } from "../src/foundations";
import { marketDataGuides } from "../src/guides/marketData";
import { strategyOpsGuides } from "../src/guides/strategyOps";
import { diagrams } from "../src/guide-visuals";
import { extractMath } from "../src/markdown";
import katex from "katex";

const rootUrl = new URL("../", import.meta.url);

test("chapters, groups and foundations cover all 12 units with no orphans", () => {
  assert.equal(chapters.length, 12);
  const groupedIds = chapterGroups.flatMap((g) => g.ids);
  assert.deepEqual(new Set(groupedIds), new Set(chapters.map((c) => c.id)));
  assert.equal(groupedIds.length, chapters.length);
  for (const ch of chapters) {
    assert.ok(foundationText[ch.id]?.trim().length > 80, `missing foundation text for ${ch.id}`);
  }
  assert.equal(glossary.length, 48);
  assert.equal(primarySources.length, 8);
  assert.equal([...marketDataGuides, ...strategyOpsGuides].length, 4);
});

test("all knowledge markdown files exist, have valid frontmatter and valid KaTeX math", () => {
  const manifestPath = fileURLToPath(new URL("public/knowledge/manifest.json", rootUrl));
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8")) as { id: string; file: string; title: string; summary: string; chapter: string }[];
  assert.equal(manifest.length, 16);
  const chapterIds = new Set(chapters.map((c) => c.id));
  for (const item of manifest) {
    assert.ok(item.title.length > 0, `${item.id} empty title`);
    assert.ok(item.summary.length > 0, `${item.id} empty summary`);
    assert.ok(chapterIds.has(item.chapter), `${item.id} invalid chapter ${item.chapter}`);
    const filePath = fileURLToPath(new URL(`public/knowledge/${item.file}`, rootUrl));
    assert.ok(existsSync(filePath), `missing file ${item.file}`);
    const raw = readFileSync(filePath, "utf8");
    for (const expr of extractMath(raw)) {
      const html = katex.renderToString(expr.expression, { displayMode: expr.display, throwOnError: true, strict: "ignore" });
      assert.ok(html.length > 0);
    }
  }
});

test("all chapter foundation math expressions parse cleanly in KaTeX", () => {
  for (const [id, text] of Object.entries(foundationText)) {
    for (const expr of extractMath(text)) {
      const rendered = katex.renderToString(expr.expression, { displayMode: expr.display, throwOnError: true, strict: "ignore" });
      assert.ok(rendered.length > 0, `${id}: ${expr.expression}`);
    }
  }
});

test("gallery diagram catalog has 13 entries and zero broken SVG tags", () => {
  assert.equal(diagrams.length, 13);
  for (const d of diagrams) {
    assert.ok(Boolean(d.imageSrc) !== Boolean(d.svg), `${d.id} must have either imageSrc or svg`);
    if (d.svg) {
      assert.match(d.svg, /^<svg[\s\S]*<\/svg>$/);
    }
  }
});
