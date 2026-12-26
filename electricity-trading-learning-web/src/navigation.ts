import "./navigation.css";
import { chapters, chapterGroups } from "./content";
import { escapeHtml as e } from "./markdown";

export interface LessonCluster {
  id: string;
  title: string;
  ids: string[];
}

export const lessonClusters: LessonCluster[] = [
  { id: "pricing-bill", title: "出清定价与账单结算", ids: ["nodal-pricing", "settlement-bill"] },
  { id: "forecast-risk", title: "时序模型与概率风险", ids: ["tsfm-benchmark", "quantiles-risk"] },
  { id: "roadmap-lab", title: "八周路线与脚本实验", ids: ["roadmap-week1", "python-lab"] },
];

const course = (id: string) => chapters.find((c) => c.id === id)!;
export const clusterFor = (id: string): LessonCluster | undefined =>
  lessonClusters.find((cluster) => cluster.ids.includes(id));

const storageKey = "pt-learning-navigation-v1";
const lastVisited: Record<string, string> = (() => {
  try {
    const parsed: unknown = JSON.parse(sessionStorage.getItem(storageKey) ?? "{}");
    if (!parsed || typeof parsed !== "object") return {};
    return Object.fromEntries(
      lessonClusters.flatMap((cluster) => {
        const id = (parsed as Record<string, unknown>)[cluster.id];
        return typeof id === "string" && cluster.ids.includes(id)
          ? [[cluster.id, id]]
          : [];
      }),
    );
  } catch {
    return {};
  }
})();

function remember(id: string): void {
  const cluster = clusterFor(id);
  if (!cluster || lastVisited[cluster.id] === id) return;
  lastVisited[cluster.id] = id;
  try {
    sessionStorage.setItem(storageKey, JSON.stringify(lastVisited));
  } catch {
    /* Navigation continues working in memory without storage. */
  }
}

export function renderCourseNavigation(currentId: string): string {
  remember(currentId);
  return chapterGroups
    .map((group, groupIndex) => {
      const seen = new Set<string>();
      const items = group.ids.flatMap((id) => {
        const cluster = clusterFor(id);
        const entry = cluster?.id ?? id;
        if (seen.has(entry)) return [];
        seen.add(entry);
        const ids = cluster?.ids ?? [id];
        const current = ids.includes(currentId);
        const destination = current ? currentId : lastVisited[entry] ?? ids[0];
        const numbers = ids.map((member) => course(member).number);
        const title = cluster?.title ?? course(id).title.split("：")[0];
        return [
          `<a href="#/chapter/${destination}" data-course-entry="${entry}" data-member-ids="${ids.join(",")}" ${current ? 'aria-current="page"' : ""}><span class="nav-no">${e(numbers.length === 1 ? numbers[0] : `${numbers[0]}–${numbers.at(-1)}`)}</span><span class="nav-label"><span>${e(title)}</span><small data-nav-current ${ids.length === 1 ? "hidden" : ""}>${current ? `正在读 · ${e(course(currentId).title.split("：")[0])}` : `${ids.length} 个主题`}</small></span></a>`,
        ];
      });
      return `<details open data-nav-group="${groupIndex}"><summary>${e(group.title)}</summary>${items.join("")}</details>`;
    })
    .join("");
}

export function syncCourseNavigation(
  sidebar: HTMLElement,
  currentId: string,
  reveal = false,
): void {
  remember(currentId);
  sidebar.querySelectorAll<HTMLAnchorElement>("[data-course-entry]").forEach((link) => {
    const ids = link.dataset.memberIds!.split(",");
    const active = ids.includes(currentId);
    if (active) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
    const destination = active ? currentId : lastVisited[link.dataset.courseEntry!] ?? ids[0];
    link.href = `#/chapter/${destination}`;
    const label = link.querySelector<HTMLElement>("[data-nav-current]")!;
    label.textContent = active ? `正在读 · ${course(currentId).title.split("：")[0]}` : `${ids.length} 个主题`;
    label.hidden = ids.length === 1;
    if (active && reveal) link.closest("details")!.open = true;
  });

  if (!reveal) return;
  const scroller = sidebar.querySelector<HTMLElement>(".course-nav");
  const active = scroller?.querySelector<HTMLElement>('[aria-current="page"]');
  if (!scroller || !active || !scroller.clientHeight) return;
  const viewport = scroller.getBoundingClientRect();
  const item = active.getBoundingClientRect();
  if (item.top < viewport.top + 8) scroller.scrollTop -= viewport.top + 8 - item.top;
  else if (item.bottom > viewport.bottom - 8) scroller.scrollTop += item.bottom - viewport.bottom + 8;
}

export function renderSiblingTopics(id: string): string {
  const cluster = clusterFor(id);
  if (!cluster) return "";
  return `<nav class="sibling-topics" aria-label="${e(cluster.title)}中的主题"><div><span class="eyebrow">${e(cluster.title)}</span><p>按主题切换，沿同一条学习线深入。</p></div><div class="sibling-topic-links">${cluster.ids.map((member) => `<a href="#/chapter/${member}" ${member === id ? 'aria-current="page"' : ""}><span>${e(course(member).number)}</span>${e(course(member).title.split("：")[0])}</a>`).join("")}</div></nav>`;
}
