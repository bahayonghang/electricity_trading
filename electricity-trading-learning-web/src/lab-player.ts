import { labSceneInfo, renderLabScene, type LabValues } from "./lab-scenes";

export interface LabPlayer {
  update(values: LabValues, result: unknown, restart?: boolean): void;
  invalidate(message: string): void;
  dispose(): void;
}

const escape = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!,
  );

export function renderLabPlayer(kind: string): string {
  const info = labSceneInfo(kind);
  return `<section class="pt-player" data-lab-player="${escape(kind)}" aria-label="${escape(info.label)}"><div class="pt-player-heading"><div><span class="pt-lab-eyebrow">先看过程，再动手调参</span><h3>${escape(info.label)}</h3></div><span class="pt-player-state" data-player-state>就绪 · 尚未播放</span></div><p class="pt-player-hint">${escape(info.hint)}</p><div class="pt-scene-canvas" data-scene-canvas></div><div class="pt-scene-explanation"><strong data-scene-title></strong><p data-scene-detail></p></div><div class="pt-player-controls" role="group" aria-label="演示播放控制"><button type="button" data-player-play aria-label="播放演示" aria-pressed="false">▶ 播放</button><button type="button" data-player-prev aria-label="演示上一步">← 上一步</button><button type="button" data-player-next aria-label="演示下一步">下一步 →</button><button type="button" data-player-replay aria-label="从头重播演示">↻ 重播</button><label class="pt-player-speed">速度<select data-player-speed aria-label="演示播放速度"><option value="0.5">0.5×</option><option value="1" selected>1×</option><option value="2">2×</option></select></label></div><div class="pt-player-scrubber"><label for="lab-${escape(kind)}-progress">演示进度</label><input id="lab-${escape(kind)}-progress" type="range" min="0" max="1000" step="1" value="0" data-player-progress aria-label="拖动演示进度" aria-valuetext="0%"><output data-player-position>0%</output></div><p class="pt-reduced-motion" data-player-motion hidden>系统已启用减少动态效果。可以用“上一步”“下一步”或拖动进度查看每个阶段。</p><p class="sr-only" data-player-announcement aria-live="polite"></p></section>`;
}

export function mountLabPlayer(
  host: HTMLElement,
  kind: string,
  onEdit: (patch: LabValues) => void,
): LabPlayer {
  const root = host.querySelector<HTMLElement>("[data-lab-player]")!;
  const doc = host.ownerDocument;
  const win = doc.defaultView!;
  const canvas = root.querySelector<HTMLElement>("[data-scene-canvas]")!;
  const title = root.querySelector<HTMLElement>("[data-scene-title]")!;
  const detail = root.querySelector<HTMLElement>("[data-scene-detail]")!;
  const state = root.querySelector<HTMLElement>("[data-player-state]")!;
  const progressInput = root.querySelector<HTMLInputElement>("[data-player-progress]")!;
  const positionOutput = root.querySelector<HTMLOutputElement>("[data-player-position]")!;
  const play = root.querySelector<HTMLButtonElement>("[data-player-play]")!;
  const previous = root.querySelector<HTMLButtonElement>("[data-player-prev]")!;
  const next = root.querySelector<HTMLButtonElement>("[data-player-next]")!;
  const replay = root.querySelector<HTMLButtonElement>("[data-player-replay]")!;
  const speedSelect = root.querySelector<HTMLSelectElement>("[data-player-speed]")!;
  const announcement = root.querySelector<HTMLElement>("[data-player-announcement]")!;
  const motionNote = root.querySelector<HTMLElement>("[data-player-motion]")!;
  const info = labSceneInfo(kind);
  const media = typeof win.matchMedia === "function" ? win.matchMedia("(prefers-reduced-motion: reduce)") : null;
  let reducedMotion = media?.matches ?? false;
  let progress = 0;
  let values: LabValues | null = null;
  let result: unknown;
  let playing = false;
  let disposed = false;
  let handle: number | null = null;
  let usesAnimationFrame = false;
  let previousTime = 0;
  let lastDrawTime = 0;
  let speed = 1;
  const removals: (() => void)[] = [];

  function listen(target: EventTarget, type: string, listener: EventListener): void {
    target.addEventListener(type, listener);
    removals.push(() => target.removeEventListener(type, listener));
  }
  function cancel(): void {
    if (handle !== null) {
      if (usesAnimationFrame) win.cancelAnimationFrame(handle);
      else win.clearTimeout(handle);
      handle = null;
    }
  }
  function controls(): void {
    const unavailable = !values || disposed;
    play.disabled = unavailable || reducedMotion;
    play.textContent = playing ? "Ⅱ 暂停" : "▶ 播放";
    play.setAttribute("aria-label", playing ? "暂停演示" : "播放演示");
    play.setAttribute("aria-pressed", String(playing));
    previous.disabled = unavailable || progress <= 0;
    next.disabled = unavailable || progress >= 1;
    replay.disabled = unavailable;
    progressInput.disabled = unavailable;
    speedSelect.disabled = unavailable || reducedMotion;
    root.dataset.playing = String(playing);
    motionNote.hidden = !reducedMotion;
    if (!unavailable) {
      state.textContent = playing
        ? "正在播放"
        : progress >= 1
          ? "结果视图 · 可重播"
          : progress > 0
            ? "已暂停 · 可继续"
            : "就绪 · 尚未播放";
    }
  }
  function draw(announce = false): void {
    if (!values || disposed) return;
    const current = renderLabScene(kind, values, result, progress);
    const focused = doc.activeElement as Element | null;
    const focusedSlot = focused?.getAttribute("data-mill-slot");
    const slotHadFocus = focused !== null && canvas.contains(focused);
    canvas.innerHTML = current.svg;
    title.textContent = current.title;
    detail.textContent = current.detail;
    progressInput.value = String(Math.round(progress * 1000));
    const position = `${Math.round(progress * 100)}%`;
    progressInput.setAttribute("aria-valuetext", `${position}，${current.title}`);
    positionOutput.value = position;
    root.dataset.progress = String(progress);
    if (focusedSlot !== null && focusedSlot !== undefined && slotHadFocus) {
      (canvas.querySelector(`[data-mill-slot="${focusedSlot}"]`) as SVGElement | null)?.focus?.();
    }
    controls();
    if (announce) announcement.textContent = `${position}。${current.title}`;
  }
  function pause(announce = false): void {
    playing = false;
    cancel();
    controls();
    if (announce && values) announcement.textContent = `已暂停，进度 ${Math.round(progress * 100)}%。`;
  }
  function schedule(): void {
    if (!playing || disposed || !values) return;
    usesAnimationFrame = typeof win.requestAnimationFrame === "function";
    handle = usesAnimationFrame
      ? win.requestAnimationFrame(tick)
      : win.setTimeout(() => tick(win.performance.now()), 32);
  }
  function tick(time: number): void {
    handle = null;
    if (!playing || disposed || !values) return;
    if (!root.isConnected || doc.visibilityState === "hidden") {
      pause();
      return;
    }
    const elapsed = Math.min(100, Math.max(0, time - previousTime));
    previousTime = time;
    progress = Math.min(1, progress + (elapsed * speed) / 8000);
    if (time - lastDrawTime >= 30 || progress >= 1) {
      draw();
      lastDrawTime = time;
    }
    if (progress >= 1) {
      pause();
      draw(true);
    } else {
      schedule();
    }
  }
  function start(): void {
    if (!values || disposed || reducedMotion || doc.visibilityState === "hidden") return;
    if (progress >= 1) progress = 0;
    playing = true;
    previousTime = win.performance.now();
    lastDrawTime = previousTime - 31;
    draw();
    schedule();
  }

  listen(play, "click", () => (playing ? pause(true) : start()));
  listen(previous, "click", () => {
    pause();
    progress = Math.max(0, (Math.ceil(progress * info.steps - 1e-8) - 1) / info.steps);
    draw(true);
  });
  listen(next, "click", () => {
    pause();
    progress = Math.min(1, (Math.floor(progress * info.steps + 1e-8) + 1) / info.steps);
    draw(true);
  });
  listen(replay, "click", () => {
    pause();
    progress = 0;
    draw(true);
    if (!reducedMotion) start();
  });
  listen(progressInput, "input", () => {
    pause();
    progress = Math.max(0, Math.min(1, Number(progressInput.value) / 1000));
    draw(true);
  });
  listen(speedSelect, "change", () => {
    const value = Number(speedSelect.value);
    speed = [0.5, 1, 2].includes(value) ? value : 1;
  });
  listen(doc, "visibilitychange", () => {
    if (doc.visibilityState === "hidden") pause();
  });
  const motionChanged = () => {
    reducedMotion = media?.matches ?? false;
    if (reducedMotion) pause();
    controls();
  };
  if (media?.addEventListener) {
    media.addEventListener("change", motionChanged);
    removals.push(() => media.removeEventListener("change", motionChanged));
  }

  function toggleMillSlot(slot: number): void {
    if (kind !== "mill" || !values || slot < 0 || slot > 3) return;
    const key = `x${slot + 1}`;
    pause();
    onEdit({ [key]: values[key] ? 0 : 1 });
  }
  listen(canvas, "click", (event) => {
    const target = event.target instanceof Element ? event.target.closest("[data-mill-slot]") : null;
    if (target) toggleMillSlot(Number(target.getAttribute("data-mill-slot")));
  });
  listen(canvas, "keydown", (event) => {
    const kb = event as KeyboardEvent;
    const target = kb.target instanceof Element ? kb.target.closest("[data-mill-slot]") : null;
    if (target && ["Enter", " "].includes(kb.key)) {
      kb.preventDefault();
      toggleMillSlot(Number(target.getAttribute("data-mill-slot")));
    }
  });

  controls();
  return {
    update(nextValues, nextResult, restart = false) {
      if (disposed) return;
      pause();
      values = { ...nextValues };
      result = nextResult;
      if (restart) progress = 0;
      else if (progress === 0) progress = 1;
      draw();
    },
    invalidate(message) {
      if (disposed) return;
      pause();
      values = null;
      result = undefined;
      canvas.innerHTML = '<div class="pt-scene-invalid">请先修正输入，演示将在有效计算后恢复。</div>';
      title.textContent = "演示已暂停";
      detail.textContent = message;
      state.textContent = "等待有效参数";
      controls();
    },
    dispose() {
      if (disposed) return;
      pause();
      disposed = true;
      values = null;
      result = undefined;
      removals.forEach((remove) => remove());
      controls();
    },
  };
}
