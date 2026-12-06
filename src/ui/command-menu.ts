import { h } from "./dom";
import { shortcutLabel } from "./shell";
import { SECTION_LABELS, visibleSections } from "../cv/types";
import type { CvData, SectionId, SectionKey } from "../cv/types";
import type { TemplateId } from "../cv/design";

export type CommandMenuOpts = {
  /** Current CV, read fresh on every open so sections match what is visible. */
  getCv: () => CvData;
  /** Jump to a section (coordinator scrolls to / opens it in the editor). */
  onJumpToSection: (id: SectionId) => void;
  onTemplate: (id: TemplateId) => void;
  onExport: () => void;
  onToggleTheme: () => void;
};

type Command = {
  id: string;
  group: string;
  label: string;
  hint?: string;
  run: () => void;
};

const TEMPLATES: Array<{ id: TemplateId; label: string }> = [
  { id: "classic", label: "Classic" },
  { id: "modern", label: "Modern" },
  { id: "compact", label: "Compact" },
  { id: "academic", label: "Academic" },
  { id: "mono-poster", label: "Mono Poster" },
  { id: "portrait-bold", label: "Portrait Bold" },
  { id: "warm-editorial", label: "Warm Editorial" },
  { id: "noir-accent", label: "Noir Accent" },
  { id: "pop-block", label: "Pop Block" },
];

const buildCommands = (opts: CommandMenuOpts): Command[] => {
  const cv = opts.getCv();
  const commands: Command[] = [];
  // Profile is pinned at the top; the rest follow the CV's visible order.
  commands.push({ id: "go:profile", group: "Go to section", label: "Go to Profile", run: () => opts.onJumpToSection("profile") });
  for (const id of visibleSections(cv)) {
    const label = id.startsWith("custom:")
      ? cv.customSections.find((c) => `custom:${c.id}` === id)?.title || "Custom section"
      : SECTION_LABELS[id as SectionKey];
    commands.push({ id: `go:${id}`, group: "Go to section", label: `Go to ${label}`, run: () => opts.onJumpToSection(id) });
  }
  for (const t of TEMPLATES) {
    commands.push({ id: `template:${t.id}`, group: "Switch template", label: `Template: ${t.label}`, run: () => opts.onTemplate(t.id) });
  }
  commands.push({ id: "export", group: "Actions", label: "Export PDF", hint: "Download", run: () => opts.onExport() });
  commands.push({ id: "theme", group: "Actions", label: "Toggle light / dark theme", run: () => opts.onToggleTheme() });
  return commands;
};

/**
 * Opens the palette. Returns a close() that removes it. The menu is built
 * fresh on every open so section/template state is never stale.
 */
export const openCommandMenu = (opts: CommandMenuOpts & { onClose?: () => void }): (() => void) => {
  const commands = buildCommands(opts);
  let active = 0;
  let filtered: Command[] = [...commands];
  let closed = false;

  const overlay = h("div", { class: "cmdk-overlay" });
  const panel = h("div", { class: "cmdk-panel", role: "dialog", "aria-modal": "true", "aria-label": "Command menu" });
  const input = h("input", {
    class: "cmdk-input",
    type: "text",
    placeholder: "Type a command or search…",
    "aria-label": "Search commands",
    role: "combobox",
    "aria-expanded": "true",
    "aria-controls": "cmdk-list",
    autocomplete: "off",
  }) as HTMLInputElement;
  const list = h("ul", { class: "cmdk-list", id: "cmdk-list", role: "listbox", "aria-label": "Commands" });

  const close = (): void => {
    if (closed) return;
    closed = true;
    overlay.remove();
    opts.onClose?.();
  };

  const runActive = (): void => {
    const cmd = filtered[active];
    if (!cmd) return;
    close();
    cmd.run();
  };

  const paint = (): void => {
    while (list.firstChild) list.firstChild.remove();
    if (filtered.length === 0) {
      list.append(h("li", { class: "cmdk-empty" }, "No matching commands"));
      input.removeAttribute("aria-activedescendant");
      return;
    }
    if (active >= filtered.length) active = filtered.length - 1;
    if (active < 0) active = 0;
    let lastGroup = "";
    filtered.forEach((cmd, i) => {
      if (cmd.group !== lastGroup) {
        lastGroup = cmd.group;
        list.append(h("li", { class: "cmdk-group", "aria-hidden": "true" }, cmd.group));
      }
      const item = h(
        "li",
        {
          class: `cmdk-item${i === active ? " is-active" : ""}`,
          role: "option",
          id: `cmdk-item-${i}`,
          "aria-selected": String(i === active),
          onclick: () => {
            close();
            cmd.run();
          },
          onmouseenter: () => {
            active = i;
            paint();
          },
        },
        h("span", { class: "cmdk-label" }, cmd.label),
        cmd.hint ? h("span", { class: "cmdk-item-hint" }, cmd.hint) : null,
      );
      list.append(item);
    });
    input.setAttribute("aria-activedescendant", `cmdk-item-${active}`);
    list.querySelector(`#cmdk-item-${active}`)?.scrollIntoView({ block: "nearest" });
  };

  input.addEventListener("input", () => {
    const q = input.value.trim().toLowerCase();
    filtered = q ? commands.filter((c) => c.label.toLowerCase().includes(q)) : [...commands];
    active = 0;
    paint();
  });

  input.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      active = Math.min(active + 1, filtered.length - 1);
      paint();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      active = Math.max(active - 1, 0);
      paint();
    } else if (e.key === "Enter") {
      e.preventDefault();
      runActive();
    } else if (e.key === "Escape") {
      e.preventDefault();
      close();
    }
  });

  overlay.addEventListener("mousedown", (e) => {
    if (e.target === overlay) close();
  });

  panel.append(
    input,
    list,
    h("div", { class: "cmdk-foot" }, "Press ", h("kbd", { class: "cmdk-kbd" }, shortcutLabel(typeof navigator !== "undefined" ? navigator.platform : "")), " to open this menu"),
  );
  overlay.append(panel);
  document.body.append(overlay);
  paint();
  input.focus();
  return close;
};

/**
 * Registers the Ctrl/Cmd+K shortcut (toggles the menu) and returns a cleanup
 * that removes the listener and closes the menu if it is open.
 */
export const mountCommandMenu = (opts: CommandMenuOpts): (() => void) => {
  let close: (() => void) | null = null;
  const onKeyDown = (e: KeyboardEvent): void => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      if (close) {
        close();
        close = null;
      } else {
        close = openCommandMenu({ ...opts, onClose: () => void (close = null) });
      }
    }
  };
  window.addEventListener("keydown", onKeyDown);
  return () => {
    window.removeEventListener("keydown", onKeyDown);
    close?.();
    close = null;
  };
};
