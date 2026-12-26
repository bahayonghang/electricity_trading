import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { diagrams } from "../src/guide-visuals";

const rootUrl = new URL("../", import.meta.url);

function parseHexColor(hex: string): [number, number, number] {
  const clean = hex.trim().replace(/^#/, "");
  if (clean.length === 3) {
    return [
      parseInt(clean[0] + clean[0], 16),
      parseInt(clean[1] + clean[1], 16),
      parseInt(clean[2] + clean[2], 16),
    ];
  }
  if (clean.length >= 6) {
    return [
      parseInt(clean.slice(0, 2), 16),
      parseInt(clean.slice(2, 4), 16),
      parseInt(clean.slice(4, 6), 16),
    ];
  }
  throw new Error(`Unsupported hex color: ${hex}`);
}

function relativeLuminance([r, g, b]: [number, number, number]): number {
  const chan = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * chan(r) + 0.7152 * chan(g) + 0.0722 * chan(b);
}

function contrastRatio(fgHex: string, bgHex: string): number {
  const l1 = relativeLuminance(parseHexColor(fgHex));
  const l2 = relativeLuminance(parseHexColor(bgHex));
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

function extractCssVars(css: string, selectorRegex: RegExp): Record<string, string> {
  const match = css.match(selectorRegex);
  assert.ok(match, `Selector ${selectorRegex} not found in styles.css`);
  const vars: Record<string, string> = {};
  for (const m of match[1].matchAll(/(--[a-z0-9-]+)\s*:\s*(#[0-9a-fA-F]{3,8})\s*;/g)) {
    vars[m[1]] = m[2];
  }
  return vars;
}

test("light and dark theme CSS tokens satisfy WCAG AA (>= 4.5:1) contrast across all surfaces", () => {
  const css = readFileSync(fileURLToPath(new URL("src/styles.css", rootUrl)), "utf8");
  const light = extractCssVars(css, /:root\s*\{([\s\S]*?)\n\}/);
  const dark = extractCssVars(css, /:root\[data-theme="dark"\]\s*\{([\s\S]*?)\n\}/);

  for (const [mode, tokens] of [
    ["light", light],
    ["dark", dark],
  ] as const) {
    assert.ok(tokens["--gv-paper"], `${mode} theme must define --gv-paper`);
    const surfaces = ["--bg", "--gv-paper", "--surface", "--surface-soft"];
    const foregrounds = ["--text", "--muted", "--accent", "--pt-teal", "--pt-violet", "--pt-red"];

    for (const bgKey of surfaces) {
      for (const fgKey of foregrounds) {
        const ratio = contrastRatio(tokens[fgKey], tokens[bgKey]);
        assert.ok(
          ratio >= 4.5,
          `[${mode}] WCAG AA contrast failure: ${fgKey} (${tokens[fgKey]}) on ${bgKey} (${tokens[bgKey]}) = ${ratio.toFixed(2)}:1 (< 4.5:1)`,
        );
      }
    }

    // Also verify semantic tinted soft surfaces with their matching semantic foregrounds & primary text
    const softPairs: [string, string][] = [
      ["--accent", "--accent-soft"],
      ["--text", "--accent-soft"],
      ["--pt-teal", "--pt-teal-soft"],
      ["--text", "--pt-teal-soft"],
      ["--pt-red", "--pt-red-soft"],
      ["--text", "--pt-red-soft"],
    ];
    for (const [fgKey, bgKey] of softPairs) {
      const ratio = contrastRatio(tokens[fgKey], tokens[bgKey]);
      assert.ok(
        ratio >= 4.5,
        `[${mode}] Soft badge contrast failure: ${fgKey} (${tokens[fgKey]}) on ${bgKey} (${tokens[bgKey]}) = ${ratio.toFixed(2)}:1`,
      );
    }
  }
});

test("deterministic SVGs use theme CSS variables and contain zero hardcoded white card fills", () => {
  for (const d of diagrams) {
    if (!d.svg) continue;
    assert.doesNotMatch(
      d.svg,
      /fill\s*=\s*["'](?:#fff(?:fff)?|white|#f7f5f0)["']/i,
      `Diagram ${d.id} has hardcoded light fill that breaks dark mode`,
    );
    assert.doesNotMatch(
      d.svg,
      /var\(--gv-paper\s*,/,
      `Diagram ${d.id} relies on fallback instead of defined --gv-paper token`,
    );
  }
});
