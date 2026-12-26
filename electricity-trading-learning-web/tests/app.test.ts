import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { renderCourseNavigation, renderSiblingTopics, clusterFor } from "../src/navigation";
import { renderGuide, selectModule, checkGuide } from "../src/guide-view";
import { marketDataGuides } from "../src/guides/marketData";

test("lessonClusters merge paired topics and keep sibling switcher complete", () => {
  const nav = renderCourseNavigation("settlement-bill");
  assert.match(nav, /data-course-entry="pricing-bill"/);
  assert.match(nav, /正在读 · 一笔电费账单是怎么算出来的/);
  assert.equal(clusterFor("settlement-bill")?.id, "pricing-bill");

  const switcher = renderSiblingTopics("settlement-bill");
  assert.match(switcher, /href="#\/chapter\/nodal-pricing"/);
  assert.match(switcher, /href="#\/chapter\/settlement-bill"/);
  assert.match(switcher, /aria-current="page"/);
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

    const rightRadio = dom.window.document.querySelector<HTMLInputElement>('input[name="checkpoint"][value="1"]')!;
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
