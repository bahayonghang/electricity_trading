import "./styles.css";
import {
  chapters,
  glossary,
  learningPaths,
  primarySources,
  type Chapter,
} from "./content";
import { foundationText } from "./foundations";
import { marketDataGuides } from "./guides/marketData";
import { strategyOpsGuides } from "./guides/strategyOps";
import { renderGuide, selectModule, checkGuide, mountGuideVisuals } from "./guide-view";
import { renderFoundationVisual, diagrams } from "./guide-visuals";
import { renderCourseNavigation, syncCourseNavigation, renderSiblingTopics } from "./navigation";
import { renderLabCatalog, renderFigureGallery, mountCatalogs } from "./catalogs";
import { renderLab, mountLab, disposeLabs, labKinds, canonicalKind } from "./lab-view";
import {
  markdown,
  decorateReading,
  escapeHtml as e,
  stripFrontMatter,
} from "./markdown";
import type { ChapterGuide } from "./learning-types";

type KnowledgeItem = {
  id: string;
  section: string;
  title: string;
  summary?: string;
  file: string;
  chapter: string;
};
type Preferences = { theme: "light" | "dark" | "system" };
const key = "pt-learning-preferences-v1";
const app = document.querySelector<HTMLDivElement>("#app")!;
const guides: ChapterGuide[] = [...marketDataGuides, ...strategyOpsGuides];
const chapter = (id: string) => chapters.find((c) => c.id === id);
const guide = (id: string) => guides.find((g) => g.chapterId === id);
const chapterLink = (id: string, label?: string) =>
  `<a href="#/chapter/${e(id)}">${e(label ?? chapter(id)?.title ?? id)}</a>`;

let knowledge: KnowledgeItem[] = [];
const articles = new Map<string, string>();
let knowledgeState: "loading" | "ready" | "error" = "loading";
let pythonLabCode: string | null = null;
const preferences: Preferences = loadPreferences();
let activeImageTrigger: HTMLElement | null = null;
let tocObserver: IntersectionObserver | undefined;
let searchQuery = "";

function loadPreferences(): Preferences {
  try {
    const stored = localStorage.getItem(key);
    let raw: unknown;
    try {
      raw = JSON.parse(stored ?? "null");
    } catch {
      raw = null;
    }
    const theme = raw && typeof raw === "object" && "theme" in raw ? (raw as Record<string, unknown>).theme : undefined;
    const next: Preferences = {
      theme: theme === "light" || theme === "dark" || theme === "system" ? theme : "system",
    };
    if (stored !== null && stored !== JSON.stringify(next)) savePreferences(next);
    return next;
  } catch {
    return { theme: "system" };
  }
}

function savePreferences(value: Preferences): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* Reading remains usable when storage is unavailable. */
  }
}

function applyTheme(): void {
  const dark =
    preferences.theme === "dark" ||
    (preferences.theme === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
  const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
  if (meta) {
    meta.content = preferences.theme === "system" ? "light dark" : preferences.theme;
  }
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  const button = document.querySelector<HTMLButtonElement>("[data-theme-toggle]");
  if (button) {
    button.textContent = dark ? "☼" : "◐";
    button.title = `主题：${preferences.theme === "system" ? "跟随系统" : dark ? "深色" : "浅色"}，点击切换`;
    button.setAttribute("aria-label", button.title);
  }
}

function route(): { section: string; id: string } {
  const parts = (location.hash.replace(/^#\/?/, "") || "overview").split("/");
  return { section: parts[0], id: parts[1] ?? "" };
}

function pageName(): string {
  const r = route();
  if (r.section === "chapter") return chapter(r.id)?.title ?? "页面未找到";
  if (r.section === "knowledge" && r.id) return knowledge.find((x) => x.id === r.id)?.title ?? "深度导读";
  return (
    ({
      overview: "学习总览",
      knowledge: "深度导读",
      labs: "交互实验",
      glossary: "术语与资料",
      map: "全篇主线",
      figures: "图解画廊",
    } as Record<string, string>)[r.section] ?? "页面未找到"
  );
}

function installDialogFallback(dialog: HTMLDialogElement): void {
  if ("closedBy" in HTMLDialogElement.prototype) return;
  const outside = (ev: PointerEvent) => {
    const rect = dialog.getBoundingClientRect();
    return ev.clientX < rect.left || ev.clientX > rect.right || ev.clientY < rect.top || ev.clientY > rect.bottom;
  };
  let pressedOutside = false;
  dialog.addEventListener("pointerdown", (ev) => {
    pressedOutside = outside(ev);
  });
  dialog.addEventListener("pointerup", (ev) => {
    if (pressedOutside && outside(ev)) dialog.close();
  });
}

function render(focus = false): void {
  const r = route();
  const existingSidebar = app.querySelector<HTMLElement>(".sidebar");
  const previousNavScroll = existingSidebar?.querySelector(".course-nav")?.scrollTop ?? 0;
  disposeLabs();
  activeImageTrigger = null;
  tocObserver?.disconnect();
  document.body.classList.remove("nav-open");
  document.title = `${pageName()} · Power Trading Learning`;
  app.innerHTML = `<div class="app-shell"><aside class="sidebar" id="navigation" aria-label="学习导航"><a class="brand" href="#/overview"><img class="brand-mark" src="./images/brand/market-mark.png" width="44" height="44" alt=""><span><b>Power Trading</b><small>从一笔账到一套策略</small></span></a><button class="mobile-close" type="button" data-menu-close aria-label="关闭导航">关闭 ×</button>
  <nav class="primary-nav"><a href="#/overview" ${r.section === "overview" ? 'aria-current="page"' : ""}>学习总览 <span>起点</span></a><a href="#/map" ${r.section === "map" ? 'aria-current="page"' : ""}>全篇主线 <span>四段一线</span></a></nav>
  <nav class="course-nav" aria-label="课程主题">${renderCourseNavigation(r.section === "chapter" ? r.id : "")}</nav>
  <nav class="resource-nav"><a href="#/knowledge" ${r.section === "knowledge" ? 'aria-current="page"' : ""}>深度导读 <span>${knowledge.length || 16} 篇</span></a><a href="#/labs" ${r.section === "labs" ? 'aria-current="page"' : ""}>交互实验 <span>${labKinds.length} 个</span></a><a href="#/figures" ${r.section === "figures" ? 'aria-current="page"' : ""}>图解画廊 <span>${diagrams.length} 张</span></a><a href="#/glossary" ${r.section === "glossary" ? 'aria-current="page"' : ""}>术语与资料 <span>随时查</span></a></nav>
  </aside>
  <button type="button" class="nav-backdrop" data-menu-close tabindex="-1" aria-label="关闭导航遮罩"></button>
  <main id="main" class="main" tabindex="-1"><header class="topbar"><div class="topbar-left"><button type="button" class="mobile-menu icon-button" data-menu aria-controls="navigation" aria-expanded="false" aria-label="打开学习导航">☰</button><span class="breadcrumbs">电力交易 <span>/</span> ${e(r.section === "chapter" ? (chapter(r.id)?.number ?? "课程") : pageName())}</span></div><div class="top-actions"><div class="search-box"><label for="global-search" class="sr-only">搜索课程与全文</label><input id="global-search" type="search" autocomplete="off" placeholder="搜索规则、公式或模块…" value="${e(searchQuery)}"><kbd>Ctrl K</kbd><div id="search-results" class="search-results" aria-label="全文搜索结果" hidden></div></div><button type="button" class="icon-button" data-theme-toggle aria-label="切换主题">◐</button></div></header>
  ${renderPage(r)}<footer class="page-footer"><span>Power Trading Learning · 电力交易实战自学站</span><span>政策与规则检索核对至 2026-12-25</span><span>水泥厂账单与实验均为教学模拟 · 概念插画不代表精确电网接线</span></footer></main></div>
  <dialog class="image-dialog" id="image-dialog" closedby="any" aria-labelledby="image-dialog-caption"><div class="image-dialog-bar"><h2 id="image-dialog-caption"></h2><div class="image-dialog-actions"><button type="button" data-image-size aria-pressed="false">原始尺寸</button><button type="button" data-image-close aria-label="关闭图片">关闭 ×</button></div></div><div class="image-dialog-body"><img alt="" id="image-dialog-img"></div></dialog>`;

  if (existingSidebar) {
    app.querySelector(".sidebar")!.replaceWith(existingSidebar);
    existingSidebar.querySelector(".course-nav")!.scrollTop = previousNavScroll;
  }
  const sidebar = app.querySelector<HTMLElement>(".sidebar")!;
  sidebar.querySelectorAll<HTMLAnchorElement>(".primary-nav a, .resource-nav a").forEach((link) => {
    if (link.hash === `#/${r.section}`) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
  syncCourseNavigation(sidebar, r.section === "chapter" ? r.id : "", true);
  applyTheme();
  syncNavigation();
  mountCatalogs(app);
  mountGuideVisuals(app);
  decorateReading(app);
  buildToc();

  const lab = r.section === "chapter" ? chapter(r.id)?.lab : r.section === "labs" ? canonicalKind(r.id) : undefined;
  if (lab) mountLab(lab);

  if (r.section === "chapter" && r.id === "python-lab") {
    void hydratePythonCode();
  }

  const dialog = document.getElementById("image-dialog") as HTMLDialogElement | null;
  if (dialog) {
    installDialogFallback(dialog);
    dialog.addEventListener("close", () => {
      dialog.returnValue = "";
      activeImageTrigger?.focus();
    });
  }

  if (focus) {
    window.scrollTo({ top: 0, behavior: "instant" });
    document.querySelector<HTMLElement>("h1")?.focus({ preventScroll: true });
  }
  app.querySelectorAll("h1").forEach((h) => h.setAttribute("tabindex", "-1"));
}

async function hydratePythonCode(): Promise<void> {
  const host = document.getElementById("python-source-code");
  if (!host) return;
  try {
    if (pythonLabCode === null) {
      const res = await fetch("./downloads/power_market_lab.py");
      if (!res.ok) throw new Error("fetch");
      pythonLabCode = await res.text();
    }
    host.textContent = pythonLabCode;
    const pre = host.parentElement;
    if (pre && !pre.closest(".code-wrap")) decorateReading(pre.parentElement!);
  } catch {
    host.textContent = "# 未能自动加载脚本源码，请点击上方“下载 power_market_lab.py”按钮获取。";
  }
}

function renderPage(r: { section: string; id: string }): string {
  if (r.section === "overview") return renderOverview();
  if (r.section === "chapter") {
    const c = chapter(r.id);
    return c ? renderChapter(c) : notFound();
  }
  if (r.section === "knowledge") return r.id ? renderArticle(r.id) : renderLibrary();
  if (r.section === "labs") return r.id ? renderExperiment(r.id) : renderLabIndex();
  if (r.section === "map") return renderMap();
  if (r.section === "figures") return renderFigures();
  if (r.section === "glossary") return renderGlossary();
  return notFound();
}

function header(kicker: string, title: string, description: string, badges: string[] = []): string {
  const strip = badges.length
    ? `<div class="evidence-strip">${badges.map((b) => `<span class="evidence-badge${b === "公开观测价格" ? " is-teal" : b === "规则核对" ? " is-accent" : ""}">${e(b)}</span>`).join("")}</div>`
    : "";
  return `<div class="page-heading"><span class="eyebrow">${e(kicker)}</span><h1 tabindex="-1">${e(title)}</h1><p>${e(description)}</p>${strip}</div>`;
}

function renderOverview(): string {
  return `<section class="page overview-page"><div class="hero"><div class="hero-copy"><span class="eyebrow">一家水泥厂的电费账贯穿始终 · 政策检索核对至 2026-12-25</span><h1 tabindex="-1">从一笔账，<br>到一套交易策略。</h1><p class="hero-lead">站在申报截止前，只用当时真能拿到的数据，该报多少电？等月底账单出来，这套方法到底比老办法少花了多少钱、多担了多少风险？先把规则、账单和时间口径讲明白，再谈时序大模型和策略优化。</p><div class="hero-actions"><a class="primary-button" href="#/chapter/market-roles">从角色与规则开始 <span>→</span></a><a class="secondary-button" href="#/labs/settlement">先算一笔四小时账单</a></div><div class="hero-stats"><span><b>${chapters.length}</b> 章系统课程</span><span><b>${guides.length}</b> 组交互精读</span><span><b>${labKinds.length}</b> 个可算实验</span></div></div><figure class="hero-art"><img src="./images/concepts/trading-story.png" alt="概念插画：水泥厂、储能与光伏连接时点预测、概率叠层与交易审校" fetchpriority="high"><figcaption>概念插画 · 工业用电、时点预测、联合风险与交易复核（示意场景，非精确接线图）</figcaption></figure></div>
  <section class="home-section"><div class="section-title"><div><span class="eyebrow">按你的基础挑一条开始</span><h2>三种读法，同一套账本</h2></div><p>可以按推荐顺序走，也完全可以只挑眼下工作急着用的章节看。</p></div><div class="path-grid">${learningPaths.map((p, i) => `<article class="path-card"><span class="path-number">0${i + 1}</span><p class="small-label">${e(p.audience)}</p><h3>${e(p.title)}</h3><p>${e(p.description)}</p><div class="path-outcome"><b>读完能够</b><p>${e(p.outcome)}</p></div><details><summary>展开看这 ${p.ids.length} 章的先后顺序</summary><ol>${p.ids.map((id) => `<li>${chapterLink(id)}</li>`).join("")}</ol></details><a class="text-link" href="#/chapter/${p.ids[0]}">进入这条路径 →</a></article>`).join("")}</div></section>
  <section class="home-section"><div class="section-title"><div><span class="eyebrow">先想清楚问题，再挑模型</span><h2>四个阶段分别解决什么？</h2></div><a class="text-link" href="#/map">查看各阶段怎么衔接 →</a></div><div class="chapter-story">${[
    ["market-roles", "01–03", "电费账单到底怎么算？", "分清发电侧、售电公司与一/二级用户，搞懂阻塞电价、代理购电和 13,710 元四小时账单。", "市场与结算"],
    ["asof-cutoff", "04–06", "模型是不是偷看了未来？", "对齐数据发布时间、入库时间和决策截止时间，学会防泄漏测试、公平基线对比与分位数风险。", "数据与预测"],
    ["decision-opt", "07–08", "预测准了，策略怎么就赚了？", "用 CVaR 管住极端高价风险，算清粉磨排产、储能充放和虚拟电厂响应，学会区分真漂移与假告警。", "策略与上线"],
    ["audit-replay", "09–12", "怎样证明这套方法真能落地？", "五张表全程留痕、把省钱拆成 A/B/C/D 四个来源，配八周上手路线和能直接跑的 Python 对账脚本。", "回放与核验"],
  ].map(([id, no, q, copy, label]) => `<a href="#/chapter/${id}" class="story-card"><div><span>${no}</span><small>${label}</small></div><h3>${q}</h3><p>${copy}</p><b>进入这一阶段 ↗</b></a>`).join("")}</div></section>
  <section class="home-section starter-lab"><div><span class="eyebrow">用一个小实验找找感觉</span><h2>09:25 发布的天气预报，<br>09:30 申报能用吗？</h2><p>气象台“发布了”不等于你的系统“收到了”。改一改截止时刻，或者把晚到的预报篡改成 99℃，亲眼看看“入库时间不晚于截止时间”这条规则怎样拦住偷看未来的行为。</p><a class="primary-button" href="#/labs/asof">打开截止时点实验 →</a></div><div class="time-example"><div><span>07:10</span><b>预报 v1 入库</b><small>32℃ · 09:30 申报时可用</small></div><div><span>09:25</span><b>预报 v2 外部发布</b><small>网上有了，但你的库里还没有</small></div><div class="is-late"><span>09:35</span><b>预报 v2 入库</b><small>36℃ · 09:30 的模型绝不能看</small></div></div></section>
  <div class="reading-note"><b>给第一次打开这个网站的你</b><p>如果只有今晚一个小时：先读第 03 章把 18:00 那笔账自己按计算器算一遍，再去第 11 章下载 Python 脚本跑一下（7 行结果，每行都在正文里解释了）。想系统转行或入职：按第 10 章的八周路线走，最后用第 09 章的上线门槛自查。本站所有实验都不连真实交易接口，教学合成数据和官方公开电价都分开标注。</p><a href="#/chapter/python-lab">查看并下载零依赖 Python 核验脚本 →</a></div></section>`;
}

function renderObjectives(c: Chapter, compact: boolean): string {
  const body = `<ul>${c.objectives.map((x) => `<li>${e(x)}</li>`).join("")}</ul>${c.prerequisites.length ? `<p>先修：${c.prerequisites.map((id) => chapterLink(id)).join(" · ")}</p>` : "<p>无需先学电力市场细节，从这里开始即可。</p>"}`;
  return compact
    ? `<details class="learning-objectives learning-objectives-compact"><summary>本章学习目标与先修 <span>${c.objectives.length} 个目标</span></summary>${body}</details>`
    : `<div class="learning-objectives"><b>学完这一单元，你能够</b>${body}</div>`;
}

function renderExtraSections(c: Chapter): string {
  if (c.id === "decision-opt") {
    return `<section class="reading-section"><h2>继续动手：粉磨排产与储能履约实验</h2><div class="lab-link-grid"><a class="article-card" href="#/labs/mill"><span>动手实验 · 排产与交货约束</span><h3>水泥粉磨排产：电价低就一定该开机吗</h3><p>点击 4 个时段块切换启停，看看只买便宜电为什么会在第 2 小时交货时缺货，以及最小开机 2 小时怎样改变最优解。</p><b>打开实验 →</b></a><a class="article-card" href="#/labs/storage"><span>动手实验 · 储能损耗与虚拟电厂</span><h3>储能套利与虚拟电厂履约核查</h3><p>算清充 1 MWh 只剩 0.81 MWh 的账（默认参数下放电价低于 272.22 元/MWh 就亏本），并理解 VPP 为什么“平均达标”照样算违约。</p><b>打开实验 →</b></a></div></section>`;
  }
  if (c.id === "python-lab") {
    return `<div class="download-bar"><p><strong>power_market_lab.py</strong> · 只用 Python 标准库（3.8+ 即可），不用 pip 安装任何包，直接复跑本站核心算例核对。</p><a class="primary-button" href="./downloads/power_market_lab.py" download="power_market_lab.py">下载脚本 (.py)</a></div><section class="reading-section"><h2>完整脚本源码（也可下载后用编辑器打开）</h2><pre><code id="python-source-code">正在加载 power_market_lab.py …</code></pre></section>`;
  }
  if (c.id === "answers-sources") {
    return `<section class="reading-section"><h2>全站术语速查表（${glossary.length} 条）</h2><p>点“去哪一章细讲”可跳到对应章节；价差符号本站统一按“实时 − 日前”（P_RT − P_DA）定义，读外部文献时记得先看作者怎么定义正负号。</p><div class="table-scroll" role="region" tabindex="0"><table><thead><tr><th>术语名称</th><th>符号 / 英文缩写</th><th>大白话解释</th><th>细讲章节</th></tr></thead><tbody>${glossary.map((x) => `<tr><td><b>${e(x.term)}</b></td><td>${x.symbol ? `<code>${e(x.symbol)}</code>` : "—"}</td><td>${e(x.definition)}</td><td><a href="#/chapter/${e(x.target)}">去第 ${e(chapter(x.target)?.number ?? "")} 章 →</a></td></tr>`).join("")}</tbody></table></div></section><section class="reading-section"><h2>一手政策与原始资料入口（${primarySources.length} 组）</h2><p>以下链接均已实测可访问（部分期刊 DOI 有反爬限制的，正文给了可直接打开的公开全文链接）。</p><div class="table-scroll" role="region" tabindex="0"><table><thead><tr><th>想查什么</th><th>直接点开原文</th><th>重点看哪里 / 核查提示</th></tr></thead><tbody>${primarySources.map((g) => `<tr><td>${e(g.purpose)}</td><td>${g.items.map((it) => `<a href="${e(it.url)}" target="_blank" rel="noopener noreferrer">${e(it.label)}</a>`).join(" · ")}</td><td>${e(g.focus)}</td></tr>`).join("")}</tbody></table></div></section>`;
  }
  return "";
}

function renderChapter(c: Chapter): string {
  const g = guide(c.id);
  const index = chapters.findIndex((x) => x.id === c.id);
  return `<section class="page lesson-page">${header(`${c.module} · 第 ${c.number} 章 · 建议 ${c.minutes} 分钟`, c.title, c.subtitle, c.evidence)}${renderSiblingTopics(c.id)}<div class="reader-grid"><article class="lesson-content" data-reading>${renderObjectives(c, !!g)}${!g ? renderFoundationVisual(c.id) : ""}<div class="prose">${markdown(foundationText[c.id] ?? "")}</div>${renderExtraSections(c)}${g ? renderGuide(g) : ""}${c.lab ? `<section id="lesson-lab" class="reading-section"><span class="eyebrow">把概念代入数字</span>${renderLab(c.lab)}</section>` : ""}${c.articleIds.length ? `<section class="reading-section" id="further-reading"><h2>继续展开到深度导读</h2><div class="related-articles">${c.articleIds.map((id) => articleCard(id)).join("")}</div></section>` : ""}<nav class="lesson-pagination" aria-label="前后单元">${index ? chapterLink(chapters[index - 1].id, `← 上一单元：${chapters[index - 1].title}`) : "<span></span>"}${index < chapters.length - 1 ? chapterLink(chapters[index + 1].id, `下一单元：${chapters[index + 1].title} →`) : '<a href="#/overview">返回学习总览 →</a>'}</nav></article><aside class="reading-aside"><div class="toc-box"><span class="eyebrow">本页目录</span><nav id="page-toc" aria-label="本页目录"></nav></div><a class="aside-link" href="#/map">查看全篇主线 →</a></aside></div></section>`;
}

function articleCard(id: string): string {
  const item = knowledge.find((x) => x.id === id);
  return `<a class="article-card" href="#/knowledge/${e(id)}"><span>${e(item?.section ?? "导读")}</span><h3>${e(item?.title ?? id.replace(/-/g, " "))}</h3><p>${e(item?.summary ?? "展开查看公式口径、输入输出与实操细节。")}</p><b>打开导读 ↗</b></a>`;
}

function renderLibrary(): string {
  return `<section class="page">${header("按专题拆开揉碎讲", "深度导读", "16 篇专题长文，把安徽最新规则、历史数据时点回连、时序大模型基准、CVaR 风险优化和五表回放追踪讲透。全部纳入顶部全文搜索。")}<div class="library-toolbar"><label>搜索导读关键词<input id="library-filter" type="search" placeholder="例如：CVaR、泄漏、参考点、Chronos"></label><label>按主题分类<select id="library-chapter"><option value="all">全部主题</option><option value="主线">主线</option><option value="规则与电价">规则与电价</option><option value="数据与预测">数据与预测</option><option value="策略与上线">策略与上线</option></select></label></div><div id="library-results">${libraryResults()}</div></section>`;
}

function libraryResults(query = "", section = "all"): string {
  if (knowledgeState === "error") return loadError();
  if (!knowledge.length) return '<p class="loading-card" role="status">正在载入导读目录…</p>';
  const items = knowledge.filter(
    (x) =>
      (section === "all" || x.section === section) &&
      `${x.title} ${x.summary ?? ""} ${articles.get(x.id) ?? ""}`.toLowerCase().includes(query.toLowerCase()),
  );
  if (!items.length) return '<p class="empty-state">没有匹配的文章。试试更短的词，或选择“全部模块”。</p>';
  const groups = [...new Set(items.map((x) => x.section))];
  return `<p class="result-count" aria-live="polite">找到 ${items.length} 篇导读</p>${groups.map((s) => `<section class="library-group"><h2>${e(s)}</h2><div class="article-grid">${items.filter((x) => x.section === s).map((x) => articleCard(x.id)).join("")}</div></section>`).join("")}`;
}

function renderArticle(id: string): string {
  const item = knowledge.find((x) => x.id === id);
  const raw = articles.get(id);
  if (!item) {
    return knowledgeState === "loading"
      ? `<section class="page"><p role="status">正在载入导读…</p></section>`
      : knowledgeState === "error"
        ? `<section class="page">${loadError()}</section>`
        : notFound();
  }
  if (!raw) {
    return `<section class="page">${header(item.section, item.title, item.summary ?? "")}${knowledgeState === "error" ? loadError() : '<p role="status">正在载入正文…</p>'}</section>`;
  }
  const same = knowledge.filter((x) => x.section === item.section);
  const idx = same.indexOf(item);
  return `<section class="page article-page"><a class="back-link" href="#/knowledge">← 返回深度导读</a>${header(`${item.section} · 专题精读`, item.title, item.summary ?? "")}<div class="reader-grid"><article class="lesson-content" data-reading><div class="article-origin">配套专题导读 · 政策与规则检索核对至 2026-12-25 · 约 ${Math.max(4, Math.ceil(stripFrontMatter(raw).length / 450))} 分钟阅读 · <a href="#/chapter/${e(item.chapter)}">回到对应章节 →</a></div><div class="prose">${markdown(raw)}</div><nav class="lesson-pagination" aria-label="相邻导读">${idx > 0 ? `<a href="#/knowledge/${e(same[idx - 1].id)}">← ${e(same[idx - 1].title)}</a>` : '<a href="#/knowledge">返回导读目录</a>'}${idx < same.length - 1 ? `<a href="#/knowledge/${e(same[idx + 1].id)}">${e(same[idx + 1].title)} →</a>` : `<a href="#/chapter/${e(item.chapter)}">回到对应章节 →</a>`}</nav></article><aside class="reading-aside"><div class="toc-box"><span class="eyebrow">本篇目录</span><nav id="page-toc" aria-label="本篇目录"></nav></div><a class="aside-link" href="#/chapter/${e(item.chapter)}">对应章节与实验 →</a></aside></div></section>`;
}

function renderLabIndex(): string {
  return `<section class="page catalog-page">${header("先看过程，再动手计算", "交互实验室", "8 个可复算实验，覆盖出清阻塞、三段账单、截止防泄漏、Pinball、CVaR、粉磨移峰、储能效率与漂移分诊。")}${renderLabCatalog(labKinds)}</section>`;
}

function renderExperiment(id: string): string {
  id = canonicalKind(id);
  const l = labKinds.find((x) => x.id === id);
  if (!l) return notFound();
  return `<section class="page experiment-page"><a class="back-link" href="#/labs">← 返回全部交互实验</a>${header("动手改参数看结果", l.title, l.question, ["教学模拟"])}${renderLab(id)}<a class="text-link" href="#/knowledge/${e(l.article)}">读完实验不过瘾？看这篇配套深度导读 →</a></section>`;
}

function renderMap(): string {
  return `<section class="page">${header("把全篇接起来", "四段主线怎样回答同一笔业务账", "看清楚每一段拿什么输入、用什么方法、最后交出什么成果，以及哪一步最容易掉链子。")}<div class="concept-map">${[
    ["market-roles", "市场与结算", "市场成员身份 + 现行规则版本 + 输电约束 + 量价申报", "机组组合/经济调度逻辑 + 三段式与零售结算公式", "算出一笔能和结算单对得上的账，说清偏差亏在哪"],
    ["asof-cutoff", "数据与预测", "带入库时间戳的历史表 + 数据冻结截止时刻", "as-of 时点回连 + 传统强基线 + 时序大模型 + 分位数/情景生成", "交出一份不偷看未来、能和基线公平比较的概率预测"],
    ["decision-opt", "策略与上线", "联合价格/负荷情景 + 风险权重 λ + 设备物理约束", "CVaR 风险优化 / 粉磨排产 / 储能充放 / 漂移分诊", "交出一份不违反交货与库容硬约束、经人工审批可执行的建议"],
    ["audit-replay", "回放与核验", "五张业务表的关联主键 + 一次只改一个变量的对照组", "A/B/C/D 损益拆解 / 三张成绩单 / 五道上线硬门槛", "交出一份别人能原样重跑、每个数字都查得到来源的验收包"],
  ].map(([id, label, input, model, output], i) => `<article class="map-row"><a href="#/chapter/${id}" class="map-chapter"><span>0${i + 1}</span><b>${label}</b></a><div><small>这一段拿什么输入</small><p>${input}</p></div><div><small>用什么方法 → 交出什么</small><h3>${model}</h3><p>${output}</p></div></article>`).join("")}</div><section class="home-section"><h2>三次最容易掉链子的交接</h2><div class="pitfall-grid"><div class="pitfall"><h3>从规则到数据（第 01～04 章）</h3><p>先用书面规则把颗粒度（24 点还是 96 点）、结算参考价和数据可用时间定死，再让模型去训练。口径没对齐就喂数据，模型学得越快错得越离谱。</p></div><div class="pitfall"><h3>从预测到策略（第 05～07 章）</h3><p>每个小时单独看分位数漂亮，不等于两小时拼起来的风险小；MAE 最低的模型，碰上尖峰电价也可能账单最贵。策略层必须直接拿结算公式算账。</p></div><div class="pitfall"><h3>从建议到执行（第 07～09 章）</h3><p>库存不够、设备不能停这类物理硬约束一旦违反，直接拦截，不许带病下发。模型建议量、人工批准量、实际成交量必须分开记，AI 永远不替你直接点下单按钮。</p></div></div></section></section>`;
}

function renderFigures(): string {
  return `<section class="page figures-page">${header("先看画面，再看精确结构", "图解画廊", "5 张概念插画帮你建立画面直觉，8 张精确结构图把公式和逻辑画清楚。可以按主题或图的类型筛选。")}${renderFigureGallery()}</section>`;
}

function renderGlossary(): string {
  return `<section class="page">${header("查一个词，回到它所在的场景", "术语与一手资料", `用大白话解释 ${glossary.length} 个高频名词和符号（注意本站价差统一用“实时减日前”，即 P_RT − P_DA），下方附 ${primarySources.length} 组已逐一点开核查的一手政策与资料入口。`)}<div class="glossary-grid">${glossary.map((x) => `<a href="#/chapter/${e(x.target)}" class="glossary-card"><h2>${e(x.term)}${x.symbol ? ` · ${e(x.symbol)}` : ""}</h2><p>${e(x.definition)}</p><small>去对应章节看完整例子 →</small></a>`).join("")}</div><section class="home-section"><h2>一手资料速查（点击新窗口打开原文）</h2><div class="table-scroll" role="region" tabindex="0"><table><thead><tr><th>想查什么</th><th>直接入口</th><th>重点看哪里 / 核查提示</th></tr></thead><tbody>${primarySources.map((g) => `<tr><td>${e(g.purpose)}</td><td>${g.items.map((it) => `<a href="${e(it.url)}" target="_blank" rel="noopener noreferrer">${e(it.label)}</a>`).join(" · ")}</td><td>${e(g.focus)}</td></tr>`).join("")}</tbody></table></div></section></section>`;
}

function notFound(): string {
  return `<section class="page empty-state">${header("页面未找到", "这个入口暂时没有对应内容", "可以回到学习总览，或使用顶部 Ctrl+K 全站搜索。")}<a class="primary-button" href="#/overview">返回学习总览 →</a></section>`;
}

function loadError(): string {
  return '<div class="reading-note" role="alert"><b>导读加载未完成</b><p>请检查本地服务是否仍在运行，然后重试。课程与实验仍可使用。</p><button type="button" class="secondary-button" data-retry>重新加载导读</button></div>';
}

function buildToc(): void {
  const target = document.getElementById("page-toc");
  if (!target) return;
  const headings = [...app.querySelectorAll<HTMLElement>("[data-reading] h2")].filter((h) => !h.closest("[hidden]"));
  headings.forEach((h, i) => {
    h.id = h.id || `reading-${i}`;
  });
  target.innerHTML = headings.map((h) => `<button type="button" data-scroll="${h.id}">${e(h.textContent ?? "")}</button>`).join("");
  if (typeof IntersectionObserver === "undefined") return;
  tocObserver = new IntersectionObserver(
    (entries) => {
      const top = entries.filter((x) => x.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
      if (!top) return;
      target.querySelectorAll("button").forEach((b) => b.classList.toggle("active", b.dataset.scroll === top.target.id));
    },
    { rootMargin: "-90px 0px -65% 0px" },
  );
  headings.forEach((h) => tocObserver?.observe(h));
}

function search(): void {
  const input = document.querySelector<HTMLInputElement>("#global-search");
  const host = document.getElementById("search-results");
  if (!input || !host) return;
  searchQuery = input.value;
  const q = searchQuery.trim().toLowerCase();
  if (!q) {
    host.hidden = true;
    host.innerHTML = "";
    return;
  }
  const records = [
    ...chapters.map((c) => ({ title: c.title, description: c.subtitle, text: `${foundationText[c.id] ?? ""} ${JSON.stringify(guide(c.id) ?? {})}`, url: `#/chapter/${c.id}`, type: c.number })),
    ...knowledge.map((k) => ({ title: k.title, description: k.summary ?? "", text: articles.get(k.id) ?? "", url: `#/knowledge/${k.id}`, type: "导读" })),
    ...labKinds.map((l) => ({ title: l.title, description: l.question, text: `${l.id} ${l.source}`, url: `#/labs/${l.id}`, type: "实验" })),
    ...glossary.map((g) => ({ title: g.term, description: g.definition, text: g.symbol ?? "", url: `#/chapter/${g.target}`, type: "术语" })),
  ];
  const matches = records
    .map((x) => ({
      ...x,
      score:
        (x.title.toLowerCase().includes(q) ? 100 : 0) +
        (x.description.toLowerCase().includes(q) ? 30 : 0) +
        (x.text.toLowerCase().includes(q) ? 10 : 0),
    }))
    .filter((x) => x.score)
    .sort((a, b) => b.score - a.score)
    .slice(0, 10);
  host.hidden = false;
  host.innerHTML = matches.length
    ? `<p class="search-label">课程、导读与实验匹配</p>${matches.map((x) => `<a href="${x.url}"><small>${e(x.type)}</small><span><b>${e(x.title)}</b><em>${e(x.description)}</em></span></a>`).join("")}`
    : '<p class="search-label">没有找到结果。试试“CVaR”“账单”“泄漏”“粉磨”。</p>';
}

async function loadKnowledge(): Promise<void> {
  knowledgeState = "loading";
  try {
    const res = await fetch("./knowledge/manifest.json");
    if (!res.ok) throw new Error("manifest");
    const list = (await res.json()) as KnowledgeItem[];
    knowledge = list.filter((x) => typeof x.id === "string" && typeof x.file === "string" && !x.file.includes(".."));
    const results = await Promise.allSettled(
      knowledge.map(async (x) => {
        const response = await fetch(`./knowledge/${encodeURIComponent(x.file)}`);
        if (!response.ok) throw new Error(x.id);
        articles.set(x.id, await response.text());
      }),
    );
    knowledgeState = results.some((x) => x.status === "rejected") ? "error" : "ready";
    const position = (x: KnowledgeItem) => Number(articles.get(x.id)?.match(/^order:\s*(\d+)/m)?.[1] ?? 100);
    const sections = ["主线", "规则与电价", "数据与预测", "策略与上线"];
    knowledge.sort((a, b) => sections.indexOf(a.section) - sections.indexOf(b.section) || position(a) - position(b));
    if (route().section === "knowledge") render();
    else {
      document.querySelectorAll<HTMLElement>(".related-articles").forEach((host) => {
        const c = route().section === "chapter" ? chapter(route().id) : undefined;
        if (c) host.innerHTML = c.articleIds.map(articleCard).join("");
      });
    }
    if (searchQuery) search();
  } catch {
    knowledgeState = "error";
    if (route().section === "knowledge") render();
  }
}

function syncNavigation(): void {
  const mobile = matchMedia("(max-width: 900px)").matches;
  if (!mobile) {
    document.body.classList.remove("nav-open");
    document.querySelector("[data-menu]")?.setAttribute("aria-expanded", "false");
  }
  const nav = document.querySelector<HTMLElement>(".sidebar");
  if (nav) nav.inert = mobile && !document.body.classList.contains("nav-open");
  const tabs = document.querySelector("[role=tablist]");
  tabs?.setAttribute("aria-orientation", matchMedia("(max-width: 760px)").matches ? "horizontal" : "vertical");
}

function closeMenu(): void {
  document.body.classList.remove("nav-open");
  syncNavigation();
  const button = document.querySelector<HTMLButtonElement>("[data-menu]");
  button?.setAttribute("aria-expanded", "false");
  button?.focus();
}

document.addEventListener("click", (event) => {
  const target = event.target instanceof Element ? event.target : null;
  if (!target) return;
  if (target.closest("[data-theme-toggle]")) {
    const values: Preferences["theme"][] = ["system", "light", "dark"];
    preferences.theme = values[(values.indexOf(preferences.theme) + 1) % values.length];
    savePreferences(preferences);
    applyTheme();
  }
  if (target.closest("[data-menu]")) {
    document.body.classList.add("nav-open");
    syncNavigation();
    document.querySelector("[data-menu]")?.setAttribute("aria-expanded", "true");
    document.querySelector<HTMLButtonElement>(".mobile-close")?.focus();
  }
  if (target.closest("[data-menu-close]")) closeMenu();
  if (document.body.classList.contains("nav-open") && target.closest('.sidebar a[href^="#/"]')) closeMenu();
  const mod = target.closest<HTMLElement>("[data-module]");
  if (mod) selectModule(Number(mod.dataset.module));
  if (target.closest("[data-check]")) {
    const g = guide(route().id);
    if (g) checkGuide(g);
  }
  const scroll = target.closest<HTMLElement>("[data-scroll]");
  if (scroll) {
    const heading = document.getElementById(scroll.dataset.scroll!);
    let parent = heading?.parentElement;
    while (parent) {
      if (parent instanceof HTMLDetailsElement) parent.open = true;
      parent = parent.parentElement;
    }
    heading?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth", block: "start" });
    heading?.setAttribute("tabindex", "-1");
    heading?.focus({ preventScroll: true });
  }
  const image = target.closest<HTMLElement>("[data-image]");
  if (image) {
    activeImageTrigger = image;
    const img = document.querySelector<HTMLImageElement>("#image-dialog-img")!;
    img.src = image.dataset.image!;
    img.alt = image.dataset.caption ?? "";
    document.getElementById("image-dialog-caption")!.textContent = image.dataset.caption ?? "";
    const dialog = document.querySelector<HTMLDialogElement>("#image-dialog")!;
    dialog.classList.remove("actual-size");
    const sizeButton = dialog.querySelector<HTMLButtonElement>("[data-image-size]")!;
    sizeButton.textContent = "原始尺寸";
    sizeButton.setAttribute("aria-pressed", "false");
    dialog.showModal();
  }
  if (target.closest("[data-image-size]")) {
    const dialog = document.querySelector<HTMLDialogElement>("#image-dialog")!;
    const actual = dialog.classList.toggle("actual-size");
    const button = dialog.querySelector<HTMLButtonElement>("[data-image-size]")!;
    button.textContent = actual ? "适应窗口" : "原始尺寸";
    button.setAttribute("aria-pressed", String(actual));
  }
  if (target.closest("[data-image-close]")) document.querySelector<HTMLDialogElement>("#image-dialog")?.close();
  if (target.closest("[data-retry]")) void loadKnowledge();
  if (!target.closest(".search-box")) document.getElementById("search-results")?.setAttribute("hidden", "");
});

document.addEventListener("input", (event) => {
  const input = event.target as HTMLInputElement;
  if (input.id === "global-search") search();
  if (input.id === "library-filter") filterLibrary();
});
document.addEventListener("change", (event) => {
  if ((event.target as HTMLElement).id === "library-chapter") filterLibrary();
});
function filterLibrary(): void {
  const host = document.getElementById("library-results");
  if (host) {
    host.innerHTML = libraryResults(
      (document.getElementById("library-filter") as HTMLInputElement)?.value ?? "",
      (document.getElementById("library-chapter") as HTMLSelectElement)?.value ?? "all",
    );
  }
}

document.addEventListener("keydown", (event) => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
    event.preventDefault();
    if (document.body.classList.contains("nav-open")) closeMenu();
    document.querySelector<HTMLInputElement>("#global-search")?.focus();
  }
  if (event.key === "Escape") {
    const results = document.getElementById("search-results");
    const focusWasInResults = results?.contains(document.activeElement);
    results?.setAttribute("hidden", "");
    if (focusWasInResults) document.querySelector<HTMLInputElement>("#global-search")?.focus();
    if (document.body.classList.contains("nav-open")) closeMenu();
  }
  const target = event.target instanceof HTMLElement ? event.target : document.body;
  if (target.matches("[data-module]") && ["ArrowDown", "ArrowUp", "ArrowRight", "ArrowLeft", "Home", "End"].includes(event.key)) {
    event.preventDefault();
    const count = document.querySelectorAll("[data-module]").length;
    selectModule(
      event.key === "Home"
        ? 0
        : event.key === "End"
          ? count - 1
          : Number(target.dataset.module) + (["ArrowDown", "ArrowRight"].includes(event.key) ? 1 : -1),
      true,
    );
  }
  if (target.id === "global-search" && ["Enter", "ArrowDown"].includes(event.key)) {
    const first = document.querySelector<HTMLAnchorElement>("#search-results:not([hidden]) a");
    if (first) {
      event.preventDefault();
      event.key === "Enter" ? first.click() : first.focus();
    }
  }
});

matchMedia("(max-width: 900px)").addEventListener("change", syncNavigation);
matchMedia("(max-width: 760px)").addEventListener("change", syncNavigation);
window.addEventListener("hashchange", () => {
  searchQuery = "";
  render(true);
});
window.addEventListener("storage", (ev) => {
  if (ev.key === key) {
    const next = loadPreferences();
    preferences.theme = next.theme;
    applyTheme();
  }
});
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
  if (preferences.theme === "system") applyTheme();
});
document.querySelector(".skip-link")?.addEventListener("click", (event) => {
  event.preventDefault();
  document.getElementById("main")?.focus();
});

render();
void loadKnowledge();
