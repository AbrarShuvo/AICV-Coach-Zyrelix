/** True when the visitor asked for reduced motion (OS setting, or data-motion="off" for testing). */
export const reducedMotion = (): boolean =>
  document.documentElement.getAttribute("data-motion") === "off" || (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false);

export const finePointer = (): boolean => window.matchMedia?.("(pointer: fine)").matches ?? false;

/** Runs fn once when el first scrolls into view (immediately if IntersectionObserver is missing). */
export const onceVisible = (el: Element, fn: () => void, threshold = 0.2): void => {
  if (typeof IntersectionObserver === "undefined") {
    fn();
    return;
  }
  const io = new IntersectionObserver((entries) => {
    if (entries.some((e) => e.isIntersecting)) {
      io.disconnect();
      fn();
    }
  }, { threshold });
  io.observe(el);
};

/** Counts a number up from 0 over 250ms (one signature-motion beat).
 *  Sets the final value at once when motion is reduced. */
export const countUp = (el: { textContent: string | null }, to: number): void => {
  countBetween(el, 0, to);
};

/** Counts a number from one value to another over 250ms, same easing curve.
 *  Sets the final value at once when motion is reduced. */
export const countBetween = (el: { textContent: string | null }, from: number, to: number, dur = 250): void => {
  if (reducedMotion() || from === to) {
    el.textContent = String(to);
    return;
  }
  const start = performance.now();
  const tick = (now: number): void => {
    const p = Math.min(1, (now - start) / dur);
    el.textContent = String(Math.round(from + (to - from) * (1 - Math.pow(1 - p, 3))));
    if (p < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
};
