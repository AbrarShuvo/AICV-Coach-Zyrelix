import { h, clear } from "./dom";
import { icon } from "./icons";
import { toast } from "./toast";
import { DEFAULT_ORDER, SECTION_LABELS, emptyCustomSection, resolveOrder } from "../cv/types";
import { customSectionComplete, sectionComplete } from "../cv/progress";
import type { CustomSection, CvData, SectionId, SectionKey } from "../cv/types";

/** Built-in sections offered under "Add a section", but only when they are
 *  not already in the CV's section list (see addableSections). The four
 *  below are always in the resolved order, so in practice only "Custom
 *  section" is offered; a section must never appear both as a row and as
 *  an Add button. */
const ADDABLE: SectionKey[] = ["certifications", "languages", "volunteering", "awards"];

/**
 * Built-in sections that can still be added: only those not already in the
 * given (resolved) order. Pure, so it is unit-testable.
 */
export const addableSections = (order: SectionId[]): SectionKey[] =>
  ADDABLE.filter((key) => !order.includes(key));

/**
 * Moves one id a single step inside an order list. Profile is never in the
 * list, so it can never move. Out-of-range or unknown ids return the order
 * unchanged. Pure, so it is unit-testable.
 */
export const moveSectionInOrder = (order: SectionId[], id: SectionId, dir: -1 | 1): SectionId[] => {
  const at = order.indexOf(id);
  const to = at + dir;
  if (at < 0 || to < 0 || to >= order.length) return [...order];
  const next = [...order];
  const [moved] = next.splice(at, 1);
  if (moved === undefined) return [...order];
  next.splice(to, 0, moved);
  return next;
};

/** Adds or removes one id from a hidden list. Pure, so it is unit-testable. */
export const toggleHidden = (hidden: SectionId[], id: SectionId): SectionId[] =>
  hidden.includes(id) ? hidden.filter((x) => x !== id) : [...hidden, id];

/** Display label for a section id: the built-in name, or the custom section's title. */
export const sectionLabel = (cv: CvData, id: SectionId): string => {
  if (id.startsWith("custom:")) {
    return cv.customSections.find((c) => `custom:${c.id}` === id)?.title.trim() || "Custom section";
  }
  return SECTION_LABELS[id as SectionKey];
};

/** Creates a custom section, appends it to the CV (data and order), and returns it. */
export const addCustomSection = (cv: CvData): CustomSection => {
  const section = emptyCustomSection();
  cv.customSections.push(section);
  cv.order = [...resolveOrder(cv), `custom:${section.id}` as SectionId];
  return section;
};

export type SectionListOpts = {
  getCv: () => CvData;
  /** Persist the CV and refresh the preview after any order/visibility/structure change. */
  onChanged: () => void;
  /** Jump the editor to a section's form (e.g. switch its tab). Optional. */
  onEdit?: (id: SectionId) => void;
  /** The section whose form is open, for the active row. Optional. */
  getActive?: () => SectionId;
};

export type SectionList = {
  el: HTMLElement;
  /** Re-render the list from the current CV (after sample load, import, undo). */
  refresh: () => void;
};

/**
 * Section manager: drag-and-drop reorder (HTML5 drag events, visible handle)
 * plus keyboard-accessible move up/down buttons, hide/show toggles, and
 * add-section controls. Profile is pinned first and can never be moved or
 * hidden. Order/visibility live on CvData.order / CvData.hidden, so the
 * preview, PDF and plain text follow automatically.
 */
export const mountSectionList = (container: HTMLElement, opts: SectionListOpts): SectionList => {
  const el = h("section", { class: "section-list card", "aria-label": "Sections" });
  let dragged: SectionId | null = null;
  /* Pass 4 Stage 7: the list header carries a small icon button that
     collapses the panel (local state, kept across refreshes). */
  let collapsed = false;

  const toggle = (id: SectionId): void => {
    const cv = opts.getCv();
    cv.hidden = toggleHidden(cv.hidden, id);
    opts.onChanged();
    refresh();
  };

  const removeCustom = (id: SectionId): void => {
    const cv = opts.getCv();
    const customId = id.slice("custom:".length);
    const at = cv.customSections.findIndex((c) => c.id === customId);
    if (at < 0) return;
    const [removed] = cv.customSections.splice(at, 1);
    cv.order = resolveOrder(cv).filter((x) => x !== id);
    cv.hidden = cv.hidden.filter((x) => x !== id);
    opts.onChanged();
    refresh();
    if (removed) {
      toast(`"${removed.title.trim() || "Custom section"}" removed`, {
        action: {
          label: "Undo",
          run: () => {
            cv.customSections.splice(Math.min(at, cv.customSections.length), 0, removed);
            cv.order = [...resolveOrder(cv), id];
            opts.onChanged();
            refresh();
          },
        },
      });
    }
  };

  const row = (cv: CvData, id: SectionId): HTMLElement => {
    const label = sectionLabel(cv, id);
    const hidden = cv.hidden.includes(id);
    const isCustom = id.startsWith("custom:");
    const done = id.startsWith("custom:")
      ? customSectionComplete(cv, id.slice("custom:".length))
      : sectionComplete(cv, id as SectionKey);
    const active = opts.getActive?.() === id;
    const item = h(
      "li",
      { class: `section-row${hidden ? " is-hidden" : ""}${active ? " is-active" : ""}`, draggable: true, "data-section": id, ...(active ? { "aria-current": "true" } : {}) },
      h("span", { class: "drag-handle", title: `Drag to reorder ${label}`, "aria-hidden": "true" }),
      h("span", { class: `dot${done ? " local" : " hollow"}`, "aria-hidden": "true" }),
      h("button", { type: "button", class: "section-row-label", onclick: () => opts.onEdit?.(id) }, label, hidden ? h("span", { class: "tag hidden-tag" }, "Hidden") : null),
      h("button", { type: "button", class: "btn btn-quiet btn-icon section-visibility", "aria-label": hidden ? `Show ${label}` : `Hide ${label}`, "aria-pressed": String(!hidden), onclick: () => toggle(id) }, icon(hidden ? "eye-off" : "eye")),
      isCustom
        ? h("button", { type: "button", class: "btn btn-quiet btn-icon", "aria-label": `Delete ${label}`, "data-tip": "Delete section", onclick: () => removeCustom(id) }, icon("trash-2"))
        : null,
    );
    item.addEventListener("dragstart", (e) => {
      dragged = id;
      item.classList.add("is-dragging");
      e.dataTransfer?.setData("text/plain", id);
      if (e.dataTransfer) e.dataTransfer.effectAllowed = "move";
    });
    item.addEventListener("dragend", () => {
      dragged = null;
      el.querySelectorAll(".is-dragging, .drop-before, .drop-after").forEach((n) => n.classList.remove("is-dragging", "drop-before", "drop-after"));
    });
    item.addEventListener("dragover", (e) => {
      if (!dragged || dragged === id) return;
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = "move";
      const rect = item.getBoundingClientRect();
      const before = e.clientY < rect.top + rect.height / 2;
      item.classList.toggle("drop-before", before);
      item.classList.toggle("drop-after", !before);
    });
    item.addEventListener("dragleave", () => item.classList.remove("drop-before", "drop-after"));
    item.addEventListener("drop", (e) => {
      e.preventDefault();
      if (!dragged || dragged === id) return;
      const rect = item.getBoundingClientRect();
      const before = e.clientY < rect.top + rect.height / 2;
      const cv2 = opts.getCv();
      const order = resolveOrder(cv2).filter((x) => x !== dragged);
      const at = order.indexOf(id) + (before ? 0 : 1);
      order.splice(at, 0, dragged);
      cv2.order = order;
      dragged = null;
      opts.onChanged();
      refresh();
    });
    return item;
  };

  const refresh = (): void => {
    const cv = opts.getCv();
    const order = resolveOrder(cv);
    clear(el);
    const list = h(
      "ul",
      { class: "section-rows", "aria-label": "CV sections in order" },
      h(
        "li",
        { class: "section-row is-pinned" },
        h("span", { class: "drag-handle is-disabled", "aria-hidden": "true" }),
        h("span", { class: "section-row-label" }, "Profile", h("span", { class: "tag" }, "Pinned")),
        h("span", { class: "section-row-note muted" }, "Always first, always shown"),
      ),
      ...order.map((id) => row(cv, id)),
    );

    const addBuiltIn = (key: SectionKey): HTMLElement =>
      h(
        "button",
        {
          type: "button",
          class: "btn",
          onclick: () => {
            const cv2 = opts.getCv();
            if (cv2.hidden.includes(key)) {
              cv2.hidden = cv2.hidden.filter((x) => x !== key);
              opts.onChanged();
              refresh();
            }
            opts.onEdit?.(key);
          },
        },
        icon("plus"),
        SECTION_LABELS[key],
      );

    const addCustom = h(
      "button",
      {
        type: "button",
        class: "btn",
        onclick: () => {
          const created = addCustomSection(opts.getCv());
          opts.onChanged();
          refresh();
          opts.onEdit?.(`custom:${created.id}` as SectionId);
        },
      },
      icon("plus"),
      "Custom section",
    );

    // Panel header, Stage 7: one small icon button that collapses the list.
    // It toggles classes directly (no rebuild), so focus stays on the button.
    const collapseBtn = h("button", { type: "button", class: "btn btn-quiet btn-icon", "aria-label": collapsed ? "Expand section list" : "Collapse section list", "aria-expanded": String(!collapsed) }, icon("chevron-down"));
    collapseBtn.addEventListener("click", () => {
      collapsed = !collapsed;
      el.classList.toggle("is-collapsed", collapsed);
      collapseBtn.setAttribute("aria-expanded", String(!collapsed));
      collapseBtn.setAttribute("aria-label", collapsed ? "Expand section list" : "Collapse section list");
    });

    el.append(
      h(
        "div",
        { class: "section-list-head" },
        h("h2", { class: "panel-title" }, "Sections"),
        collapseBtn,
      ),
      h(
        "div",
        { class: "section-list-body" },
        h("p", { class: "muted section-list-hint" }, "Drag a section to reorder it, or use the up and down buttons above its form. Hidden sections do not appear in the preview, PDF or plain text."),
        list,
        h("h3", { class: "section-list-add-title" }, "Add a section"),
        h("div", { class: "section-add-row" }, ...addableSections(order).map(addBuiltIn), addCustom),
        h("p", { class: "muted" }, "Built-in sections open their form to add entries. A custom section gets its own title and lines."),
      ),
    );
    el.classList.toggle("is-collapsed", collapsed);
  };

  clear(container);
  container.append(el);
  refresh();

  return { el, refresh };
};

/** The built-in order, for coordinators that need the default list. */
export const defaultSectionOrder = (): SectionId[] => [...DEFAULT_ORDER];
