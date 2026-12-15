// Scroll- and pointer-driven 3D motion for the public site.
//
// The page is fully readable without this: every effect is layered on top of
// the static layout, only while <html> has the "motion" class, and only when
// the visitor has not asked their device to reduce motion. Effects write CSS
// custom properties; app/globals.css turns them into transforms, so motion
// never changes layout and animates only transform and opacity.

export const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value));

// 0 while an element's top is below the fold, rising to 1 as it moves up
// through the lower half of the viewport. `delay` staggers siblings.
export function revealProgress(top: number, viewportHeight: number, delay = 0): number {
  return clamp((viewportHeight - top - delay * 0.06 * viewportHeight) / (viewportHeight * 0.5));
}

// How far through a pinned section the visitor has scrolled, 0..1.
export function pinnedProgress(sectionTop: number, sectionHeight: number, viewportHeight: number): number {
  return clamp(-sectionTop / Math.max(1, sectionHeight - viewportHeight));
}

// Position of each slide relative to the focused one: 0 is in focus, negative
// is behind to the left, positive is ahead to the right.
export function slideOffsets(count: number, progress: number): number[] {
  const focus = clamp(progress) * (count - 1);
  return Array.from({ length: count }, (_, index) => index - focus);
}

type Cleanup = () => void;

// Layout (untransformed) left edge of `element` inside `ancestor`'s padding box.
function leftWithin(element: HTMLElement, ancestor: HTMLElement): number {
  let left = 0;
  let node: HTMLElement | null = element;
  while (node && node !== ancestor) {
    left += node.offsetLeft;
    node = node.offsetParent as HTMLElement | null;
  }
  return left;
}

export function startMotion(doc: Document = document): Cleanup {
  const win = doc.defaultView;
  if (!win) return () => undefined;
  const root = doc.documentElement;
  const reduce = win.matchMedia("(prefers-reduced-motion: reduce)");
  let stopScenes: Cleanup | null = null;

  const sync = () => {
    stopScenes?.();
    stopScenes = null;
    if (reduce.matches) {
      root.classList.remove("motion");
      return;
    }
    root.classList.add("motion");
    stopScenes = startScenes(doc, win);
  };

  sync();
  reduce.addEventListener("change", sync);
  return () => {
    reduce.removeEventListener("change", sync);
    stopScenes?.();
  };
}

function startScenes(doc: Document, win: Window): Cleanup {
  const wide = win.matchMedia("(min-width: 1001px)");
  const finePointer = win.matchMedia("(hover: hover) and (pointer: fine)");
  const reveals = Array.from(doc.querySelectorAll<HTMLElement>("[data-reveal]"));
  const hero = doc.querySelector<HTMLElement>("[data-hero]");
  const day = doc.querySelector<HTMLElement>("[data-day]");
  const dayViewport = day?.querySelector<HTMLElement>(".day-viewport") ?? null;
  const dayCards = day ? Array.from(day.querySelectorAll<HTMLElement>(".day-card")) : [];
  const dayTicks = day ? Array.from(day.querySelectorAll<HTMLElement>(".day-ticks li")) : [];
  const tilts = Array.from(doc.querySelectorAll<HTMLElement>("[data-tilt]"));
  let frame = 0;

  const setOffsets = (offsets: number[]) => {
    let focused = 0;
    offsets.forEach((offset, index) => {
      const card = dayCards[index];
      card.style.setProperty("--o", offset.toFixed(3));
      card.style.setProperty("--ao", Math.abs(offset).toFixed(3));
      const active = Math.abs(offset) < 0.5;
      card.classList.toggle("is-active", active);
      if (active) focused = index;
    });
    dayTicks.forEach((tick, index) => tick.classList.toggle("is-active", index === focused));
  };

  // Reads layout only; returns the writes so update() can apply them after
  // every read, avoiding forced re-layout between elements.
  const measureDay = (viewportHeight: number): (() => void) | null => {
    if (!day || dayCards.length === 0) return null;
    if (wide.matches) {
      const rect = day.getBoundingClientRect();
      const progress = pinnedProgress(rect.top, rect.height, viewportHeight);
      return () => {
        day.style.setProperty("--day-p", progress.toFixed(4));
        setOffsets(slideOffsets(dayCards.length, progress));
      };
    }
    if (!dayViewport) return null;
    // Use untransformed layout positions: measuring the rotated cards would
    // feed each frame's rotation back into the next frame's offsets.
    const center = dayViewport.scrollLeft + dayViewport.clientWidth / 2;
    const rail = dayCards[0].parentElement;
    const gap = rail ? parseFloat(win.getComputedStyle(rail).columnGap) || 0 : 0;
    const offsets = dayCards.map((card) => (leftWithin(card, dayViewport) + card.offsetWidth / 2 - center) / (card.offsetWidth + gap));
    const max = dayViewport.scrollWidth - dayViewport.clientWidth;
    const progress = max > 0 ? dayViewport.scrollLeft / max : 0;
    return () => {
      day.style.setProperty("--day-p", progress.toFixed(4));
      setOffsets(offsets);
    };
  };

  const update = () => {
    frame = 0;
    const viewportHeight = win.innerHeight;
    const revealTops = reveals.map((element) => element.getBoundingClientRect().top);
    const heroRect = hero?.getBoundingClientRect();
    const writeDay = measureDay(viewportHeight);
    reveals.forEach((element, index) => {
      const delay = Number(element.dataset.reveal || 0);
      element.style.setProperty("--p", revealProgress(revealTops[index], viewportHeight, delay).toFixed(3));
    });
    if (hero && heroRect) hero.style.setProperty("--hero-p", clamp(-heroRect.top / Math.max(1, heroRect.height)).toFixed(3));
    writeDay?.();
  };

  const schedule = () => {
    if (!frame) frame = win.requestAnimationFrame(update);
  };

  const pointerHandlers = tilts.map((element) => {
    const move = (event: PointerEvent) => {
      if (!finePointer.matches) return;
      const rect = element.getBoundingClientRect();
      element.style.setProperty("--tx", clamp(((event.clientX - rect.left) / rect.width) * 2 - 1, -1, 1).toFixed(3));
      element.style.setProperty("--ty", clamp(((event.clientY - rect.top) / rect.height) * 2 - 1, -1, 1).toFixed(3));
    };
    const leave = () => {
      element.style.setProperty("--tx", "0");
      element.style.setProperty("--ty", "0");
    };
    element.addEventListener("pointermove", move);
    element.addEventListener("pointerleave", leave);
    return () => {
      element.removeEventListener("pointermove", move);
      element.removeEventListener("pointerleave", leave);
      leave();
    };
  });

  win.addEventListener("scroll", schedule, { passive: true });
  win.addEventListener("resize", schedule);
  dayViewport?.addEventListener("scroll", schedule, { passive: true });
  wide.addEventListener("change", schedule);
  update();

  return () => {
    if (frame) win.cancelAnimationFrame(frame);
    win.removeEventListener("scroll", schedule);
    win.removeEventListener("resize", schedule);
    dayViewport?.removeEventListener("scroll", schedule);
    wide.removeEventListener("change", schedule);
    pointerHandlers.forEach((stop) => stop());
    [...reveals, ...dayCards].forEach((element) => {
      ["--p", "--o", "--ao"].forEach((name) => element.style.removeProperty(name));
      element.classList.remove("is-active");
    });
    hero?.style.removeProperty("--hero-p");
    day?.style.removeProperty("--day-p");
  };
}

// Inline <head> script: sets the class before first paint so pinned sections
// don't jump. Kept as a string so the layout and the preview can share it.
export const MOTION_BOOT_SCRIPT =
  "try{if(!window.matchMedia('(prefers-reduced-motion: reduce)').matches)document.documentElement.classList.add('motion')}catch(e){}";
