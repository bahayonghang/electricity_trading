import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { chapters } from "../src/content";
import { renderCourseNavigation, renderStageProgress } from "../src/navigation";
import { renderGuide, selectModule, checkGuide } from "../src/guide-view";
import { marketDataGuides } from "../src/guides/marketData";

test("unmerged 14-chapter navigation exposes every chapter directly and highlights stage progress", () => {
  const nav = renderCourseNavigation("settlement-bill");
  for (const ch of chapters) {
    assert.match(nav, new RegExp(`data-course-entry="${ch.id}"`), `missing sidebar entry for ${ch.id}`);
  }
  assert.match(nav, /data-course-entry="settlement-bill"[^>]*aria-current="page"/);

  const stageBar = renderStageProgress("settlement-bill");
  assert.match(stageBar, /href="#\/chapter\/market-roles"/);
  assert.match(stageBar, /href="#\/chapter\/nodal-pricing"/);
  assert.match(stageBar, /href="#\/chapter\/mid-long-term"/);
  assert.match(stageBar, /href="#\/chapter\/settlement-bill"[^>]*aria-current="page"/);
});

test("chapter guide module tabs switch visibility and checkpoint gives grounded feedback", () => {
  const g = marketDataGuides[0];
  const dom = new JSDOM("<!doctype html><html><body></body></html>");
  const prevDoc = globalThis.document;
  const prevWin = globalThis.window;
  globalThis.document = dom.window.document;
  Object.assign(globalThis, { window: dom.window });
  try {
    dom.window.document.body.innerHTML = renderGuide(g);
    selectModule(2);
    assert.equal(dom.window.document.getElementById("module-tab-2")!.getAttribute("aria-selected"), "true");
    assert.equal(dom.window.document.getElementById("module-panel-2")!.hasAttribute("hidden"), false);
    assert.equal(dom.window.document.getElementById("module-panel-0")!.getAttribute("hidden"), "until-found");

    const rightRadio = dom.window.document.querySelector<HTMLInputElement>(
      `input[name="checkpoint"][value="${g.checkpoint.correctIndex}"]`,
    )!;
    rightRadio.checked = true;
    checkGuide(g);
    const fb = dom.window.document.querySelector(".checkpoint-feedback")!;
    assert.match(fb.className, /correct/);
    assert.match(fb.textContent!, /判断正确/);
  } finally {
    globalThis.document = prevDoc;
    Object.assign(globalThis, { window: prevWin });
    dom.window.close();
  }
});
