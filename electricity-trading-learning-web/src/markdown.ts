import { marked } from "marked";
import DOMPurify from "dompurify";
import katex from "katex";
import "katex/dist/katex.min.css";

export function escapeHtml(value: unknown): string {
  return String(value).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
}

export function stripFrontMatter(raw: string): string {
  return raw.replace(/^---\s*\n[\s\S]*?\n---\s*\n/, "");
}

export function extractMath(
  raw: string,
): { expression: string; display: boolean }[] {
  const result: { expression: string; display: boolean }[] = [];
  raw
    .split(/(```[\s\S]*?```|~~~[\s\S]*?~~~|`[^`\n]+`)/g)
    .forEach((part, index) => {
      if (index % 2) return;
      for (const match of part.matchAll(
        /\$\$([\s\S]+?)\$\$|(?<!\\)\$([^$\n]+?)(?<!\\)\$/g,
      )) {
        result.push({
          expression: (match[1] ?? match[2]).trim(),
          display: match[1] !== undefined,
        });
      }
    });
  return result;
}

export function mathHtml(expression: string, display = false): string {
  return katex.renderToString(expression, {
    displayMode: display,
    throwOnError: false,
    trust: false,
    strict: "ignore",
    output: "htmlAndMathml",
    macros: { "\\bm": "\\boldsymbol{#1}" },
  });
}

export function markdown(raw: string): string {
  const math: { expression: string; display: boolean }[] = [];
  const prepared = stripFrontMatter(raw)
    .split(/(```[\s\S]*?```|~~~[\s\S]*?~~~|`[^`\n]+`)/g)
    .map((part, index) => {
      if (index % 2) return part;
      return part.replace(
        /\$\$([\s\S]+?)\$\$|(?<!\\)\$([^$\n]+?)(?<!\\)\$/g,
        (_, block: string | undefined, inline: string | undefined) => {
          const i =
            math.push({
              expression: (block ?? inline ?? "").trim(),
              display: block !== undefined,
            }) - 1;
          return block === undefined
            ? `<span data-formula="${i}"></span>`
            : `\n\n<div data-formula="${i}"></div>\n\n`;
        },
      );
    })
    .join("");
  const rawHtml = marked.parse(prepared, { async: false, gfm: true });
  const purifier =
    typeof DOMPurify.sanitize === "function"
      ? DOMPurify
      : DOMPurify(globalThis.window as unknown as Parameters<typeof DOMPurify>[0]);
  let html = purifier.sanitize(rawHtml, {
    ADD_ATTR: [
      "data-formula",
      "data-embed-figure",
      "data-embed-lab","data-practice",
      "target",
      "rel",
      "open",
    ],
    FORBID_TAGS: ["style", "iframe", "form"],
  });
  html = html.replace(
    /<(?:div|span) data-formula="(\d+)"><\/(?:div|span)>/g,
    (_, index: string) => {
      const item = math[Number(index)];
      return item ? mathHtml(item.expression, item.display) : "";
    },
  );
  html = html
    .replace(/<table>/g, '<div class="table-scroll" role="region" tabindex="0"><table>')
    .replace(/<\/table>/g, "</table></div>");
  html = html.replace(/<img /g, '<img loading="lazy" decoding="async" ');
  return html;
}

export function decorateReading(root: HTMLElement): void {
  root.querySelectorAll<HTMLAnchorElement>('a[href^="http"]').forEach((a) => {
    a.target = "_blank";
    a.rel = "noopener noreferrer";
  });
  root
    .querySelectorAll<HTMLImageElement>("article img, .paper-figure img")
    .forEach((img) => {
      if (img.closest("button") || img.classList.contains("no-zoom")) return;
      const button = document.createElement("button");
      button.type = "button";
      button.className = "image-zoom is-raster-paper";
      button.dataset.image = img.getAttribute("src") ?? "";
      button.dataset.caption = img.alt;
      button.setAttribute("aria-label", `放大图片：${img.alt}`);
      img.before(button);
      button.append(img);
    });
  root.querySelectorAll<HTMLElement>("pre").forEach((pre) => {
    if (!pre.querySelector("code") || pre.closest(".code-wrap")) return;
    const wrap = document.createElement("div");
    wrap.className = "code-wrap";
    pre.before(wrap);
    wrap.append(pre);
    const copy = document.createElement("button");
    copy.type = "button";
    copy.className = "copy-code";
    copy.textContent = "复制";
    copy.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(pre.textContent ?? "");
        copy.textContent = "已复制";
        setTimeout(() => {
          copy.textContent = "复制";
        }, 1800);
      } catch {
        copy.textContent = "请选择后复制";
      }
    });
    wrap.prepend(copy);
  });
}
