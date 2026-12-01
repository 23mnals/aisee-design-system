"use client";

import { useEffect } from "react";

export type AIseeInkCursorProps = {
  enabled?: boolean;
  /** Ink color for the dot, trail and click drops. Defaults to the About v37 black. */
  color?: string;
};

type Point = { x: number; y: number };
type PointerSample = { clientX: number; clientY: number; target: EventTarget | null };
type Drop = Point & {
  vx: number; vy: number; r: number; age: number; life: number;
};

const READY = "aisee-ink-cursor-ready";
const MARKER = "data-aisee-ink-cursor";
const activeCursors = new WeakMap<Document, { count: number; dispose: () => void }>();
const TEXT = 'textarea,[contenteditable]:not([contenteditable="false"]),input:not([type]),input:is([type="text"],[type="search"],[type="email"],[type="url"],[type="tel"],[type="password"],[type="number"])';
const INTERACTIVE = 'a,button,summary,select,[role="button"],[role="link"],[role="checkbox"],[role="switch"],input:is([type="button"],[type="submit"],[type="reset"],[type="checkbox"],[type="radio"],[type="color"],[type="range"],[type="file"])';
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const smooth = (value: number) => {
  const v = clamp(value, 0, 1);
  return v * v * (3 - 2 * v);
};

// Owned styles only. No page fonts, spacing, layout or illustration styles.
const CSS = `
.aisee-ink-dot{position:fixed;left:0;top:0;width:8px;height:8px;border-radius:50%;background:var(--aisee-ink-cursor-color,#111111);pointer-events:none;z-index:10001;transform:translate(-50%,-50%);opacity:0}
.aisee-ink-dot.is-visible{opacity:1}
.aisee-ink-layer{position:fixed;inset:0;display:block;width:100%;height:100%;overflow:hidden;pointer-events:none;z-index:10000;opacity:0}
.aisee-ink-layer.is-visible{opacity:1}
.aisee-ink-layer path,.aisee-ink-layer circle{fill:var(--aisee-ink-cursor-color,#111111)}
.aisee-ink-dot.is-text{opacity:0}
@media(hover:hover) and (pointer:fine){
 html.${READY},html.${READY} *{cursor:none!important}
 html.${READY} textarea,html.${READY} input:not([type]),html.${READY} input:is([type="text"],[type="search"],[type="email"],[type="url"],[type="tel"],[type="password"],[type="number"]),html.${READY} [contenteditable]:not([contenteditable="false"]),html.${READY} [contenteditable]:not([contenteditable="false"]) *{cursor:text!important}
}
@media(hover:none),(pointer:coarse){.aisee-ink-dot,.aisee-ink-layer{display:none}}
@media(prefers-reduced-motion:reduce){.aisee-ink-layer{display:none}}
@media print{.aisee-ink-dot,.aisee-ink-layer{display:none}}
`;

function mountCursor(color: string): () => void {
  const mounted = activeCursors.get(document);
  if (mounted) {
    mounted.count++;
    return () => {
      if (--mounted.count === 0) {
        mounted.dispose();
        activeCursors.delete(document);
      }
    };
  }
  // Prevent two copies during an accidental duplicate mount. Each document owns
  // one cursor; remove the website's previous implementation before integration.
  if (document.querySelector(`[${MARKER}]`)) return () => {};

  const root = document.documentElement;
  const fine = window.matchMedia("(hover:hover) and (pointer:fine)");
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const style = document.createElement("style");
  style.setAttribute(MARKER, "style");
  style.textContent = CSS;
  document.head.append(style);

  const dot = document.createElement("div");
  dot.className = "aisee-ink-dot";
  dot.setAttribute("aria-hidden", "true");
  dot.setAttribute(MARKER, "dot");
  dot.style.setProperty("--aisee-ink-cursor-color", color);

  const svgNS = "http://www.w3.org/2000/svg";
  const layer = document.createElementNS(svgNS, "svg");
  layer.classList.add("aisee-ink-layer");
  layer.setAttribute("aria-hidden", "true");
  layer.setAttribute("focusable", "false");
  layer.setAttribute(MARKER, "layer");
  layer.style.setProperty("--aisee-ink-cursor-color", color);
  const tail = document.createElementNS(svgNS, "path");
  layer.append(tail);

  // Reuse a bounded pool instead of allocating a new node for every click.
  const pool = Array.from({ length: 20 }, () => {
    const circle = document.createElementNS(svgNS, "circle");
    circle.setAttribute("opacity", "0");
    layer.append(circle);
    return circle;
  });
  // Append to body to avoid positioning relative to a transformed page wrapper.
  document.body.append(layer, dot);

  const links: Point[] = Array.from({ length: 6 }, () => ({ x: 0, y: 0 }));
  let x = 0, y = 0, previousX = 0, previousY = 0;
  let seen = false, active = false, hover = false, down = false;
  let clickAge = 1, size = 1, angle = 0, burstCount = 0;
  let drops: Drop[] = [];
  let pointer: Point | null = null;
  let raf = 0, last = 0, disposed = false;
  const cleanups: Array<() => void> = [];

  function clearInk() {
    tail.setAttribute("d", "");
    pool.forEach(n => n.setAttribute("opacity", "0"));
    drops = [];
    clickAge = 1;
    down = false;
    size = 1;
  }

  function place() {
    links.forEach(p => { p.x = x; p.y = y; });
    previousX = x;
    previousY = y;
  }

  function sample(e: PointerSample) {
    x = e.clientX;
    y = e.clientY;
    const element = e.target instanceof Element ? e.target : null;
    const text = !!element?.closest(TEXT);
    const hit = element?.closest(INTERACTIVE);
    hover = !!hit && !hit.matches(":disabled") && hit.getAttribute("aria-disabled") !== "true";
    if (!seen || !active || text) { place(); clearInk(); }
    seen = true;
    active = !text;
    dot.style.left = `${x}px`;
    dot.style.top = `${y}px`;
    dot.classList.add("is-visible");
    dot.classList.toggle("is-text", text);
    layer.classList.toggle("is-visible", active);
    root.classList.add(READY);
    if (reduced.matches) {
      clearInk();
      place();
      dot.style.transform = "translate(-50%,-50%)";
    }
  }

  function curve(points: Point[], first: boolean) {
    let d = `${first ? "M" : "L"}${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)}`;
    for (let i = 1; i < points.length - 1; i++) {
      const p = points[i], q = points[i + 1];
      d += `Q${p.x.toFixed(2)} ${p.y.toFixed(2)} ${((p.x + q.x) / 2).toFixed(2)} ${((p.y + q.y) / 2).toFixed(2)}`;
    }
    const end = points[points.length - 1];
    return `${d}L${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
  }

  function render(dt: number) {
    if (!active || reduced.matches) return false;
    const dx = x - previousX, dy = y - previousY;
    const rush = clamp(Math.hypot(dx, dy) / Math.max(dt, .001) / 1500, 0, 1);
    if (Math.hypot(dx, dy) > .2) angle = Math.atan2(dy, dx);
    previousX = x;
    previousY = y;
    const goal = hover ? 1.22 : 1;
    size += (goal - size) * (1 - Math.exp(-24 * dt));
    clickAge = Math.min(1, clickAge + dt);
    const kick = clickAge < .5 ? Math.exp(-13 * clickAge) * Math.cos(24 * clickAge) : 0;
    const scaleY = size * (1 - .25 * kick - (down ? .09 : 0)) * (1 - .06 * rush);
    const scaleX = size * (1 + .28 * kick + (down ? .06 : 0)) * (1 + .12 * rush);
    dot.style.transform = `translate(-50%,-50%) rotate(${angle}rad) scale(${scaleX},${scaleY})`;

    let leader: Point = { x, y };
    let moving = Math.abs(size - goal) > .001 || clickAge < .5;
    for (let i = 0; i < links.length; i++) {
      const p = links[i], k = 1 - Math.exp(-(46 - i * 3) * dt);
      p.x += (leader.x - p.x) * k;
      p.y += (leader.y - p.y) * k;
      const dx = p.x - leader.x, dy = p.y - leader.y;
      const distance = Math.hypot(dx, dy);
      if (distance > 34 / links.length) {
        const scale = 34 / links.length / distance;
        p.x = leader.x + dx * scale;
        p.y = leader.y + dy * scale;
      }
      if (Math.hypot(p.x - x, p.y - y) < .025) { p.x = x; p.y = y; }
      else moving = true;
      leader = p;
    }
    const route: Point[] = [{ x, y }, ...links];
    const length = route.slice(1).reduce((n, p, i) => n + Math.hypot(p.x - route[i].x, p.y - route[i].y), 0);
    if (length > 3) {
      const left: Point[] = [], right: Point[] = [];
      for (let i = 0; i < route.length; i++) {
        const p = route[i], a = route[Math.max(0, i - 1)], b = route[Math.min(route.length - 1, i + 1)];
        const distance = Math.hypot(a.x - b.x, a.y - b.y) || 1;
        const nx = -(a.y - b.y) / distance, ny = (a.x - b.x) / distance;
        const width = 3.1 * Math.pow(1 - i / (route.length - 1), 1.45);
        left.push({ x: p.x + nx * width, y: p.y + ny * width });
        right.push({ x: p.x - nx * width, y: p.y - ny * width });
      }
      tail.setAttribute("d", curve(left, true) + curve(right.reverse(), false) + "Z");
    } else tail.setAttribute("d", "");

    drops = drops.filter(p => {
      p.age += dt;
      const drag = Math.exp(-6 * dt);
      p.vx *= drag;
      p.vy *= drag;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      return p.age < p.life;
    });
    pool.forEach((node, i) => {
      const p = drops[i];
      if (!p) { node.setAttribute("opacity", "0"); return; }
      const t = p.age / p.life;
      node.setAttribute("cx", p.x.toFixed(2));
      node.setAttribute("cy", p.y.toFixed(2));
      node.setAttribute("r", (p.r * smooth(p.age / .045) * (1 - .55 * t)).toFixed(2));
      node.setAttribute("opacity", String(1 - smooth((t - .45) / .55)));
    });
    return moving || drops.length > 0;
  }

  function tick(now: number) {
    raf = 0;
    if (disposed || document.hidden) { last = 0; return; }
    const dt = last ? Math.min((now - last) / 1000, .05) : 1 / 60;
    last = now;
    if (render(dt)) raf = window.requestAnimationFrame(tick);
    else last = 0;
  }

  function stop() {
    window.cancelAnimationFrame(raf);
    raf = 0;
    last = 0;
  }

  function schedule() {
    if (disposed || document.hidden || !fine.matches || reduced.matches) return;
    if (!raf) raf = window.requestAnimationFrame(tick);
  }

  function leave() {
    pointer = null;
    active = false;
    seen = false;
    hover = false;
    clearInk();
    stop();
    root.classList.remove(READY);
    dot.classList.remove("is-visible", "is-text");
    layer.classList.remove("is-visible");
    dot.style.transform = "translate(-50%,-50%)";
  }

  function move(e: PointerEvent) {
    if (e.pointerType === "touch") { leave(); return; }
    if (!fine.matches || document.hidden) return;
    pointer = { x: e.clientX, y: e.clientY };
    sample(e);
    schedule();
  }

  function refreshHit() {
    if (!pointer || !fine.matches || document.hidden) return;
    sample({ clientX: pointer.x, clientY: pointer.y,
      target: document.elementFromPoint(pointer.x, pointer.y) || document.body });
    schedule();
  }

  function press(e: PointerEvent) {
    move(e);
    if (!active || reduced.matches || e.button !== 0) return;
    down = true;
    clickAge = 0;
    const offset = ++burstCount * 2.399963;
    for (let i = 0; i < 4; i++) {
      const angle = offset + i * Math.PI / 2, speed = 88 + i * 7;
      drops.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
        r: 1.3 + (i % 3) * .2, age: 0, life: .36 + i * .02 });
    }
    drops = drops.slice(-pool.length);
    schedule();
  }

  function release() { down = false; schedule(); }
  function key(e: KeyboardEvent) { if (e.key === "Tab") leave(); }
  function visibility() { if (document.hidden) leave(); }
  function mediaChange() { leave(); }

  // Each setup owns the exact listeners it removes. Safe for React StrictMode
  // effect setup → cleanup → setup, route persistence and enabled toggles.
  function listen<K extends keyof WindowEventMap>(
    type: K, fn: (e: WindowEventMap[K]) => void,
    options: AddEventListenerOptions = { passive: true },
  ) {
    window.addEventListener(type, fn, options);
    cleanups.push(() => window.removeEventListener(type, fn, options));
  }
  listen("pointermove", move);
  listen("pointerdown", press);
  listen("pointerup", release);
  listen("pointercancel", release);
  // Keep viewport coordinates during page / nested scrolling. Never hide the
  // cursor here; a stationary pointer may now be over a different element.
  listen("scroll", refreshHit, { passive: true, capture: true });
  listen("resize", refreshHit);
  listen("blur", leave);
  listen("keydown", key);
  document.addEventListener("mouseleave", leave);
  root.addEventListener("pointerleave", leave);
  document.addEventListener("visibilitychange", visibility);
  fine.addEventListener("change", mediaChange);
  reduced.addEventListener("change", mediaChange);
  cleanups.push(() => {
    document.removeEventListener("mouseleave", leave);
    root.removeEventListener("pointerleave", leave);
    document.removeEventListener("visibilitychange", visibility);
    fine.removeEventListener("change", mediaChange);
    reduced.removeEventListener("change", mediaChange);
  });

  const owner = { count: 1, dispose: () => {
    disposed = true;
    leave();
    cleanups.forEach(cleanup => cleanup());
    dot.remove();
    layer.remove();
    style.remove();
  } };
  activeCursors.set(document, owner);
  return () => {
    if (--owner.count === 0) {
      owner.dispose();
      activeCursors.delete(document);
    }
  };
}

/** AIsee's 8px flat ink cursor. Mount once in the shared website layout. */
export function AIseeInkCursor({ enabled = true, color = "#111111" }: AIseeInkCursorProps) {
  useEffect(() => {
    if (!enabled) return;
    return mountCursor(color);
  }, [enabled]);
  useEffect(() => {
    if (!enabled) return;
    document.querySelector<HTMLElement>(`[${MARKER}="dot"]`)?.style.setProperty("--aisee-ink-cursor-color", color);
    document.querySelector<SVGSVGElement>(`[${MARKER}="layer"]`)?.style.setProperty("--aisee-ink-cursor-color", color);
  }, [enabled, color]);
  return null;
}

export default AIseeInkCursor;
