import { h } from "./dom";

type Handle = { close: () => void };
let current: (Handle & { trigger: HTMLElement }) | undefined;

const FOCUSABLE = 'a[href], button:not(:disabled), input:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])';

/**
 * Anchored popover below a trigger. Closes on Escape, outside click or a second click on the trigger,
 * and gives focus back to the trigger. Only one is open at a time.
 */
export const openPopover = (trigger: HTMLElement, content: HTMLElement, options: { align?: "start" | "end"; menu?: boolean; focus?: boolean } = {}): Handle => {
  if (current?.trigger === trigger) {
    current.close();
    return current;
  }
  current?.close();

  const pop = h("div", { class: options.menu ? "popover menu" : "popover", role: options.menu ? "menu" : "dialog" }, content);
  document.body.append(pop);
  trigger.setAttribute("aria-expanded", "true");

  const place = (): void => {
    const r = trigger.getBoundingClientRect();
    const width = pop.offsetWidth;
    const left = options.align === "start" ? r.left : r.right - width;
    pop.style.left = `${Math.max(8, Math.min(left + window.scrollX, window.scrollX + document.documentElement.clientWidth - width - 8))}px`;
    pop.style.top = `${r.bottom + window.scrollY + 8}px`;
  };
  place();

  const close = (): void => {
    pop.remove();
    trigger.setAttribute("aria-expanded", "false");
    document.removeEventListener("keydown", onKey, true);
    document.removeEventListener("pointerdown", onPointer, true);
    window.removeEventListener("resize", place);
    if (current?.trigger === trigger) current = undefined;
  };
  const onKey = (e: KeyboardEvent): void => {
    if (e.key === "Escape") {
      e.stopPropagation();
      close();
      trigger.focus();
      return;
    }
    if (options.menu && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
      const items = [...pop.querySelectorAll<HTMLElement>(".menu-item")];
      const at = items.indexOf(document.activeElement as HTMLElement);
      const next = e.key === "ArrowDown" ? (at + 1) % items.length : (at - 1 + items.length) % items.length;
      items[next]?.focus();
      e.preventDefault();
    }
  };
  const onPointer = (e: PointerEvent): void => {
    const target = e.target as Node;
    if (!pop.contains(target) && !trigger.contains(target)) close();
  };
  document.addEventListener("keydown", onKey, true);
  document.addEventListener("pointerdown", onPointer, true);
  window.addEventListener("resize", place);

  // Move focus in only for keyboard activation; a mouse click should not draw a focus ring.
  if (options.focus) (pop.querySelector<HTMLElement>(options.menu ? ".menu-item" : FOCUSABLE) ?? pop).focus?.();
  current = { close, trigger };
  return current;
};
