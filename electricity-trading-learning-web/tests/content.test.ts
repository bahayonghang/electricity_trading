import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import {
  chapters,
  chapterGroups,
  LEGACY_CHAPTER_ALIASES,
  glossary,
  primarySources,
} from "../src/content";
import { marketDataGuides } from "../src/guides/marketData";
import { strategyOpsGuides } from "../src/guides/strategyOps";
import { diagrams } from "../src/guide-visuals";
import { extractMath } from "../src/markdown";
import katex from "katex";

const rootUrl = new URL("../", import.meta.url);

test("chapters, groups, legacy aliases, glossary and guides are complete", () => {
  for(const id of ["meter","grid","economics","market-roles","nodal-pricing","mid-long-term","settlement-bill","asof-cutoff","tsfm-benchmark","quantiles-risk","cvar-procurement","industrial-flex","drift-ops","audit-replay","python-lab","roadmap-week1","answers-sources","industry-outlook","research-lab"])assert.ok(chapters.some(c=>c.id===id),id);
  assert.equal(new Set(chapters.map(c=>c.id)).size,chapters.length);
  const groupedIds = chapterGroups.flatMap((g) => g.ids);
  assert.deepEqual(new Set(groupedIds), new Set(chapters.map((c) => c.id)));
  assert.equal(groupedIds.length, chapters.length);

  const chapterIdSet = new Set(chapters.map((c) => c.id));
  for (const target of Object.values(LEGACY_CHAPTER_ALIASES)) {
    assert.ok(chapterIdSet.has(target), `legacy alias points to unknown chapter ${target}`);
  }

  for (const ch of chapters) {
    const mdPath = fileURLToPath(new URL(`public/chapters/${ch.file}`, rootUrl));
    assert.ok(existsSync(mdPath), `missing chapter markdown file ${ch.file}`);
    if (ch.heroImage) {
      const relImg = ch.heroImage.src.replace(/^\.\//, "public/");
      assert.ok(existsSync(fileURLToPath(new URL(relImg, rootUrl))), `missing hero image ${relImg}`);
    }
  }

  assert.ok(glossary.length >= 52, `expected >= 52 glossary items, got ${glossary.length}`);
  for (const item of glossary) {
    if (item.mathSymbol) {
      const html = katex.renderToString(item.mathSymbol, { throwOnError: true, strict: "ignore" });
      assert.ok(html.length > 0);
    }
  }
  assert.equal(primarySources.length, 8);
  assert.equal([...marketDataGuides, ...strategyOpsGuides].length, 5);
});

test("all 16 knowledge markdown files exist, have valid frontmatter and valid KaTeX math", () => {
  const manifestPath = fileURLToPath(new URL("public/knowledge/manifest.json", rootUrl));
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8")) as {
    id: string;
    file: string;
    title: string;
    summary: string;
    chapter: string;
  }[];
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
      const html = katex.renderToString(expr.expression, {
        displayMode: expr.display,
        throwOnError: true,
        strict: "ignore",
      });
      assert.ok(html.length > 0);
    }
  }
});

test("all chapter markdown files render valid KaTeX math expressions", () => {
  for (const ch of chapters) {
    const raw = readFileSync(fileURLToPath(new URL(`public/chapters/${ch.file}`, rootUrl)), "utf8");
    for (const expr of extractMath(raw)) {
      const rendered = katex.renderToString(expr.expression, {
        displayMode: expr.display,
        throwOnError: true,
        strict: "ignore",
      });
      assert.ok(rendered.length > 0, `${ch.id}: ${expr.expression}`);
    }
  }
});

test("gallery diagram catalog has 23 entries (9 webp + 14 deterministic SVGs) with valid assets", () => {
  assert.equal(diagrams.length, 23);
  const raster = diagrams.filter((d) => Boolean(d.imageSrc));
  const vector = diagrams.filter((d) => Boolean(d.svg));
  assert.equal(raster.length, 9);
  assert.equal(vector.length, 14);
  for (const d of diagrams) {
    assert.ok(Boolean(d.imageSrc) !== Boolean(d.svg), `${d.id} must have either imageSrc or svg`);
    if (d.svg) {
      assert.match(d.svg, /^<svg[\s\S]*<\/svg>$/);
    }
    if (d.imageSrc) {
      const diskPath = fileURLToPath(new URL(d.imageSrc.replace(/^\.\//, "public/"), rootUrl));
      assert.ok(existsSync(diskPath), `missing raster diagram ${d.imageSrc}`);
    }
  }
});
