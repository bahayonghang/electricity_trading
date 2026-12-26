import type { ChapterGuide } from "./learning-types";
import { markdown, mathHtml, escapeHtml as e } from "./markdown";
import { getGuideFrameworks, getModuleFramework, renderFrameworkPicker, renderModuleVisual } from "./guide-visuals";
import "./guide-visuals.css";

export function renderGuide(g: ChapterGuide): string {
  const frameworks = getGuideFrameworks(g.chapterId);
  return `<section class="guide-intro reading-section" id="guide-question"><span class="eyebrow">从问题出发</span><h2>${e(g.question)}</h2>${markdown(g.intuition)}<p class="scope-note">${e(g.scope)}</p></section>
  <section class="reading-section guide-frameworks" id="guide-modules"><div class="section-title"><div><span class="eyebrow">按框架拆开，再逐个理解模块</span><h2>这一章具体怎样一步步做</h2></div><span class="count-label">${frameworks.length} 个主题方向 · ${g.modules.length} 个模块</span></div><p class="muted">先选一个主题方向，再切换模块标签：每一步都配一张图、三步读图和具体的输入、做法与产出。</p>
  ${renderFrameworkPicker(g.chapterId, g.modules.map((m) => m.id))}
  <p class="guide-module-status" data-guide-status aria-live="polite">${e(frameworks[0]?.title ?? "")} · 当前模块：${e(g.modules[0]?.title ?? "")}</p>
  <div class="module-explorer guide-module-explorer" id="guide-module-explorer"><div class="module-tabs" role="tablist" aria-label="${e(g.chapterId)} 模块" aria-orientation="vertical">${frameworks.map((fw, groupIndex) => `<div class="module-tab-group" data-module-group="${e(fw.id)}" ${groupIndex ? "hidden" : ""}><p class="module-group-title">${e(fw.title)}</p>${g.modules.map((m, i) => fw.modules.includes(m.id) ? `<button type="button" role="tab" id="module-tab-${i}" aria-selected="${i === 0}" tabindex="${i === 0 ? "0" : "-1"}" data-module="${i}" data-framework-id="${e(fw.id)}" data-framework-title="${e(fw.title)}" data-module-title="${e(m.title)}"><span>${String(i + 1).padStart(2, "0")}</span>${e(m.title)}</button>` : "").join("")}</div>`).join("")}</div>
  <div class="module-panels">${g.modules.map((m, i) => `<section class="module-panel" role="tabpanel" id="module-panel-${i}" aria-labelledby="module-tab-${i}" ${i ? 'hidden="until-found"' : ""}><p class="guide-module-belong">${e(getModuleFramework(g.chapterId, m.id)?.title ?? "")} <span>模块 ${i + 1} / ${g.modules.length}</span></p><h3>${e(m.title)}</h3>${renderModuleVisual(g.chapterId, m.id)}<div class="reason-block"><b>为什么这一步不能省</b>${markdown(m.why)}</div><dl class="io-list"><div><dt>需要什么</dt><dd>${markdown(m.input)}</dd></div><div><dt>怎么处理</dt><dd>${markdown(m.operation)}</dd></div><div><dt>得到什么</dt><dd>${markdown(m.output)}</dd></div></dl><div class="worked-mini"><b>代入一个具体例子</b>${markdown(m.example)}</div><div class="module-source"><a href="${e(m.source.url)}" target="_blank" rel="noopener noreferrer">参考：${e(m.source.label)} · ${e(m.source.section)} ↗</a>${m.article ? `<a href="#/knowledge/${e(m.article)}">深入读这一模块 →</a>` : ""}</div></section>`).join("")}</div></div></section>
  <section class="reading-section guide-symbols" id="guide-inputs"><details><summary><span><b>先认清输入与符号</b><small>需要核对单位、范围或变量角色时展开</small></span><span aria-hidden="true">＋</span></summary><h2 class="sr-only">先认清输入与符号</h2><div class="table-scroll" role="region" tabindex="0"><table><thead><tr><th>符号</th><th>名称</th><th>形状 / 单位</th><th>含义</th></tr></thead><tbody>${g.inputs.map((x) => `<tr><td>${markdown(x.symbol)}</td><td>${e(x.name)}</td><td>${markdown(x.shape)}</td><td>${markdown(x.meaning)}</td></tr>`).join("")}</tbody></table></div></details></section>
  <section class="reading-section" id="guide-walkthrough"><span class="eyebrow">一行一行算清楚</span><h2>从公式到数值</h2><div class="walkthrough">${g.walkthrough.map((s, i) => `<details ${i === 0 ? "open" : ""}><summary><span>${String(i + 1).padStart(2, "0")}</span>${e(s.title)}</summary><div class="walkthrough-body">${markdown(s.explanation)}${s.formula ? `<div class="equation-panel">${mathHtml(s.formula, true)}</div>` : ""}<div class="substitution"><b>代入与计算</b>${markdown(s.substitution)}</div><div class="result-note"><b>得到什么</b>${markdown(s.result)}</div></div></details>`).join("")}</div></section>
  <section class="reading-section" id="guide-pitfalls"><h2>新手最容易踩的坑</h2><div class="pitfall-grid">${g.pitfalls.map((p) => `<div class="pitfall"><h3>${e(p.myth)}</h3>${markdown(p.correction)}</div>`).join("")}</div></section>
  <section class="reading-section" id="guide-check"><span class="eyebrow">动手检验一下</span><h2>这个道理你吃透了吗？做一道小题试试</h2><fieldset class="checkpoint"><legend>${e(g.checkpoint.question)}</legend>${g.checkpoint.options.map((o, i) => `<label><input type="radio" name="checkpoint" value="${i}"><span>${e(o)}</span></label>`).join("")}<button type="button" class="primary-button" data-check="${e(g.chapterId)}">看看我选对没有</button><div class="checkpoint-feedback" aria-live="polite"></div></fieldset></section>
  <section class="reading-section" id="guide-connections"><h2>把这一章接回主线</h2><div class="connection-list">${g.connections.map((c) => `<a href="#/chapter/${e(c.target)}"><b>${e(c.label)} <span>→</span></b><p>${e(c.relation)}</p></a>`).join("")}</div><details class="source-details"><summary>本章参考核对入口（${g.sources.length} 处）</summary><ul>${g.sources.map((s) => `<li><a href="${e(s.url)}" target="_blank" rel="noopener noreferrer">${e(s.label)}</a> · ${e(s.section)}</li>`).join("")}</ul></details></section>`;
}

export function selectModule(index: number, focus = false): void {
  const tabs = [...document.querySelectorAll<HTMLButtonElement>("[data-module]")];
  if (!tabs.length) return;
  const selected = ((index % tabs.length) + tabs.length) % tabs.length;
  const current = tabs.find((tab) => Number(tab.dataset.module) === selected);
  if (!current) return;
  tabs.forEach((tab) => {
    const i = Number(tab.dataset.module);
    const active = tab === current;
    tab.setAttribute("aria-selected", String(active));
    tab.tabIndex = active ? 0 : -1;
    const panel = document.getElementById(`module-panel-${i}`);
    if (panel) {
      if (active) panel.removeAttribute("hidden");
      else panel.setAttribute("hidden", "until-found");
    }
  });
  const framework = current.dataset.frameworkId;
  document.querySelectorAll<HTMLElement>("[data-module-group]").forEach((group) => {
    group.hidden = group.dataset.moduleGroup !== framework;
  });
  document.querySelectorAll<HTMLButtonElement>("[data-guide-framework]").forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.guideFramework === framework));
  });
  const status = document.querySelector<HTMLElement>("[data-guide-status]");
  if (status) status.textContent = `${current.dataset.frameworkTitle} · 当前模块：${current.dataset.moduleTitle}`;
  if (focus) current.focus();
}

const mountedPickers = new WeakSet<HTMLElement>();
export function mountGuideVisuals(root: HTMLElement): void {
  root.querySelectorAll<HTMLElement>(".framework-picker").forEach((picker) => {
    if (mountedPickers.has(picker)) return;
    mountedPickers.add(picker);
    picker.addEventListener("click", (event) => {
      const target = event.target instanceof Element
        ? event.target.closest<HTMLButtonElement>("[data-guide-framework]")
        : null;
      if (!target || !picker.contains(target)) return;
      const index = Number(target.dataset.moduleStart);
      if (Number.isInteger(index) && index >= 0) selectModule(index);
    });
  });
  root.querySelectorAll<HTMLElement>("[id^='module-panel-']").forEach((panel) => {
    panel.addEventListener("beforematch", () => {
      const idx = Number(panel.id.replace("module-panel-", ""));
      if (Number.isInteger(idx)) selectModule(idx);
    });
  });
}

export function checkGuide(g: ChapterGuide): void {
  const selected = document.querySelector<HTMLInputElement>('input[name="checkpoint"]:checked');
  const output = document.querySelector<HTMLElement>(".checkpoint-feedback");
  if (!output) return;
  if (!selected) {
    output.textContent = "请先选择一个答案，再查看解析。";
    return;
  }
  const i = Number(selected.value);
  const correct = i === g.checkpoint.correctIndex;
  output.className = `checkpoint-feedback ${correct ? "correct" : "incorrect"}`;
  output.innerHTML = `<b>${correct ? "判断正确" : "再想一想"}</b>${markdown(g.checkpoint.feedback[i])}`;
}
