import { h } from "./dom";

/**
 * A pill that slides under the active option instead of jumping. The container keeps its buttons
 * (they are updated in place, never rebuilt), so the pill's transform can transition between them.
 * Only transform/opacity transition (see motion.css): the width/height are set to the active
 * button's size and snap instantly. They are layout properties and never animate.
 */
export const attachSlider = (container: HTMLElement): { move: (active: HTMLElement | null | undefined) => void } => {
  const pill = h("span", { class: "pill-slider", "aria-hidden": "true" });
  container.classList.add("slider-host");
  container.prepend(pill);

  const move = (active: HTMLElement | null | undefined): void => {
    if (!active || active.offsetWidth === 0) {
      pill.style.opacity = "0";
      return;
    }
    pill.style.opacity = "1";
    pill.style.width = `${active.offsetWidth}px`;
    pill.style.height = `${active.offsetHeight}px`;
    pill.style.transform = `translate(${active.offsetLeft}px, ${active.offsetTop}px)`;
  };

  // Re-measure when fonts load or the layout changes size.
  if (typeof ResizeObserver !== "undefined") {
    new ResizeObserver(() => move(container.querySelector<HTMLElement>('[aria-pressed="true"], [aria-selected="true"], [aria-current="true"]'))).observe(container);
  }
  return { move };
};
