import { test } from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { readFileSync } from "node:fs";
import { chapters, learningPaths } from "../src/content";
import { mountPractice } from "../src/practice";
const read = (p: string) =>
  readFileSync(new URL("../public/" + p, import.meta.url), "utf8");
test("all course files match the published inventory, paths and practice ids", () => {
  const inventory = JSON.parse(read("chapters/manifest.json"));
  for (const c of chapters) {
    const doc = read("chapters/" + c.file);
    assert.ok(
      inventory.some(
        (x: any) =>
          x.id === c.id &&
          x.number === c.number &&
          x.file === c.file &&
          x.title === c.title,
      ),
      c.id,
    );
    for (const [, id] of doc.matchAll(/data-practice="([^"]+)"/g))
      assert.ok(
        ["meter", "grid", "ticket", "choice", "accounts", "exam"].includes(id),
      );
    for (const id of c.prerequisites)
      assert.ok(
        chapters.some((t) => t.id === id),
        id,
      );
  }
  for (const p of learningPaths)
    for (const id of p.ids) assert.ok(chapters.some((c) => c.id === id));
});
test("learner switches roles, prices, model and permissible quantity", () => {
  const doc = new JSDOM(
    '<div data-practice="ticket"></div><div data-practice="choice"></div><div data-practice="accounts"></div><div data-practice="exam"></div>',
  ).window.document;
  mountPractice(doc);
  const output = (id: string) =>
    doc.querySelector('[data-practice="' + id + '"] output')!.textContent!;
  const change = (key: string, value: string) => {
    const el = doc.querySelector<HTMLSelectElement>('[name="' + key + '"]')!;
    el.value = value;
    el.dispatchEvent(new doc.defaultView!.Event("input", { bubbles: true }));
  };
  assert.match(output("ticket"), /4,300/);
  change("rt", "300");
  assert.match(output("ticket"), /3,900/);
  change("role", "retail");
  assert.match(output("ticket"), /4,180/);
  change("role", "agent");
  assert.match(output("ticket"), /11,305\.80/);
  assert.match(output("accounts"), /4,833,508/);
  assert.match(output("accounts"), /14,211\.39/);
  assert.match(output("choice"), /4,020\.50/);
  change("limit", "continuous");
  assert.match(output("choice"), /4,019\.20/);
  change("method", "stress");
  assert.match(output("choice"), /11 MWh/);
  const exam = doc.querySelector('[data-practice="exam"]')!;
  assert.doesNotMatch(exam.textContent!, /实际总成本/);
  exam.querySelector("button")!.click();
  assert.match(exam.textContent!, /实际总成本/);
});

test("chapter and article links resolve to local inventory", () => {
  const inventory = [
    ...JSON.parse(read("chapters/manifest.json")),
    ...JSON.parse(read("knowledge/manifest.json")),
  ];
  const paths = new Set(
    inventory.map(
      (x) => "#/" + (x.number ? "chapter" : "knowledge") + "/" + x.id,
    ),
  );
  paths.add("#/labs");
  for (const x of inventory) {
    const raw = read((x.number ? "chapters/" : "knowledge/") + x.file);
    for (const [, link] of raw.matchAll(/(?:\]\(|href=")(#\/[^)\s"]+)/g))
      assert.ok(paths.has(link), x.file + " -> " + link);
  }
  for (const c of chapters)
    for (const id of c.articleIds)
      assert.ok(paths.has("#/knowledge/" + id), id);
});
