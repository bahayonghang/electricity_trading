import "./catalogs.css";
import type { LabMeta } from "./lab-view";
import { diagrams, type DiagramDef } from "./guide-visuals";
import { escapeHtml as e } from "./markdown";

const categoryLabels: Record<string, string> = {
  all: "全部",
  market: "市场与结算",
  data: "时点与预测",
  strategy: "策略与柔性",
  ops: "监控与架构",
};

function labPreviewSvg(id: string): string {
  switch (id) {
    case "bid-stack":
      return `<svg viewBox="0 0 260 110" aria-hidden="true"><rect x="24" y="64" width="54" height="26" fill="var(--pt-teal-soft)" stroke="var(--pt-teal)" stroke-width="2"/><rect x="78" y="44" width="68" height="46" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="2"/><rect x="146" y="22" width="76" height="68" fill="var(--pt-red-soft)" stroke="var(--pt-red)" stroke-width="2"/><line x1="168" y1="12" x2="168" y2="96" stroke="var(--pt-red)" stroke-width="2.5" stroke-dasharray="4 3"/><line x1="18" y1="90" x2="242" y2="90" stroke="var(--border)" stroke-width="1.8"/></svg>`;
    case "clearing":
      return `<svg viewBox="0 0 260 110" aria-hidden="true"><rect x="14" y="24" width="76" height="62" rx="8" fill="var(--surface)" stroke="var(--accent)" stroke-width="2"/><line x1="90" y1="55" x2="170" y2="55" stroke="var(--pt-red)" stroke-width="4"/><rect x="170" y="24" width="76" height="62" rx="8" fill="var(--surface)" stroke="var(--pt-teal)" stroke-width="2"/><text x="52" y="60" text-anchor="middle">200</text><text x="208" y="60" text-anchor="middle">450</text></svg>`;
    case "curve-decomp":
      return `<svg viewBox="0 0 260 110" aria-hidden="true"><polyline points="22,68 62,70 102,42 132,76 176,32 214,44 238,62" fill="none" stroke="var(--pt-teal)" stroke-width="3"/><polyline points="22,62 62,64 102,36 132,58 176,24 214,38 238,56" fill="none" stroke="var(--accent)" stroke-width="2" stroke-dasharray="4 3"/><line x1="20" y1="90" x2="240" y2="90" stroke="var(--border)" stroke-width="1.8"/></svg>`;
    case "settlement":
      return `<svg viewBox="0 0 260 110" aria-hidden="true"><rect x="34" y="42" width="32" height="50" fill="var(--pt-teal)" rx="2"/><rect x="86" y="34" width="32" height="58" fill="var(--accent)" rx="2"/><rect x="138" y="18" width="32" height="74" fill="var(--pt-red)" rx="2"/><rect x="190" y="28" width="32" height="64" fill="var(--pt-teal)" rx="2"/><line x1="20" y1="92" x2="240" y2="92" stroke="var(--border)" stroke-width="2"/></svg>`;
    case "asof":
      return `<svg viewBox="0 0 260 110" aria-hidden="true"><line x1="138" y1="14" x2="138" y2="96" stroke="var(--pt-red)" stroke-width="2.5" stroke-dasharray="5 4"/><circle cx="72" cy="40" r="8" fill="var(--pt-teal)"/><circle cx="196" cy="70" r="8" fill="var(--pt-red)" opacity="0.55"/><line x1="20" y1="88" x2="240" y2="88" stroke="var(--border)" stroke-width="2"/></svg>`;
    case "pinball":
      return `<svg viewBox="0 0 260 110" aria-hidden="true"><path d="M 32 76 L 130 88 L 228 20" fill="none" stroke="var(--pt-teal)" stroke-width="3"/><circle cx="192" cy="46" r="6" fill="var(--accent)"/><line x1="20" y1="88" x2="240" y2="88" stroke="var(--border)" stroke-width="1.5"/></svg>`;
    case "cvar":
      return `<svg viewBox="0 0 260 110" aria-hidden="true"><line x1="30" y1="80" x2="230" y2="24" stroke="var(--pt-red)" stroke-width="2.5"/><line x1="30" y1="64" x2="230" y2="48" stroke="var(--pt-teal)" stroke-width="3"/><circle cx="112" cy="57" r="6" fill="var(--accent)"/><line x1="20" y1="92" x2="240" y2="92" stroke="var(--border)" stroke-width="1.5"/></svg>`;
    case "mill":
      return `<svg viewBox="0 0 260 110" aria-hidden="true">${[1, 0, 1, 0].map((on, i) => `<rect x="${26 + i * 54}" y="${on ? 26 : 62}" width="42" height="${on ? 62 : 26}" rx="6" fill="${on ? "var(--pt-teal)" : "var(--surface)"}" stroke="var(--border)" stroke-width="1.5"/>`).join("")}</svg>`;
    case "storage":
      return `<svg viewBox="0 0 260 110" aria-hidden="true"><rect x="20" y="34" width="60" height="42" rx="6" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="2"/><rect x="100" y="34" width="60" height="42" rx="6" fill="var(--surface)" stroke="var(--pt-violet)" stroke-width="2"/><rect x="180" y="34" width="60" height="42" rx="6" fill="var(--pt-teal-soft)" stroke="var(--pt-teal)" stroke-width="2"/><text x="130" y="60" text-anchor="middle">0.81</text></svg>`;
    default:
      return `<svg viewBox="0 0 260 110" aria-hidden="true"><rect x="20" y="30" width="220" height="40" rx="6" fill="var(--pt-teal-soft)" stroke="var(--pt-teal)" stroke-dasharray="4 4"/><circle cx="62" cy="50" r="6" fill="var(--pt-teal)"/><circle cx="116" cy="46" r="6" fill="var(--pt-teal)"/><circle cx="168" cy="20" r="6" fill="var(--pt-red)"/><circle cx="210" cy="82" r="6" fill="var(--pt-red)"/></svg>`;
  }
}

export function renderLabCatalog(list: LabMeta[]): string {
  const counts = {
    all: list.length,
    market: list.filter((x) => x.category === "market").length,
    data: list.filter((x) => x.category === "data").length,
    strategy: list.filter((x) => x.category === "strategy").length,
    ops: list.filter((x) => x.category === "ops").length,
  };
  return `<section class="learning-catalog" data-catalog="labs">
    <div class="catalog-toolbar">
      <label class="catalog-search">搜索实验<span class="catalog-search-control"><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="9" cy="9" r="6"/><path d="M14 14l4 4"/></svg><input type="search" data-catalog-query placeholder="搜索阶梯报价、曲线分解、CVaR、账单、阻塞、泄漏、粉磨…"></span></label>
      <button type="button" class="catalog-reset" data-catalog-reset>清空筛选</button>
    </div>
    <p class="catalog-search-help">所有 10 个实验都在浏览器本地实时计算，零网络请求；默认参数与第 02～10 章正文算例、第 12 章双层 Python 实战工坊一一对齐。</p>
    <div class="catalog-categories" role="group" aria-label="按主题筛选实验">
      ${Object.entries(categoryLabels).map(([key, label]) => `<button type="button" data-catalog-cat="${key}" aria-pressed="${key === "all"}">${label}<span class="catalog-category-count">${counts[key as keyof typeof counts]}</span></button>`).join("")}
    </div>
    <div class="catalog-result-bar"><p class="catalog-count" data-catalog-count aria-live="polite">显示 ${list.length} / ${list.length} 个实验</p></div>
    <div class="catalog-grid">${list.map((lab) => `<a href="#/labs/${e(lab.id)}" class="lab-catalog-card" data-item-cat="${lab.category}" data-item-search="${e(`${lab.title} ${lab.question} ${lab.source} ${lab.id}`.toLowerCase())}"><div class="lab-card-preview">${labPreviewSvg(lab.id)}<span>教学模拟</span></div><div class="catalog-card-copy"><span class="catalog-card-kicker">${e(categoryLabels[lab.category])}</span><h2>${e(lab.title)}</h2><p>${e(lab.question)}</p><div class="lab-card-action"><span>打开交互演示</span><b aria-hidden="true">→</b></div></div></a>`).join("")}</div>
    <div class="catalog-empty" data-catalog-empty hidden><h2>没有匹配的实验</h2><p>试试更短的关键词，或切回“全部”分类。</p><button type="button" class="secondary-button" data-catalog-reset>重置筛选</button></div>
  </section>`;
}

export function renderFigureGallery(list: DiagramDef[] = diagrams): string {
  const counts = {
    all: list.length,
    market: list.filter((x) => x.category === "market").length,
    data: list.filter((x) => x.category === "data").length,
    strategy: list.filter((x) => x.category === "strategy").length,
    ops: list.filter((x) => x.category === "ops").length,
  };
  return `<section class="learning-catalog" data-catalog="figures">
    <div class="catalog-toolbar">
      <label class="catalog-search">搜索图解<span class="catalog-search-control"><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="9" cy="9" r="6"/><path d="M14 14l4 4"/></svg><input type="search" data-catalog-query placeholder="搜索图名、概念或说明…"></span></label>
      <label class="catalog-chapter">图的类型<select data-catalog-kind><option value="all">全部类型</option><option value="概念插画">概念插画（建立整体直觉）</option><option value="教学结构图">教学结构图（精确数字与逻辑）</option></select></label>
      <button type="button" class="catalog-reset" data-catalog-reset>清空筛选</button>
    </div>
    <p class="catalog-search-help">9 张暖纸编辑风概念插画（WebP 轻量化）帮你建立业务画面直觉；14 张确定性代码 SVG 结构图把每章公式、坐标和拓扑一分不差画清楚，深浅主题自适应。</p>
    <div class="catalog-categories" role="group" aria-label="按主题筛选图解">
      ${Object.entries(categoryLabels).map(([key, label]) => `<button type="button" data-catalog-cat="${key}" aria-pressed="${key === "all"}">${label}<span class="catalog-category-count">${counts[key as keyof typeof counts]}</span></button>`).join("")}
    </div>
    <div class="catalog-result-bar"><p class="catalog-count" data-catalog-count aria-live="polite">显示 ${list.length} / ${list.length} 张图解</p></div>
    <div class="catalog-grid">${list.map((d) => `<article class="gallery-card" data-item-cat="${d.category}" data-item-kind="${e(d.kind)}" data-item-search="${e(`${d.title} ${d.summary} ${d.kind} ${d.takeaway}`.toLowerCase())}">
      ${
        d.imageSrc
          ? `<button type="button" class="gallery-thumbnail is-raster-paper" data-image="${e(d.imageSrc)}" data-caption="${e(`${d.kind} · ${d.title}：${d.summary}`)}" aria-label="放大查看：${e(d.title)}"><img src="${e(d.imageSrc)}" alt="${e(d.summary)}" loading="lazy"><span class="gallery-zoom-hint">放大</span></button>`
          : `<div class="gallery-thumbnail" style="cursor:default">${d.svg ?? ""}</div>`
      }
      <div class="catalog-card-copy"><div class="gallery-card-meta"><span>${e(d.kind === "概念插画" ? "概念插画" : "精确结构图")}</span><span>${e(categoryLabels[d.category])}</span></div><h2>${e(d.title)}</h2><p>${e(d.summary)}</p><div class="gallery-card-links"><a href="#/chapter/${e(d.chapter)}">去对应章节看推导 →</a><span>${d.imageSrc ? "点击图片放大" : "矢量图，放大不失真"}</span></div></div>
    </article>`).join("")}</div>
    <div class="catalog-empty" data-catalog-empty hidden><h2>没有匹配的图解</h2><p>试试更短的关键词，或重置来源与分类筛选。</p><button type="button" class="secondary-button" data-catalog-reset>重置筛选</button></div>
  </section>`;
}

export function mountCatalogs(root: HTMLElement): void {
  root.querySelectorAll<HTMLElement>("[data-catalog]").forEach((host) => {
    const queryInput = host.querySelector<HTMLInputElement>("[data-catalog-query]");
    const kindSelect = host.querySelector<HTMLSelectElement>("[data-catalog-kind]");
    const catButtons = host.querySelectorAll<HTMLButtonElement>("[data-catalog-cat]");
    const items = host.querySelectorAll<HTMLElement>("[data-item-cat]");
    const countEl = host.querySelector<HTMLElement>("[data-catalog-count]");
    const emptyEl = host.querySelector<HTMLElement>("[data-catalog-empty]");
    let activeCat = "all";

    const update = () => {
      const q = (queryInput?.value ?? "").trim().toLowerCase();
      const kind = kindSelect?.value ?? "all";
      let visible = 0;
      items.forEach((item) => {
        const matchCat = activeCat === "all" || item.dataset.itemCat === activeCat;
        const matchKind = kind === "all" || item.dataset.itemKind === kind;
        const matchQ = !q || (item.dataset.itemSearch ?? "").includes(q);
        const show = matchCat && matchKind && matchQ;
        item.hidden = !show;
        if (show) visible += 1;
      });
      if (countEl) {
        countEl.textContent = `显示 ${visible} / ${items.length} ${host.dataset.catalog === "labs" ? "个实验" : "张图解"}`;
      }
      if (emptyEl) emptyEl.hidden = visible > 0;
    };

    queryInput?.addEventListener("input", update);
    kindSelect?.addEventListener("change", update);
    catButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        activeCat = btn.dataset.catalogCat ?? "all";
        catButtons.forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
        update();
      });
    });
    host.querySelectorAll("[data-catalog-reset]").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeCat = "all";
        if (queryInput) queryInput.value = "";
        if (kindSelect) kindSelect.value = "all";
        catButtons.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.catalogCat === "all")));
        update();
        queryInput?.focus();
      });
    });
  });
}
