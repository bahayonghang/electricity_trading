import "./navigation.css";
import { chapters, chapterGroups } from "./content";
import { escapeHtml as e } from "./markdown";

const course = (id: string) => chapters.find((c) => c.id === id);

/**
 * Flat, unmerged 14-chapter sidebar navigation grouped by the 5 learning stages.
 * No chapter is hidden inside collapsed clusters.
 */
export function renderCourseNavigation(currentId: string): string {
  return chapterGroups
    .map((group, groupIndex) => {
      const items = group.ids
        .map((id) => {
          const ch = course(id);
          if (!ch) return "";
          const current = ch.id === currentId;
          const shortTitle = ch.title.split("：")[0];
          return `<a href="#/chapter/${e(ch.id)}" data-course-entry="${e(ch.id)}" data-member-ids="${e(ch.id)}" ${current ? 'aria-current="page"' : ""}><span class="nav-no">${e(ch.number)}</span><span class="nav-label"><span>${e(shortTitle)}</span><small data-nav-current ${current ? "" : "hidden"}>正在阅读本章</small></span></a>`;
        })
        .join("");
      return `<details open data-nav-group="${groupIndex}"><summary>${e(group.title)}</summary>${items}</details>`;
    })
    .join("");
}

export function syncCourseNavigation(
  sidebar: HTMLElement,
  currentId: string,
  reveal = false,
): void {
  sidebar.querySelectorAll<HTMLAnchorElement>("[data-course-entry]").forEach((link) => {
    const active = link.dataset.courseEntry === currentId;
    if (active) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
    const label = link.querySelector<HTMLElement>("[data-nav-current]");
    if (label) {
      label.textContent = "正在阅读本章";
      label.hidden = !active;
    }
    if (active && reveal) {
      const details = link.closest("details");
      if (details) details.open = true;
    }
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

export function renderStageProgress(currentId: string): string {
  const group = chapterGroups.find((g) => g.ids.includes(currentId));
  if (!group) return "";
  return `<nav class="sibling-topics" aria-label="${e(group.title)}阶段章节"><div><span class="eyebrow">${e(group.title)}</span><p>同阶段章节直达（按顺序推进，不漏关键环节）</p></div><div class="sibling-topic-links">${group.ids
    .map((member) => {
      const ch = course(member);
      if (!ch) return "";
      return `<a href="#/chapter/${e(member)}" ${member === currentId ? 'aria-current="page"' : ""}><span>${e(ch.number)}</span>${e(ch.title.split("：")[0])}</a>`;
    })
    .join("")}</div></nav>`;
}
