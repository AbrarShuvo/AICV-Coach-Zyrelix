export type Attrs = Record<string, string | number | boolean | EventListener | undefined>;
export type Child = Node | string | number | false | null | undefined;

/** Tiny element builder. Text always goes through textContent, never innerHTML. */
export const h = (tag: string, attrs: Attrs | null = null, ...children: Child[]): HTMLElement => {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs ?? {})) {
    if (value === undefined) continue;
    if (key.startsWith("on") && typeof value === "function") {
      el.addEventListener(key.slice(2).toLowerCase(), value);
    } else if (key === "class") {
      el.className = String(value);
    } else if (key === "value" || key === "disabled" || key === "hidden" || key === "checked") {
      (el as unknown as Record<string, unknown>)[key] = value;
    } else if (typeof value === "boolean") {
      el.toggleAttribute(key, value);
    } else {
      el.setAttribute(key, String(value));
    }
  }
  for (const child of children) {
    if (child === null || child === undefined || child === false) continue;
    el.append(typeof child === "string" || typeof child === "number" ? String(child) : child);
  }
  return el;
};

export const clear = (el: HTMLElement): void => el.replaceChildren();

const SVG_NS = "http://www.w3.org/2000/svg";

/** SVG element builder. Text goes through textContent only. */
export const s = (tag: string, attrs: Record<string, string | number> | null = null, ...children: Array<Node | string | null | undefined | false>): SVGElement => {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [key, value] of Object.entries(attrs ?? {})) el.setAttribute(key, String(value));
  for (const child of children) {
    if (child === null || child === undefined || child === false) continue;
    if (typeof child === "string") el.append(document.createTextNode(child));
    else el.append(child);
  }
  return el;
};

/** Loading placeholder with a spoken label. */
export const skeleton = (label: string): HTMLElement =>
  h("div", { class: "skeleton", role: "status", "aria-label": label }, h("span", { class: "skeleton-line" }), h("span", { class: "skeleton-line short" }));

/**
 * One shared empty state: a title, one line of explanation, and a single
 * clear action. Omit the action when there is nothing to do yet; a secondary
 * link-style action is for the "or load the sample" escape hatch.
 */
export const emptyState = (
  title: string,
  text: string,
  action?: { label: string; run: () => void },
  secondary?: { label: string; run: () => void },
): HTMLElement => {
  const kids: Array<HTMLElement> = [h("h3", null, title), h("p", { class: "muted" }, text)];
  if (action || secondary) {
    const row: Array<HTMLElement> = [];
    if (action) row.push(h("button", { type: "button", class: "btn btn-primary", onclick: action.run }, action.label));
    if (secondary) row.push(h("button", { type: "button", class: "link-btn", onclick: secondary.run }, secondary.label));
    kids.push(h("div", { class: "row" }, ...row));
  }
  return h("div", { class: "empty-state" }, ...kids);
};

/**
 * One shared switch (toggle) control: a button with role="switch". The track
 * fills brand green when on. `set` syncs it from outside (e.g. after a
 * reload); the click handler flips it first, then calls onChange.
 */
export const switchControl = (label: string, checked: boolean, onChange: (v: boolean) => void): { el: HTMLElement; set: (v: boolean) => void } => {
  const track = h("span", { class: "ui-switch-track", "aria-hidden": "true" });
  const btn = h(
    "button",
    {
      type: "button",
      class: "ui-switch",
      role: "switch",
      "aria-checked": String(checked),
      onclick: () => {
        const next = btn.getAttribute("aria-checked") !== "true";
        set(next);
        onChange(next);
      },
    },
    track,
    label,
  );
  const set = (v: boolean): void => {
    btn.setAttribute("aria-checked", String(v));
  };
  return { el: btn, set };
};
