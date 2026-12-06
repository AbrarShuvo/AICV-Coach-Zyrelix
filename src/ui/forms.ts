import { h, emptyState as sharedEmptyState } from "./dom";
import { icon } from "./icons";
import { toast } from "./toast";
import { summaryFacts } from "../cv/text";
import { entryTitle } from "../cv/progress";
import { meterBadge, scoreBullet } from "../cv/meter";
import { reducedMotion } from "./motion";
import { emptyAward, emptyCertification, emptyEducation, emptyExperience, emptyLanguage, emptyProject, emptyVolunteering } from "../cv/types";
import type { CustomSection, CvData, SectionId, SectionKey } from "../cv/types";
import type { TaskKind } from "../ai/types";

export type FormContext = {
  cv: CvData;
  /** Data changed: refresh preview and autosave. The form itself is not re-rendered. */
  changed: () => void;
  /** Structure changed (add/remove): rebuild the form. Accepted AI rewrites
   *  update in place instead, so the strike-through / fade-in can play. */
  rerender: () => void;
  /** Entry ids whose accordion card is open. */
  open: Set<string>;
  ai: (task: TaskKind, input: string, slot: HTMLElement, onAccept: (text: string) => void, button?: HTMLElement) => void;
  loadSample: () => void;
};

let uid = 0;
const nextId = (): string => `f-${(uid += 1)}`;

/** Grows a textarea to fit its text, so there is no resize handle and no inner scrollbar. */
export const autogrow = (area: HTMLTextAreaElement): void => {
  const fit = (): void => {
    area.style.height = "auto";
    area.style.height = `${area.scrollHeight + 2}px`;
  };
  area.addEventListener("input", fit);
  requestAnimationFrame(fit);
};

/** Re-measures every auto-growing textarea under a node (needed after a hidden panel opens). */
export const refit = (root: HTMLElement): void => {
  root.querySelectorAll("textarea").forEach((t) => {
    t.style.height = "auto";
    t.style.height = `${t.scrollHeight + 2}px`;
  });
};

const field = (label: string, value: string, onInput: (v: string) => void, opts: { multiline?: boolean; placeholder?: string; rows?: number } = {}): HTMLElement => {
  const id = nextId();
  const control = opts.multiline
    ? h("textarea", { id, rows: opts.rows ?? 3, placeholder: opts.placeholder, value })
    : h("input", { id, type: "text", placeholder: opts.placeholder, value });
  control.addEventListener("input", () => onInput((control as HTMLInputElement).value));
  if (opts.multiline) autogrow(control as HTMLTextAreaElement);
  return h("div", { class: "field" }, h("label", { for: id }, label), control);
};

const row = (cols: 2 | 3, ...children: HTMLElement[]): HTMLElement => h("div", { class: `row-${cols}` }, ...children);

/** Removes an item and offers an undo toast, instead of a loud red button. */
const removeWithUndo = <T,>(ctx: FormContext, list: T[], index: number, label: string): void => {
  const [removed] = list.splice(index, 1);
  ctx.rerender();
  ctx.changed();
  if (removed === undefined) return;
  toast(`${label} removed`, {
    action: {
      label: "Undo",
      run: () => {
        list.splice(Math.min(index, list.length), 0, removed);
        ctx.rerender();
        ctx.changed();
      },
    },
  });
};

const bulletsEditor = (ctx: FormContext, items: string[], heading: string): HTMLElement => {
  const wrap = h("div", { class: "bullets" }, h("h4", null, heading));
  items.forEach((text, i) => {
    const slot = h("div", { class: "slot" });
    const area = h("textarea", { rows: 1, "aria-label": `${heading} ${i + 1}`, placeholder: "What did you do and what changed?", value: text }) as HTMLTextAreaElement;
    // Bullet strength, scored in the browser only. Rebuilt on input so the
    // tip always matches the current text.
    let badge = meterBadge(scoreBullet(text));
    area.addEventListener("input", () => {
      items[i] = area.value;
      const next = meterBadge(scoreBullet(area.value));
      badge.replaceWith(next);
      badge = next;
      ctx.changed();
    });
    autogrow(area);
    const improve: HTMLElement = h("button", { type: "button", class: "btn", onclick: () => {
      if (!(items[i] ?? "").trim()) {
        slot.replaceChildren(h("p", { class: "muted" }, "Write a rough bullet first, then improve it."));
        return;
      }
      ctx.ai("improve", items[i] ?? "", slot, (better) => {
        // Moment 3: the old bullet strikes through, then the new text fades
        // in with a brief mint highlight. The row updates in place so the
        // animation survives; a full re-render would wipe it.
        const row = area.closest(".bullet");
        const apply = (): void => {
          items[i] = better;
          area.value = better;
          autogrow(area);
          const next = meterBadge(scoreBullet(better));
          badge.replaceWith(next);
          badge = next;
          ctx.changed();
          toast("Suggestion applied");
          if (row) {
            row.classList.add("accepted");
            window.setTimeout(() => row.classList.remove("accepted"), 1000);
          }
        };
        if (reducedMotion() || !row) {
          apply();
          return;
        }
        row.classList.add("accepting");
        window.setTimeout(apply, 250);
      }, improve);
    } }, icon("wand-sparkles"), "Improve") as HTMLElement;
    const remove = h("button", { type: "button", class: "btn btn-quiet btn-icon", "aria-label": `Remove ${heading.toLowerCase()} ${i + 1}`, "data-tip": "Remove", onclick: () => removeWithUndo(ctx, items, i, "Bullet") }, icon("trash-2"));
    wrap.append(h("div", { class: "bullet" }, h("div", { class: "bullet-row" }, area, h("div", { class: "bullet-actions" }, improve, remove)), badge, slot));
  });
  wrap.append(h("button", { type: "button", class: "btn btn-quiet", onclick: () => {
    items.push("");
    ctx.rerender();
  } }, icon("plus"), "Add bullet"));
  return wrap;
};

/** Collapsible entry card. The header reads "Role at Company, dates" when closed. */
const entryCard = (ctx: FormContext, id: string, title: string, onRemove: () => void, ...children: HTMLElement[]): HTMLElement => {
  const open = ctx.open.has(id);
  const panelId = nextId();
  const toggle = h("button", { type: "button", class: "entry-toggle", "aria-expanded": String(open), "aria-controls": panelId }, icon("chevron-down"), h("span", { class: "entry-title" }, title));
  const panel = h("div", { class: "entry-body", id: panelId, hidden: !open }, ...children);
  toggle.addEventListener("click", () => {
    const now = toggle.getAttribute("aria-expanded") !== "true";
    toggle.setAttribute("aria-expanded", String(now));
    panel.hidden = !now;
    if (now) refit(panel);
    if (now) ctx.open.add(id);
    else ctx.open.delete(id);
  });
  const remove = h("button", { type: "button", class: "btn btn-quiet btn-icon", "aria-label": `Remove ${title}`, "data-tip": "Remove entry", onclick: onRemove }, icon("trash-2"));
  return h("div", { class: "entry-card" }, h("div", { class: "entry-head" }, toggle, remove), panel);
};

const emptyState = (title: string, text: string, addLabel: string, onAdd: () => void, ctx: FormContext): HTMLElement =>
  sharedEmptyState(title, text, { label: addLabel, run: onAdd }, { label: "or load the sample CV", run: ctx.loadSample });

const profileForm = (ctx: FormContext): HTMLElement => {
  const p = ctx.cv.profile;
  return h(
    "div",
    null,
    row(2, field("Full name", p.fullName, (v) => { p.fullName = v; ctx.changed(); }), field("Email", p.email, (v) => { p.email = v; ctx.changed(); })),
    row(2, field("Phone", p.phone, (v) => { p.phone = v; ctx.changed(); }), field("Location", p.address, (v) => { p.address = v; ctx.changed(); }, { placeholder: "City, Country" })),
    field("Links (one per line)", p.links.join("\n"), (v) => { p.links = v.split("\n").map((l) => l.trim()).filter(Boolean); ctx.changed(); }, { multiline: true, rows: 2, placeholder: "linkedin.com/in/you\ngithub.com/you" }),
    h("p", { class: "mono note-line" }, "Name, email, phone, links and location are removed before any cloud call (best-effort)."),
  );
};

const summaryForm = (ctx: FormContext): HTMLElement => {
  const slot = h("div", { class: "slot" });
  return h(
    "div",
    null,
    field("Professional summary", ctx.cv.summary, (v) => { ctx.cv.summary = v; ctx.changed(); }, { multiline: true, rows: 4, placeholder: "2 to 3 sentences about who you are and what you offer." }),
    h("button", { type: "button", class: "btn", onclick: (e: Event) => {
      const summaryBtn = e.currentTarget as HTMLElement;
      const facts = summaryFacts(ctx.cv);
      if (!facts) {
        slot.replaceChildren(h("p", { class: "muted" }, "Add a role, education or skills first, so there is something to summarise."));
        return;
      }
      ctx.ai("summary", facts, slot, (text) => { ctx.cv.summary = text; ctx.rerender(); ctx.changed(); toast("Suggestion applied"); }, summaryBtn);
    } }, icon("wand-sparkles"), "Write a summary for me"),
    slot,
  );
};

const addButton = (label: string, onAdd: () => void): HTMLElement => h("button", { type: "button", class: "btn", onclick: onAdd }, icon("plus"), label);

const experienceForm = (ctx: FormContext): HTMLElement => {
  const add = (): void => {
    const e = emptyExperience();
    ctx.cv.experience.push(e);
    ctx.open.add(e.id);
    ctx.rerender();
  };
  if (ctx.cv.experience.length === 0) return emptyState("No roles yet", "Start with your most recent job. Short, specific bullets work best.", "Add experience", add, ctx);
  return h(
    "div",
    null,
    ...ctx.cv.experience.map((e, i) =>
      entryCard(ctx, e.id, entryTitle(e, "New role"), () => removeWithUndo(ctx, ctx.cv.experience, i, "Role"),
        row(2, field("Role", e.role, (v) => { e.role = v; ctx.changed(); }), field("Company", e.company, (v) => { e.company = v; ctx.changed(); })),
        row(3, field("Location", e.location, (v) => { e.location = v; ctx.changed(); }), field("Start", e.start, (v) => { e.start = v; ctx.changed(); }, { placeholder: "Jun 2024" }), field("End", e.end, (v) => { e.end = v; ctx.changed(); }, { placeholder: "Present" })),
        bulletsEditor(ctx, e.bullets, "Bullets"),
      ),
    ),
    addButton("Add experience", add),
  );
};

const educationForm = (ctx: FormContext): HTMLElement => {
  const add = (): void => {
    const e = emptyEducation();
    ctx.cv.education.push(e);
    ctx.open.add(e.id);
    ctx.rerender();
  };
  if (ctx.cv.education.length === 0) return emptyState("No education yet", "Add your degree, course or training.", "Add education", add, ctx);
  return h(
    "div",
    null,
    ...ctx.cv.education.map((e, i) =>
      entryCard(ctx, e.id, entryTitle({ role: e.degree, company: e.school, start: e.start, end: e.end }, "New education"), () => removeWithUndo(ctx, ctx.cv.education, i, "Education"),
        row(2, field("School", e.school, (v) => { e.school = v; ctx.changed(); }), field("Degree", e.degree, (v) => { e.degree = v; ctx.changed(); })),
        row(2, field("Start", e.start, (v) => { e.start = v; ctx.changed(); }), field("End", e.end, (v) => { e.end = v; ctx.changed(); })),
        field("Details", e.details, (v) => { e.details = v; ctx.changed(); }, { multiline: true, rows: 2 }),
      ),
    ),
    addButton("Add education", add),
  );
};

const projectsForm = (ctx: FormContext): HTMLElement => {
  const add = (): void => {
    const p = emptyProject();
    ctx.cv.projects.push(p);
    ctx.open.add(p.id);
    ctx.rerender();
  };
  if (ctx.cv.projects.length === 0) return emptyState("No projects yet", "Projects are a good way to show skills when you have little work history.", "Add project", add, ctx);
  return h(
    "div",
    null,
    ...ctx.cv.projects.map((p, i) =>
      entryCard(ctx, p.id, p.name.trim() || "New project", () => removeWithUndo(ctx, ctx.cv.projects, i, "Project"),
        row(2, field("Project name", p.name, (v) => { p.name = v; ctx.changed(); }), field("Link (optional)", p.link, (v) => { p.link = v; ctx.changed(); })),
        bulletsEditor(ctx, p.bullets, "Bullets"),
      ),
    ),
    addButton("Add project", add),
  );
};

const skillsForm = (ctx: FormContext): HTMLElement =>
  h("div", null, field("Skills (comma separated)", ctx.cv.skills.join(", "), (v) => { ctx.cv.skills = v.split(",").map((s) => s.trim()).filter(Boolean); ctx.changed(); }, { multiline: true, rows: 2, placeholder: "Python, SQL, Excel" }));

const certificationsForm = (ctx: FormContext): HTMLElement => {
  const add = (): void => {
    const c = emptyCertification();
    ctx.cv.certifications.push(c);
    ctx.open.add(c.id);
    ctx.rerender();
  };
  if (ctx.cv.certifications.length === 0) return emptyState("No certifications yet", "Add a certificate or licence, with who issued it and when.", "Add certification", add, ctx);
  return h(
    "div",
    null,
    ...ctx.cv.certifications.map((c, i) =>
      entryCard(ctx, c.id, entryTitle({ role: c.name, company: c.issuer, start: c.year }, "New certification"), () => removeWithUndo(ctx, ctx.cv.certifications, i, "Certification"),
        row(3, field("Certificate name", c.name, (v) => { c.name = v; ctx.changed(); }), field("Issuer", c.issuer, (v) => { c.issuer = v; ctx.changed(); }), field("Year", c.year, (v) => { c.year = v; ctx.changed(); }, { placeholder: "2025" })),
      ),
    ),
    addButton("Add certification", add),
  );
};

const languagesForm = (ctx: FormContext): HTMLElement => {
  const add = (): void => {
    const l = emptyLanguage();
    ctx.cv.languages.push(l);
    ctx.open.add(l.id);
    ctx.rerender();
  };
  if (ctx.cv.languages.length === 0) return emptyState("No languages yet", "Add a language and how well you use it.", "Add language", add, ctx);
  return h(
    "div",
    null,
    ...ctx.cv.languages.map((l, i) =>
      entryCard(ctx, l.id, entryTitle({ role: l.name, company: l.level }, "New language"), () => removeWithUndo(ctx, ctx.cv.languages, i, "Language"),
        row(2, field("Language", l.name, (v) => { l.name = v; ctx.changed(); }), field("Level", l.level, (v) => { l.level = v; ctx.changed(); }, { placeholder: "Native, Fluent, B2" })),
      ),
    ),
    addButton("Add language", add),
  );
};

const volunteeringForm = (ctx: FormContext): HTMLElement => {
  const add = (): void => {
    const v = emptyVolunteering();
    ctx.cv.volunteering.push(v);
    ctx.open.add(v.id);
    ctx.rerender();
  };
  if (ctx.cv.volunteering.length === 0) return emptyState("No volunteering yet", "Community work, clubs and causes you gave time to.", "Add volunteering", add, ctx);
  return h(
    "div",
    null,
    ...ctx.cv.volunteering.map((v, i) =>
      entryCard(ctx, v.id, entryTitle(v, "New volunteering role"), () => removeWithUndo(ctx, ctx.cv.volunteering, i, "Volunteering"),
        row(2, field("Role", v.role, (v2) => { v.role = v2; ctx.changed(); }), field("Organisation", v.org, (v2) => { v.org = v2; ctx.changed(); })),
        row(2, field("Start", v.start, (v2) => { v.start = v2; ctx.changed(); }), field("End", v.end, (v2) => { v.end = v2; ctx.changed(); }, { placeholder: "Present" })),
        bulletsEditor(ctx, v.bullets, "Bullets"),
      ),
    ),
    addButton("Add volunteering", add),
  );
};

const awardsForm = (ctx: FormContext): HTMLElement => {
  const add = (): void => {
    const a = emptyAward();
    ctx.cv.awards.push(a);
    ctx.open.add(a.id);
    ctx.rerender();
  };
  if (ctx.cv.awards.length === 0) return emptyState("No awards yet", "Prizes, scholarships and honours, with who gave them and when.", "Add award", add, ctx);
  return h(
    "div",
    null,
    ...ctx.cv.awards.map((a, i) =>
      entryCard(ctx, a.id, entryTitle({ role: a.title, company: a.issuer, start: a.year }, "New award"), () => removeWithUndo(ctx, ctx.cv.awards, i, "Award"),
        row(3, field("Award title", a.title, (v) => { a.title = v; ctx.changed(); }), field("Issuer", a.issuer, (v) => { a.issuer = v; ctx.changed(); }), field("Year", a.year, (v) => { a.year = v; ctx.changed(); }, { placeholder: "2025" })),
      ),
    ),
    addButton("Add award", add),
  );
};

/** Free-form lines for a custom section: plain text rows, no AI improve (there is no fixed shape to improve against). */
const linesEditor = (ctx: FormContext, lines: string[], heading: string): HTMLElement => {
  const wrap = h("div", { class: "bullets" }, h("h4", null, heading));
  lines.forEach((text, i) => {
    const area = h("textarea", { rows: 1, "aria-label": `${heading} ${i + 1}`, placeholder: "One line per entry", value: text }) as HTMLTextAreaElement;
    area.addEventListener("input", () => {
      lines[i] = area.value;
      ctx.changed();
    });
    autogrow(area);
    const remove = h("button", { type: "button", class: "btn btn-quiet btn-icon", "aria-label": `Remove ${heading.toLowerCase()} ${i + 1}`, "data-tip": "Remove", onclick: () => removeWithUndo(ctx, lines, i, "Line") }, icon("trash-2"));
    wrap.append(h("div", { class: "bullet" }, h("div", { class: "bullet-row" }, area, h("div", { class: "bullet-actions" }, remove))));
  });
  wrap.append(h("button", { type: "button", class: "btn btn-quiet", onclick: () => {
    lines.push("");
    ctx.rerender();
  } }, icon("plus"), "Add line"));
  return wrap;
};

const customSectionForm = (ctx: FormContext, section: CustomSection): HTMLElement =>
  h(
    "div",
    null,
    field("Section title", section.title, (v) => { section.title = v; ctx.changed(); }, { placeholder: "e.g. Publications, Interests, Courses" }),
    linesEditor(ctx, section.lines, "Lines"),
    h("p", { class: "muted" }, "Each line appears as a bullet in the preview, the PDF and the plain-text version."),
  );

export const renderSection = (section: SectionId, ctx: FormContext): HTMLElement => {
  if (section.startsWith("custom:")) {
    const custom = ctx.cv.customSections.find((c) => `custom:${c.id}` === section);
    return custom
      ? customSectionForm(ctx, custom)
      : h("div", null, h("p", { class: "muted" }, "This section was removed. Pick another section from the list."));
  }
  switch (section as SectionKey) {
    case "profile": return profileForm(ctx);
    case "summary": return summaryForm(ctx);
    case "experience": return experienceForm(ctx);
    case "education": return educationForm(ctx);
    case "projects": return projectsForm(ctx);
    case "skills": return skillsForm(ctx);
    case "certifications": return certificationsForm(ctx);
    case "languages": return languagesForm(ctx);
    case "volunteering": return volunteeringForm(ctx);
    case "awards": return awardsForm(ctx);
    // Unknown built-in key: never crash, never render nothing.
    default: return h("div", null, h("p", { class: "muted" }, "Unknown section. Pick another section from the list."));
  }
};
