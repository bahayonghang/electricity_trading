import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { renderLab, mountLab, disposeLabs, labKinds } from "../src/lab-view";
import { renderLabCatalog, renderFigureGallery, mountCatalogs } from "../src/catalogs";

function withDom(html: string, fn: (dom: JSDOM) => void): void {
  const dom = new JSDOM(`<!doctype html><html><body>${html}</body></html>`, {
    url: "http://127.0.0.1/",
  });
  const prevWindow = globalThis.window;
  const prevDocument = globalThis.document;
  const prevElement = globalThis.Element;
  const prevHTMLElement = globalThis.HTMLElement;
  const prevHTMLInputElement = globalThis.HTMLInputElement;
  const prevHTMLSelectElement = globalThis.HTMLSelectElement;
  const prevHTMLButtonElement = globalThis.HTMLButtonElement;
  const prevSVGElement = globalThis.SVGElement;
  Object.assign(globalThis, {
    window: dom.window,
    document: dom.window.document,
    Element: dom.window.Element,
    HTMLElement: dom.window.HTMLElement,
    HTMLInputElement: dom.window.HTMLInputElement,
    HTMLSelectElement: dom.window.HTMLSelectElement,
    HTMLButtonElement: dom.window.HTMLButtonElement,
    SVGElement: dom.window.SVGElement,
  });
  try {
    fn(dom);
  } finally {
    disposeLabs();
    Object.assign(globalThis, {
      window: prevWindow,
      document: prevDocument,
      Element: prevElement,
      HTMLElement: prevHTMLElement,
      HTMLInputElement: prevHTMLInputElement,
      HTMLSelectElement: prevHTMLSelectElement,
      HTMLButtonElement: prevHTMLButtonElement,
      SVGElement: prevSVGElement,
    });
    dom.window.close();
  }
}

test("all 10 labs render defaults, switch all 30 presets, render KaTeX formulas, and clear output on invalid input", () => {
  assert.equal(labKinds.length, 10);
  for (const lab of labKinds) {
    withDom(renderLab(lab.id), (dom) => {
      mountLab(lab.id);
      const host = dom.window.document.querySelector<HTMLElement>(`.pt-lab[data-lab="${lab.id}"]`)!;
      const resultBox = host.querySelector<HTMLElement>(".pt-lab-result")!;
      const exportBtn = host.querySelector<HTMLButtonElement>("[data-export]")!;
      const errorBox = host.querySelector<HTMLElement>(".pt-lab-error")!;
      assert.ok(resultBox.textContent!.trim().length > 10, `${lab.id} default result empty`);
      assert.ok(host.querySelector(".katex"), `${lab.id} must render KaTeX formula`);
      assert.equal(exportBtn.disabled, false);

      const presetButtons = host.querySelectorAll<HTMLButtonElement>("[data-preset]");
      assert.equal(presetButtons.length, 3, `${lab.id} must have 3 presets`);
      presetButtons.forEach((btn) => {
        btn.click();
        assert.equal(errorBox.hidden, true, `${lab.id} preset failed: ${btn.textContent}`);
        assert.ok(resultBox.textContent!.trim().length > 10);
      });

      const numericInput = host.querySelector<HTMLInputElement>('input[type="number"]');
      if (numericInput) {
        numericInput.value = "";
        numericInput.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
        assert.equal(errorBox.hidden, false, `${lab.id} must show error on empty input`);
        assert.equal(resultBox.innerHTML, "", `${lab.id} must clear stale output`);
        assert.equal(exportBtn.disabled, true, `${lab.id} must disable export when invalid`);
      }
    });
  }
});

test("mill interactive SVG slot click toggles schedule and recomputes cost", () => {
  withDom(renderLab("mill"), (dom) => {
    mountLab("mill");
    const doc = dom.window.document;
    const slot0 = doc.querySelector<SVGElement>('[data-mill-slot="0"]')!;
    assert.match(doc.querySelector(".pt-lab-result")!.textContent!, /1200/);
    slot0.dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true }));
    const checkbox = doc.querySelector<HTMLInputElement>('[data-field="x1"]')!;
    assert.equal(checkbox.checked, false);
    assert.match(doc.querySelector(".pt-lab-result")!.textContent!, /不可行/);
  });
});

test("catalogs filter 10 labs and 23 figures by category, kind and search query with reset support", () => {
  withDom(renderLabCatalog(labKinds) + renderFigureGallery(), (dom) => {
    mountCatalogs(dom.window.document.body);
    const labCat = dom.window.document.querySelector<HTMLElement>('[data-catalog="labs"]')!;
    const labInput = labCat.querySelector<HTMLInputElement>("[data-catalog-query]")!;
    labInput.value = "CVaR";
    labInput.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
    assert.match(labCat.querySelector("[data-catalog-count]")!.textContent!, /显示 1 \/ 10/);

    const figCat = dom.window.document.querySelector<HTMLElement>('[data-catalog="figures"]')!;
    const kindSelect = figCat.querySelector<HTMLSelectElement>("[data-catalog-kind]")!;
    kindSelect.value = "教学结构图";
    kindSelect.dispatchEvent(new dom.window.Event("change", { bubbles: true }));
    assert.match(figCat.querySelector("[data-catalog-count]")!.textContent!, /显示 14 \/ 23/);

    figCat.querySelector<HTMLButtonElement>("[data-catalog-reset]")!.click();
    assert.match(figCat.querySelector("[data-catalog-count]")!.textContent!, /显示 23 \/ 23/);
  });
});
