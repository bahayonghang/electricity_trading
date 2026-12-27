import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { chapters } from "../src/content";
import { diagrams } from "../src/guide-visuals";
import { labKinds } from "../src/lab-view";

const rootDir = fileURLToPath(new URL("../", import.meta.url));

function stripFrontmatter(md: string): string {
  return md.replace(/^---\s*\n[\s\S]*?\n---\s*\n?/, "").trim();
}

function walkFiles(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === "dist" || entry.name.startsWith(".")) {
      continue;
    }
    const full = join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(full, out);
    else out.push(full);
  }
  return out;
}

test("all 16 knowledge guides meet full-depth thresholds (>= 120 body lines & >= 2,500 chars)", () => {
  const knowledgeDir = join(rootDir, "public", "knowledge");
  const mdFiles = readdirSync(knowledgeDir).filter((f) => f.endsWith(".md")).sort();
  assert.equal(mdFiles.length, 16);

  for (const f of mdFiles) {
    const raw = readFileSync(join(knowledgeDir, f), "utf8");
    const body = stripFrontmatter(raw);
    const bodyLines = body.split(/\r?\n/).length;
    assert.ok(bodyLines >= 120, `${f} too short: ${bodyLines} body lines (< 120)`);
    assert.ok(body.length >= 2500, `${f} too short: ${body.length} chars (< 2500)`);
  }
});

test("all chapter markdown files meet progressive tutorial thresholds and valid embed targets", () => {
  const validLabs = new Set(labKinds.map((l) => l.id));
  const validFigs = new Set(diagrams.map((d) => d.id));

  for (const ch of chapters) {
    const fullPath = join(rootDir, "public", "chapters", ch.file);
    const raw = readFileSync(fullPath, "utf8");
    const lines = raw.split(/\r?\n/).length;
    assert.ok(lines >= (ch.number.startsWith('00') ? 40 : 100) && (raw.match(/^## /gm)??[]).length >= 2, ch.file);
    assert.ok(raw.length >= (ch.number.startsWith('00') ? 1250 : 4000), `Chapter ${ch.file} has only ${raw.length} chars`);
    assert.match(raw, /class="intuition-card"/, `Chapter ${ch.file} missing Layer-1 intuition-card`);
    assert.match(raw, /<details class="deep-dive"/, `Chapter ${ch.file} missing Layer-4 deep-dive`);

    for (const m of raw.matchAll(/data-embed-lab="([^"]+)"/g)) {
      assert.ok(validLabs.has(m[1]), `Chapter ${ch.file} embeds unknown lab "${m[1]}"`);
    }
    for (const m of raw.matchAll(/data-embed-figure="([^"]+)"/g)) {
      assert.ok(validFigs.has(m[1]), `Chapter ${ch.file} embeds unknown figure "${m[1]}"`);
    }
  }
});

test("repository contains zero dead 404 industrytslib references and all concept WebP assets are lightweight", () => {
  const checkDirs = ["src", "public", "docs"];
  const forbidden = "industry" + "tslib";
  for (const sub of checkDirs) {
    for (const file of walkFiles(join(rootDir, sub))) {
      if (/\.(png|webp|jpg|zip|woff2?)$/i.test(file)) continue;
      const content = readFileSync(file, "utf8").toLowerCase();
      assert.equal(
        content.includes(forbidden),
        false,
        `Found dead 404 reference "${forbidden}" in ${file}`,
      );
    }
  }

  const conceptDir = join(rootDir, "public", "images", "concepts");
  const files = readdirSync(conceptDir);
  assert.equal(files.filter((f) => f.endsWith(".png")).length, 0, "Legacy bloated PNGs must be removed");
  const webps = files.filter((f) => f.endsWith(".webp"));
  assert.equal(webps.length, 9);
  for (const w of webps) {
    const bytes = statSync(join(conceptDir, w)).size;
    assert.ok(bytes > 5000 && bytes < 250 * 1024, `${w} size out of budget: ${bytes} bytes`);
  }
});
