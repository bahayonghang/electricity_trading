import {mountPractice} from "./practice";
import "./styles.css";
import {
  chapters,
  LEGACY_CHAPTER_ALIASES,
  glossary,
  learningPaths,
  primarySources,
  type Chapter,
} from "./content";
import { marketDataGuides } from "./guides/marketData";
import { strategyOpsGuides } from "./guides/strategyOps";
import { renderGuide, selectModule, checkGuide, mountGuideVisuals } from "./guide-view";
import { renderFoundationVisual, renderInlineDiagram, diagrams } from "./guide-visuals";
import { renderCourseNavigation, syncCourseNavigation, renderStageProgress } from "./navigation";
import { renderLabCatalog, renderFigureGallery, mountCatalogs } from "./catalogs";
import { renderLab, mountLab, disposeLabs, labKinds, canonicalKind } from "./lab-view";
import {
  markdown,
  mathHtml,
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
const chapter = (id: string) => chapters.find((c) => c.id === (LEGACY_CHAPTER_ALIASES[id] ?? id));
const guide = (id: string) => guides.find((g) => g.chapterId === id);
const chapterLink = (id: string, label?: string) => {
  const target = chapter(id);
  const canonicalId = target?.id ?? id;
  return `<a href="#/chapter/${e(canonicalId)}">${e(label ?? target?.title ?? id)}</a>`;
};

let knowledge: KnowledgeItem[] = [];
const articles = new Map<string, string>();
let knowledgeState: "loading" | "ready" | "error" = "loading";

const chapterMarkdown = new Map<string, string>();
const chapterLoading = new Set<string>();
const chapterFailed = new Set<string>();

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
  const section = parts[0];
  const rawId = parts[1] ?? "";
  const id = section === "chapter" && LEGACY_CHAPTER_ALIASES[rawId] ? LEGACY_CHAPTER_ALIASES[rawId] : rawId;
  return { section, id };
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

async function ensureChapterLoaded(c: Chapter): Promise<void> {
  if (chapterMarkdown.has(c.id) || chapterLoading.has(c.id)) return;
  chapterLoading.add(c.id);
  chapterFailed.delete(c.id);
  try {
    const res = await fetch(`./chapters/${encodeURIComponent(c.file)}`);
    if (!res.ok) throw new Error(c.id);
    const raw = await res.text();
    chapterMarkdown.set(c.id, raw);
  } catch {
    chapterFailed.add(c.id);
  } finally {
    chapterLoading.delete(c.id);
    const cur = route();
    if (cur.section === "chapter" && cur.id === c.id) {
      render();
    } else if (searchQuery) {
      search();
    }
  }
}

async function warmAllChapters(): Promise<void> {
  await Promise.allSettled(chapters.map((c) => ensureChapterLoaded(c)));
}

function renderChapterBody(raw: string): { html: string; embeddedLabs: Set<string> } {
  const embeddedLabs = new Set<string>();
  let html = markdown(raw);
  html = html.replace(
    /<div data-embed-figure="([a-z0-9-]+)"><\/div>/g,
    (_, figId: string) => renderInlineDiagram(figId),
  );
  html = html.replace(
    /<div data-embed-lab="([a-z0-9-]+)"><\/div>/g,
    (_, labId: string) => {
      const kind = canonicalKind(labId);
      embeddedLabs.add(kind);
      return `<div class="inline-lab-embed">${renderLab(kind)}</div>`;
    },
  );
  return { html, embeddedLabs };
}

function render(focus = false): void {
  const r = route();
  if (r.section === "chapter") {
    const target = chapter(r.id);
    if (target && !chapterMarkdown.has(target.id)) {
      void ensureChapterLoaded(target);
    }
  }

  const existingSidebar = app.querySelector<HTMLElement>(".sidebar");
  const previousNavScroll = existingSidebar?.querySelector(".course-nav")?.scrollTop ?? 0;
  disposeLabs();
  activeImageTrigger = null;
  tocObserver?.disconnect();
  document.body.classList.remove("nav-open");
  document.title = `${pageName()} · Power Trading Learning`;
  app.innerHTML = `<div class="app-shell"><aside class="sidebar" id="navigation" aria-label="学习导航"><a class="brand" href="#/overview"><img class="brand-mark" src="./images/brand/market-mark.png" width="44" height="44" alt=""><span><b>Power Trading</b><small>从一笔账到一套策略</small></span></a><button class="mobile-close" type="button" data-menu-close aria-label="关闭导航">关闭 ×</button>
  <nav class="primary-nav"><a href="#/overview" ${r.section === "overview" ? 'aria-current="page"' : ""}>学习总览 <span>起点</span></a><a href="#/map" ${r.section === "map" ? 'aria-current="page"' : ""}>全篇主线 <span>七个阶段</span></a></nav>
  <nav class="course-nav" aria-label="课程主题">${renderCourseNavigation(r.section === "chapter" ? r.id : "")}</nav>
  <nav class="resource-nav"><a href="#/knowledge" ${r.section === "knowledge" ? 'aria-current="page"' : ""}>深度导读 <span>${knowledge.length || 16} 篇</span></a><a href="#/labs" ${r.section === "labs" ? 'aria-current="page"' : ""}>交互实验 <span>${labKinds.length} 个</span></a><a href="#/figures" ${r.section === "figures" ? 'aria-current="page"' : ""}>图解画廊 <span>${diagrams.length} 张</span></a><a href="#/glossary" ${r.section === "glossary" ? 'aria-current="page"' : ""}>术语与资料 <span>随时查</span></a></nav>
  </aside>
  <button type="button" class="nav-backdrop" data-menu-close tabindex="-1" aria-label="关闭导航遮罩"></button>
  <main id="main" class="main" tabindex="-1"><header class="topbar"><div class="topbar-left"><button type="button" class="mobile-menu icon-button" data-menu aria-controls="navigation" aria-expanded="false" aria-label="打开学习导航">☰</button><span class="breadcrumbs">电力交易 <span>/</span> ${e(r.section === "chapter" ? (chapter(r.id)?.number ?? "课程") : pageName())}</span></div><div class="top-actions"><div class="search-box"><label for="global-search" class="sr-only">搜索课程与全文</label><input id="global-search" type="search" autocomplete="off" placeholder="搜索规则、公式或模块…" value="${e(searchQuery)}"><kbd>Ctrl K</kbd><div id="search-results" class="search-results" aria-label="全文搜索结果" hidden></div></div><button type="button" class="icon-button" data-theme-toggle aria-label="切换主题">◐</button></div></header>
  ${renderPage(r)}<footer class="page-footer"><span>Power Trading Learning · 电力交易与工业时序大模型完整教程</span><span>规则核验时点与适用范围见各篇正文</span><span>江淮水泥账单与实验均为教学模拟 · 概念插画不代表精确电网接线</span></footer></main></div>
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
  mountPractice(app);
  decorateReading(app);
  buildToc();

  // Mount every interactive lab rendered on the current page (both inline-embedded and standalone).
  const presentLabs = new Set<string>();
  app.querySelectorAll<HTMLElement>(".pt-lab[data-lab]").forEach((el) => {
    if (el.dataset.lab) presentLabs.add(el.dataset.lab);
  });
  presentLabs.forEach((kind) => mountLab(kind));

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
  return `<section class="page overview-page"><div class="hero"><div class="hero-copy"><span class="eyebrow">电力交易自学课 · 从零入门</span><h1 tabindex="-1">从一笔账，<br>到一套交易策略。</h1><p class="hero-lead">一台磨机开十五分钟，用掉多少度电？从读电表开始，跟着一座工厂看懂供电、交易和结算，再用真实数据与模拟账单比较预测和决策。首周无需编程。</p><div class="hero-actions"><a class="primary-button" href="#/chapter/meter">从一度电开始 <span>→</span></a><a class="secondary-button" href="#/labs/settlement">动手算四小时账单</a></div><div class="hero-stats"><span><b>${chapters.length}</b> 章渐进教程</span><span><b>${labKinds.length}</b> 个交互沙盘</span><span><b>${diagrams.length}</b> 张双主题图解</span></div></div><figure class="hero-art is-raster-paper"><img src="./images/concepts/trading-story.webp" alt="概念插画：水泥厂、储能与光伏连接时点预测、概率叠层与交易审校" fetchpriority="high"><figcaption>概念插画 · 工业用电、时点预测、联合风险与交易复核（示意场景，非精确接线图）</figcaption></figure></div>
  <section class="home-section"><div class="section-title"><div><span class="eyebrow">按你的基础挑一条开始</span><h2>选择你的学习路径</h2></div><p>先读每课的小例子，想知道公式怎样得出时再打开推导。</p></div><div class="path-grid">${learningPaths.map((p, i) => `<article class="path-card"><span class="path-number">0${i + 1}</span><p class="small-label">${e(p.audience)}</p><h3>${e(p.title)}</h3><p>${e(p.description)}</p><div class="path-outcome"><b>读完能够</b><p>${e(p.outcome)}</p></div><details><summary>展开看这 ${p.ids.length} 章的先后顺序</summary><ol>${p.ids.map((id) => `<li>${chapterLink(id)}</li>`).join("")}</ol></details><a class="text-link" href="#/chapter/${p.ids[0]}">进入这条路径 →</a></article>`).join("")}</div></section>
  <section class="home-section"><div class="section-title"><div><span class="eyebrow">从电表走到研究课</span><h2>带着问题往下读</h2></div><a class="text-link" href="#/map">查看课程地图 →</a></div><div class="chapter-story">${[
    ["meter","00A–C","电表与电网有什么关系？","把功率换成电量，比较晴天和阴天的净负荷，沿着工厂的电费单找出价格的来源。","从零开始"],
    ["market-roles", "01–04", "一、市场与账单怎么算？", "走完一度电的全周期时间轴，搞懂发电阶梯报价与负电价、两区 LP 阻塞、中长期 24h 曲线分解以及代理购电、零售与批发三张账。", "规则与结算"],
    ["asof-cutoff", "05–06", "二、模型有没有偷看未来？", "从水泥窑 f-CaO 化验延迟迁移到四时钟 as-of 回连与变形测试，在同一快照下公平对比季节基线、LEAR、LightGBM 与 Chronos-2。", "时点与预测"],
    ["quantiles-risk", "07–09", "三、不确定性怎么变成最优动作？", "用双恒等式算清 155.375 元协方差，掌握 CVaR 双切换点与超额偏差收益回收护栏，用 MILP 联动水泥粉磨排产、储能与日前报单。", "风险与策略"],
    ["drift-ops", "10–11", "四、线上怎么分诊、回放怎么审计？", "分清采集故障、规则换版与真概念漂移，用五表 SQL Schema、三数分离和 A/B/C/D 单变量归因守住五道上线硬门槛。", "运维与回放"],
    ["python-lab","12–14","怎样独立复盘？","从纸笔核账到可重放的 24 小时方案，用毕业练习检查每一步。","实战通关"],
    ["industry-outlook","15–16","下一步研究什么？","读行业统计，检验跨区交易、储能价值和模型迁移的边界。","行业与研究"],
  ].map(([id, no, q, copy, label]) => `<a href="#/chapter/${id}" class="story-card"><div><span>${no}</span><small>${label}</small></div><h3>${q}</h3><p>${copy}</p><b>进入这一阶段 ↗</b></a>`).join("")}</div></section>
  <section class="home-section starter-lab"><div><span class="eyebrow">用一个小实验找找感觉</span><h2>D−1 09:25 发布的天气预报，<br>09:30 申报能用吗？</h2><p>气象台“发布了”不等于你的数据库“收到了”。调一调截止时刻，或者把 09:35 才入库的预报篡改成 99℃，亲眼验证 available_at ≤ decision_at 怎样锁死时间防盗门。</p><a class="primary-button" href="#/labs/asof">打开截止时点实验 →</a></div><div class="time-example"><div><span>07:10</span><b>预报 v1 入库</b><small>32℃ · 09:30 申报合法可用</small></div><div><span>09:25</span><b>预报 v2 外部发布</b><small>外网已发，但尚在采集链路中</small></div><div class="is-late"><span>09:35</span><b>预报 v2 入库</b><small>36℃ · 09:30 的快照严禁读取</small></div></div></section>
  <div class="reading-note"><b>双层 Python 实战工坊（第 12 章）随时可跑</b><p>不仅提供零第三方依赖的标准库对账尺 <code>power_market_lab.py</code>，还新增了完整的 <code>uv + ruff + SciPy HiGHS</code> 教学四步流水线压缩包 <code>industrial_trading_pipeline.zip</code>（涵盖 90 天 as-of 特征工程、LAD 与可选模型、200 条联合情景与 24h CVaR+粉磨储能联合 MILP）。</p><a href="#/chapter/python-lab">前往第 12 章下载并运行双层 Python 实战代码 →</a></div></section>`;
}

function renderObjectives(c: Chapter, compact: boolean): string {
  const body = `<ul>${c.objectives.map((x) => `<li>${e(x)}</li>`).join("")}</ul>${c.prerequisites.length ? `<p>先修：${c.prerequisites.map((id) => chapterLink(id)).join(" · ")}</p>` : "<p>零电力交易前置门槛，直接从本章出发即可。</p>"}`;
  return compact
    ? `<details class="learning-objectives learning-objectives-compact"><summary>本章学习目标与先修 <span>${c.objectives.length} 个目标</span></summary>${body}</details>`
    : `<div class="learning-objectives"><b>学完这一章，你能够</b>${body}</div>`;
}

function renderHeroFigure(c: Chapter): string {
  if (!c.heroImage) return "";
  return `<figure class="chapter-hero-figure"><button type="button" class="image-zoom is-raster-paper" data-image="${e(c.heroImage.src)}" data-caption="${e(c.heroImage.caption)}" aria-label="放大查看：${e(c.heroImage.alt)}"><img src="${e(c.heroImage.src)}" alt="${e(c.heroImage.alt)}" loading="lazy"></button><figcaption>${e(c.heroImage.caption)}</figcaption></figure>`;
}

function renderExtraSections(c: Chapter): string {
  if (c.id === "python-lab") {
    return `<div class="download-bar"><p><strong>第 1 层：power_market_lab.py</strong> · 零第三方依赖 Python 标准库对账尺，复算全书核心公式、精确两区 LP 与中长期曲线分解断言。</p><a class="primary-button" href="./downloads/power_market_lab.py" download="power_market_lab.py">下载零依赖对账尺 (.py)</a></div>
    <div class="download-bar" style="margin-top:12px"><p><strong>第 2 层：industrial_trading_pipeline.zip</strong> · 基于 <code>uv + ruff + SciPy HiGHS</code> 的 24 小时采购和排产实验，附公开电价、模型对照、逐日账单与 6 项研究练习。</p><a class="primary-button" href="./downloads/industrial_trading_pipeline.zip" download="industrial_trading_pipeline.zip">下载实验包与实跑记录 (.zip)</a></div>
    <section class="reading-section"><h2>在线阅读第 1 层标准库对账尺源码</h2><pre><code id="python-source-code">正在加载 power_market_lab.py …</code></pre></section>`;
  }
  if (c.id === "answers-sources") {
    return `<section class="reading-section"><h2>全站术语与标准符号总表（${glossary.length} 条）</h2><p>点击右侧章节链接可一键跳回对应推导场景；本站统一约定实时−日前价差为 $\\Delta P_t = P_{\\text{RT},t} - P_{\\text{DA},t}$，PSI 基准分布为 $p_i$、监控窗口分布为 $q_i$。</p><div class="table-scroll" role="region" tabindex="0"><table><thead><tr><th>术语名称</th><th>标准符号 / 英文</th><th>通俗定义与边界</th><th>所在章节</th></tr></thead><tbody>${glossary
      .map(
        (x) =>
          `<tr><td><b>${e(x.term)}</b></td><td>${x.mathSymbol ? mathHtml(x.mathSymbol, false) : x.symbol ? `<code>${e(x.symbol)}</code>` : "—"}</td><td>${e(x.definition)}</td><td><a href="#/chapter/${e(x.target)}">第 ${e(chapter(x.target)?.number ?? "")} 章 →</a></td></tr>`,
      )
      .join("")}</tbody></table></div></section><section class="reading-section"><h2>一手政策、学术论文与公开数据入口（${primarySources.length} 组）</h2><p>原文可用于查找条款和研究方法。规则生效状态及外部站点可达性会变化，复算前核对日期、页码与适用身份。</p><div class="table-scroll" role="region" tabindex="0"><table><thead><tr><th>检索主题</th><th>一手原文直达</th><th>核查重点与口径边界</th></tr></thead><tbody>${primarySources.map((g) => `<tr><td>${e(g.purpose)}</td><td>${g.items.map((it) => `<a href="${e(it.url)}" target="_blank" rel="noopener noreferrer">${e(it.label)}</a>`).join(" · ")}</td><td>${e(g.focus)}</td></tr>`).join("")}</tbody></table></div></section>`;
  }
  return "";
}

function renderChapter(c: Chapter): string {
  const g = guide(c.id);
  const index = chapters.findIndex((x) => x.id === c.id);
  const rawMd = chapterMarkdown.get(c.id);
  const hasInlineFigureTag = rawMd?.includes("data-embed-figure=") ?? false;
  const parsed = rawMd
    ? renderChapterBody(rawMd)
    : chapterFailed.has(c.id)
      ? {
          html: `<div class="reading-note" role="alert"><b>章节正文加载未完成</b><p>请确认本地静态服务正在运行，然后点击重试。</p><button type="button" class="secondary-button" data-retry-chapter="${e(c.id)}">重新加载本章</button></div>`,
          embeddedLabs: new Set<string>(),
        }
      : {
          html: `<p class="loading-card" role="status">正在载入第 ${e(c.number)} 章正文…</p>`,
          embeddedLabs: new Set<string>(),
        };

  const shouldShowFallbackLab = Boolean(c.lab && !parsed.embeddedLabs.has(c.lab));

  return `<section class="page lesson-page">${header(`${c.module} · 第 ${c.number} 章 · 建议 ${c.minutes} 分钟`, c.title, c.subtitle, c.evidence)}${renderStageProgress(c.id)}<div class="reader-grid"><article class="lesson-content" data-reading>${renderObjectives(c, !!g)}${renderHeroFigure(c)}${!hasInlineFigureTag ? renderFoundationVisual(c.id) : ""}<div class="prose">${parsed.html}</div>${renderExtraSections(c)}${g ? renderGuide(g) : ""}${shouldShowFallbackLab ? `<section id="lesson-lab" class="reading-section"><span class="eyebrow">把概念代入数字</span>${renderLab(c.lab!)}</section>` : ""}${c.articleIds.length ? `<section class="reading-section" id="further-reading"><h2>配套专题深度导读（≥150 行实战展开）</h2><div class="related-articles">${c.articleIds.map((id) => articleCard(id)).join("")}</div></section>` : ""}<nav class="lesson-pagination" aria-label="前后章节">${index > 0 ? chapterLink(chapters[index - 1].id, `← 上一章：${chapters[index - 1].title}`) : "<span></span>"}${index < chapters.length - 1 ? chapterLink(chapters[index + 1].id, `下一章：${chapters[index + 1].title} →`) : '<a href="#/overview">返回学习总览 →</a>'}</nav></article><aside class="reading-aside"><div class="toc-box"><span class="eyebrow">本页目录</span><nav id="page-toc" aria-label="本页目录"></nav></div><a class="aside-link" href="#/map">查看课程地图 →</a></aside></div></section>`;
}

function articleCard(id: string): string {
  const item = knowledge.find((x) => x.id === id);
  return `<a class="article-card" href="#/knowledge/${e(id)}"><span>${e(item?.section ?? "导读")}</span><h3>${e(item?.title ?? id.replace(/-/g, " "))}</h3><p>${e(item?.summary ?? "展开查看完整数学推导、代码模板与政策细则核对。")}</p><b>打开深度导读 ↗</b></a>`;
}

function renderLibrary(): string {
  return `<section class="page">${header("专题与文献", "深度导读专库", "每篇均完整展开公式推导、DuckDB/Polars/SciPy 代码模板与政策页码核对，作为 主干教程的第二遍进阶深潜库。")}<div class="library-toolbar"><label>搜索导读关键词<input id="library-filter" type="search" placeholder="例如：对偶、ASOF、Chronos、Copula、HiGHS、SQL"></label><label>按主题分类<select id="library-chapter"><option value="all">全部主题</option><option value="主线">主线</option><option value="规则与电价">规则与电价</option><option value="数据与预测">数据与预测</option><option value="策略与上线">策略与上线</option></select></label></div><div id="library-results">${libraryResults()}</div></section>`;
}

function libraryResults(query = "", section = "all"): string {
  if (knowledgeState === "error") return loadError();
  if (!knowledge.length) return '<p class="loading-card" role="status">正在载入导读目录…</p>';
  const items = knowledge.filter(
    (x) =>
      (section === "all" || x.section === section) &&
      `${x.title} ${x.summary ?? ""} ${articles.get(x.id) ?? ""}`.toLowerCase().includes(query.toLowerCase()),
  );
  if (!items.length) return '<p class="empty-state">没有匹配的文章。试试更短的词，或选择“全部主题”。</p>';
  const groups = [...new Set(items.map((x) => x.section))];
  return `<p class="result-count" aria-live="polite">找到 ${items.length} 篇深度导读</p>${groups.map((s) => `<section class="library-group"><h2>${e(s)}</h2><div class="article-grid">${items.filter((x) => x.section === s).map((x) => articleCard(x.id)).join("")}</div></section>`).join("")}`;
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
  const targetChId = chapter(item.chapter)?.id ?? item.chapter;
  return `<section class="page article-page"><a class="back-link" href="#/knowledge">← 返回深度导读</a>${header(`${item.section} · 专题精读`, item.title, item.summary ?? "")}<div class="reader-grid"><article class="lesson-content" data-reading><div class="article-origin">配套专题导读 · 规则核验时点与适用范围见各篇正文 · 约 ${Math.max(5, Math.ceil(stripFrontMatter(raw).length / 450))} 分钟阅读 · <a href="#/chapter/${e(targetChId)}">回到对应主干章节 →</a></div><div class="prose">${markdown(raw)}</div><nav class="lesson-pagination" aria-label="相邻导读">${idx > 0 ? `<a href="#/knowledge/${e(same[idx - 1].id)}">← ${e(same[idx - 1].title)}</a>` : '<a href="#/knowledge">返回导读目录</a>'}${idx < same.length - 1 ? `<a href="#/knowledge/${e(same[idx + 1].id)}">${e(same[idx + 1].title)} →</a>` : `<a href="#/chapter/${e(targetChId)}">回到对应章节 →</a>`}</nav></article><aside class="reading-aside"><div class="toc-box"><span class="eyebrow">本篇目录</span><nav id="page-toc" aria-label="本篇目录"></nav></div><a class="aside-link" href="#/chapter/${e(targetChId)}">对应章节与实验 →</a></aside></div></section>`;
}

function renderLabIndex(): string {
  return `<section class="page catalog-page">${header("先看动画过程，再动手改参数", "10 大交互实验室", "完整覆盖发电阶梯报价与负电价、两区精确 LP 阻塞、中长期 24h 曲线分解、四小时三段账单、四时钟防泄漏、Pinball 与联合分布、CVaR 双切换点与回收护栏、粉磨排产、储能 VPP 与漂移分诊。")}${renderLabCatalog(labKinds)}</section>`;
}

function renderExperiment(id: string): string {
  id = canonicalKind(id);
  const l = labKinds.find((x) => x.id === id);
  if (!l) return notFound();
  return `<section class="page experiment-page"><a class="back-link" href="#/labs">← 返回全部交互实验</a>${header("动手改参数看结果", l.title, l.question, ["教学模拟"])}${renderLab(id)}<a class="text-link" href="#/knowledge/${e(l.article)}">读完实验想看严格推导？打开配套深度导读 →</a></section>`;
}

function renderMap(): string {
  return `<section class="page">${header("课程地图 · 七个阶段", "从一度电的全周期规则到可审计的工业级优化", "按顺序查看每个阶段的问题、数据与交付结果。")}<div class="concept-map">${[
    ["meter","入门（00A–00C）","电表读数、线路与燃料价格","读图、时长换算和增量成本","一小时采购单与净负荷曲线"],
    ["market-roles", "市场与账单（01–04）", "市场主体身份 + 发电阶梯报价 + 年度/月度合同电量 + 110 kV 分时电价表", "边际/节点出清 LP + 24h 曲线分解 + 三段式与批零封顶结算", "一分不差算清 13,710 元批发账单、80%–120% 考核带与 483.35 万元电度费"],
    ["asof-cutoff", "时点与预测（05–06）", "带 valid/published/available 三时间戳的多源历史表 + D−1 09:30 截止闸门", "严格 as-of 回连 + 变形测试 + Seasonal / LAD 及可选 LEAR、LightGBM、Chronos-2 擂台", "零未来信息泄漏、经受过气象加噪压力测试的 24h 多分位预测"],
    ["quantiles-risk", "风险与策略（07–09）", "S=200 条负荷—电价联合情景 + 风险权重 λ + 粉磨库容/启停/储能效率硬约束", "双恒等式协方差核算 + R–U 线性化 CVaR + 粉磨储能联合 MILP", "兼顾日常均值与极端尾部、车间排产与日前报单 1:1 同步的可执行方案"],
    ["drift-ops", "运维与回放（10–11）", "线上滚动覆盖率/PSI 监控流 + effective_from 规则配置 + 五表审计主键", "五类症状分诊 + 保形残差校准 + 三数分离与 A/B/C/D 单变量归因", "通过五道一票否决硬门槛、责任清晰可重跑的上线验收报告"],
    ["python-lab", "实战与通关（12–14）", "标准库对账尺 power_market_lab.py + uv/HiGHS 四步工程包 + 脱敏结算单", "端到端代码复现 + 八周作品集冲刺 + 14 题无剧透折叠自测", "入职首周即可独立对账、跑通基线并接手工业互联网交易算法研发"],
    ["industry-outlook","行业与研究（15–16）","政策原文、统计与公开电价","比较假设、边界与反例","能重新运行的研究记录"],
  ].map(([id, label, input, model, output], i) => `<article class="map-row"><a href="#/chapter/${id}" class="map-chapter"><span>0${i + 1}</span><b>${label}</b></a><div><small>这一段拿什么输入</small><p>${input}</p></div><div><small>用什么方法 → 交出什么</small><h3>${model}</h3><p>${output}</p></div></article>`).join("")}</div><section class="home-section"><h2>三次最容易掉链子的跨层交接</h2><div class="pitfall-grid"><div class="pitfall"><h3>交接 1：从规则到特征（01–05 章）</h3><p>没核清用户侧 24 点 vs 发电侧 96 点、披露价 vs 二级限价结算价、published_at vs available_at 就急着喂模型，离线分数越高，实盘亏得越惨。</p></div><div class="pitfall"><h3>交接 2：从预测到优化（06–09 章）</h3><p>单点 MAE 最低的模型可能把误差全留给晚高峰；逐时边际 p90 拼不出连续两小时高价的联合风险；车间改了粉磨排产却忘改日前报单更会左右挨耳光。</p></div><div class="pitfall"><h3>交接 3：从建议到生产（09–11 章）</h3><p>物理库容、连续响应和 80%–120% 区间是一票否决硬约束；必须把建议量、风控批准量、市场成交量拆成三列存储，严禁让 LLM 直接算钱或直连报单接口。</p></div></div></section></section>`;
}

function renderFigures(): string {
  return `<section class="page figures-page">${header("9 张编辑风概念插画 + 14 张精确代码结构图", "图解画廊（23 张全覆盖）", "按题目选用 SVG 机制图，深浅双主题自适应高对比度（WCAG AA ≥ 5.2:1），可按业务阶段或图解类型筛选。")}${renderFigureGallery()}</section>`;
}

function renderGlossary(): string {
  return `<section class="page">${header("查一个词，打通数学符号与业务场景", "全站术语、标准符号与一手资料", `完整收录 ${glossary.length} 个核心术语（数学符号均经 KaTeX 标准渲染），下方附 ${primarySources.length} 组全部实测可达的一手政策、论文与公开数据入口。`)}<div class="glossary-grid">${glossary
    .map(
      (x) =>
        `<a href="#/chapter/${e(x.target)}" class="glossary-card"><h2>${e(x.term)}${x.mathSymbol ? ` · <span class="glossary-math">${mathHtml(x.mathSymbol, false)}</span>` : x.symbol ? ` · <code>${e(x.symbol)}</code>` : ""}</h2><p>${e(x.definition)}</p><small>前往第 ${e(chapter(x.target)?.number ?? "")} 章看完整算例 →</small></a>`,
    )
    .join("")}</div><section class="home-section"><h2>一手资料速查（点击新窗口打开原文）</h2><div class="table-scroll" role="region" tabindex="0"><table><thead><tr><th>想查什么</th><th>直接入口</th><th>重点看哪里 / 核查提示</th></tr></thead><tbody>${primarySources.map((g) => `<tr><td>${e(g.purpose)}</td><td>${g.items.map((it) => `<a href="${e(it.url)}" target="_blank" rel="noopener noreferrer">${e(it.label)}</a>`).join(" · ")}</td><td>${e(g.focus)}</td></tr>`).join("")}</tbody></table></div></section></section>`;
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
    ...chapters.map((c) => ({
      title: c.title,
      description: c.subtitle,
      text: `${chapterMarkdown.get(c.id) ?? ""} ${c.objectives.join(" ")} ${JSON.stringify(guide(c.id) ?? {})}`,
      url: `#/chapter/${c.id}`,
      type: `第 ${c.number} 章`,
    })),
    ...knowledge.map((k) => ({ title: k.title, description: k.summary ?? "", text: articles.get(k.id) ?? "", url: `#/knowledge/${k.id}`, type: "导读" })),
    ...labKinds.map((l) => ({ title: l.title, description: l.question, text: `${l.id} ${l.source}`, url: `#/labs/${l.id}`, type: "实验" })),
    ...glossary.map((g) => ({ title: g.term, description: g.definition, text: `${g.symbol ?? ""} ${g.mathSymbol ?? ""}`, url: `#/chapter/${g.target}`, type: "术语" })),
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
    ? `<p class="search-label">课程、导读、实验与术语匹配</p>${matches.map((x) => `<a href="${x.url}"><small>${e(x.type)}</small><span><b>${e(x.title)}</b><em>${e(x.description)}</em></span></a>`).join("")}`
    : '<p class="search-label">没有找到结果。试试“曲线分解”“负电价”“CVaR”“账单”“泄漏”“粉磨”。</p>';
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
  const retryChap = target.closest<HTMLElement>("[data-retry-chapter]");
  if (retryChap) {
    const c = chapter(retryChap.dataset.retryChapter!);
    if (c) void ensureChapterLoaded(c);
  }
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
void warmAllChapters();
