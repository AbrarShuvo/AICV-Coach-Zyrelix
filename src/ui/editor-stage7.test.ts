import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { addableSections } from "./section-list";
import { emptyCv, resolveOrder } from "../cv/types";
import type { SectionId } from "../cv/types";

const src = (rel: string): string => readFileSync(new URL(rel, import.meta.url), "utf8");

const editorCss = src("../styles/editor.css");
/** Everything Stage 7 added to editor.css lives after this marker. */
const stage7 = editorCss.slice(editorCss.indexOf("Pass 4 Stage 7"));
const designPanelCss = src("../styles/design-panel.css");
const sectionsCss = src("../styles/sections.css");

describe("Pass 4 Stage 7: CV editor chrome: hairline borders", () => {
  it("scopes every --line-strong border in the editor down to the 0.06 hairline", () => {
    expect(stage7).toContain(".editor-view { --line-strong: var(--line); }");
    // The measured hairline is rgba(255,255,255,0.06) in dark. That is --line.
    expect(src("../styles/tokens.css")).toContain("--line: rgb(255 255 255 / 0.06);");
    // The override is editor-scoped: the token itself is unchanged.
    expect(src("../styles/tokens.css")).toContain("--line-strong: rgb(255 255 255 / 0.06);");
  });

  it("does not hard-code a border colour anywhere in the Stage 7 block", () => {
    // The only hex in the block is the #050505 dark canvas; borders use tokens.
    expect(stage7.match(/#[0-9a-f]{6}/gi)).toEqual(["#050505"]);
    expect(stage7).not.toContain("border: 1px solid #");
    expect(stage7).not.toContain("rgb(244");
  });
});

describe("Pass 4 Stage 7: CV editor chrome: 12px labels at full ink", () => {
  it("field labels are 12px and design-panel legends are 12px sans, not mono", () => {
    expect(src("../styles/components.css")).toContain(".field > label, .field-label, .pf-field > span, .pf-field-label, .design-field > legend, .design-field-title { font: 500 var(--fs-12)/1.3 var(--font-sans);");
    const legend = designPanelCss.slice(designPanelCss.indexOf(".design-field > legend"));
    expect(legend).toContain("font: 500 var(--fs-12) / 1.3 var(--font-sans);");
    expect(legend).not.toContain("var(--font-mono)");
  });

  it("editor form text reads at full ink, not Stage 1's 60% muted", () => {
    // Stage 1's global rule is untouched (landing + portfolio keep it).
    expect(src("../styles/base.css")).toContain("p, li, dd, dt, label, summary, figcaption, th, td, legend { color: var(--muted); }");
    // The editor scopes its labels and helper text back to full ink.
    expect(stage7).toContain(".editor-view .field > label, .editor-view .field-label, .editor-view .design-field > legend, .editor-view .design-field-title, .editor-view h4 { color: var(--ink); }");
    expect(stage7).toContain(".editor-view .section-list-hint, .editor-view .section-list-add-title, .editor-view .section-row-note, .editor-view .checklist-items li, .editor-view .checklist-items .muted, .editor-view .stays-note, .editor-view .ats-check p, .editor-view .ats > p.muted, .editor-view .ats-score, .editor-view .empty-state p, .editor-view .note-line, .editor-view .design-note { color: var(--ink); }");
  });
});

describe("Pass 4 Stage 7: CV editor chrome: compact 28-32px controls", () => {
  it("buttons, inputs, selects, segmented controls and icon buttons are 2rem in the editor", () => {
    for (const rule of [
      ".editor-view .btn { min-height: 2rem; }",
      ".editor-view .btn-sm { min-height: 2rem; }",
      ".editor-view .btn-icon { width: 2rem; min-height: 2rem; }",
      ".editor-view .info-btn { width: 2rem; min-height: 2rem; }",
      ".editor-view .chip { min-height: 2rem; }",
      '.editor-view input[type="text"], .editor-view input[type="email"], .editor-view input[type="tel"], .editor-view input[type="url"], .editor-view input[type="file"], .editor-view textarea { min-height: 2rem; }',
      ".editor-view .ui-select { min-height: 2rem; }",
      ".editor-view .seg-btn { min-height: 2rem; }",
      ".editor-view .design-seg-btn, .editor-view .design-accent-btn { min-height: 2rem; }",
      ".editor-view .ui-switch { min-height: 2rem; }",
      ".editor-view .doc-name { min-height: 2rem; }",
      ".editor-view .entry-toggle { min-height: 2rem; }",
    ]) {
      expect(stage7, `missing compact rule: ${rule}`).toContain(rule);
    }
    // Design-panel controls compact in their own (CV-only) stylesheet.
    expect(designPanelCss).not.toContain("min-height: var(--hit);");
    // The rail rows are 36px, not 32px: their label is the click target.
    expect(sectionsCss).toContain("min-height: 2.25rem;");
  });

  it("the zoom control keeps its 32px buttons and the mobile tab bar keeps 44px", () => {
    expect(stage7).toContain(".editor-view .zoom-control .seg-btn { min-height: 2rem; }");
    expect(stage7).toContain(".editor-view .bottom-tabs .seg-btn { min-height: var(--hit); }");
  });

  it("coarse pointers get the 44px touch target back", () => {
    expect(stage7).toContain("@media (pointer: coarse) {");
    const coarse = stage7.slice(stage7.indexOf("@media (pointer: coarse)"));
    expect(coarse).toContain("min-height: var(--hit);");
    expect(coarse).toContain(".editor-view .btn-icon, .editor-view .info-btn { width: var(--hit); }");
    expect(coarse).toContain(".editor-view .section-row { min-height: var(--hit); }");
  });
});

describe("Pass 4 Stage 7: CV editor chrome: darker canvas behind the paper", () => {
  it("frames the preview scroll as a near-black canvas in dark theme only (Stage 2 hero treatment)", () => {
    expect(stage7).toContain('.editor-view .preview-scroll { padding: var(--s-4); background: var(--bg); border: 1px solid var(--line); border-radius: var(--r-panel); }');
    expect(stage7).toContain(':root[data-theme="dark"] .editor-view .preview-scroll { background: #050505; }');
    expect(stage7).toContain(':root[data-theme="dark"] .editor-view .preview-scroll .paper { box-shadow: 0 24px 48px rgb(0 0 0 / 0.45); }');
    // Same canvas value as the hero demo frame.
    expect(src("../styles/landing.css")).toContain(".demo-paper-wrap {");
    expect(src("../styles/landing.css")).toContain("background: #050505;");
  });

  it("does not recolour the white CV paper or its templates", () => {
    expect(editorCss).toContain(".paper { background: #ffffff; color: #111111;");
    expect(editorCss).toContain('.paper h1 { font-family: Helvetica, Arial, sans-serif; font-size: 1.5rem;');
    // The Stage 7 block touches the paper's shadow only, never its colours.
    expect(stage7).not.toContain(".paper { background");
    expect(stage7).not.toContain(".paper { color");
    expect(stage7).not.toContain("background: #ffffff");
  });
});

describe("Pass 4 Stage 7: CV editor chrome: panel headers with small icon buttons", () => {
  it("the section-list header has a small icon button that collapses the panel", () => {
    const list = src("./section-list.ts");
    expect(list).toContain('class: "section-list-head"');
    expect(list).toContain('class: "btn btn-quiet btn-icon"');
    expect(list).toContain('"Expand section list"');
    expect(list).toContain('"Collapse section list"');
    expect(list).toContain('"aria-expanded": String(!collapsed)');
    expect(list).toContain('classList.toggle("is-collapsed", collapsed)');
    expect(list).toContain('class: "section-list-body"');
    expect(sectionsCss).toContain(".section-list.is-collapsed .section-list-body { display: none; }");
    expect(sectionsCss).toContain(".section-list.is-collapsed .section-list-head .icon { transform: rotate(-90deg); }");
  });

  it("the other panel headers already carry small icon buttons (now 32px)", () => {
    const editor = src("./editor.ts");
    // Design drawer head: title + close icon button.
    expect(editor).toContain('h("div", { class: "design-drawer-head" }, h("h2", { class: "panel-title-sm" }, "Design"), designCloseBtn)');
    expect(editor).toContain('const designCloseBtn = h("button", { type: "button", class: "btn btn-quiet btn-icon", "aria-label": "Close design panel"');
    // Checklist head: title + hide icon button.
    expect(editor).toContain('"aria-label": "Hide checklist"');
    // Form head: title + move up/down icon buttons.
    expect(editor).toContain('class: "btn btn-quiet btn-icon form-move is-up"');
    expect(editor).toContain('class: "btn btn-quiet btn-icon form-move"');
    // Entry head: toggle + remove icon button.
    expect(src("./forms.ts")).toContain('h("button", { type: "button", class: "btn btn-quiet btn-icon", "aria-label": `Remove ${title}`');
    // Side sheets (ledger, My data): title + close icon button.
    expect(src("./sheet.ts")).toContain('const closeBtn = h("button", { type: "button", class: "btn btn-quiet btn-icon", "aria-label": `Close ${title}`');
  });
});

describe("Pass 4 Stage 7: CV editor chrome: nothing else moved", () => {
  it("introduces no template accent colour (gold tint now means 'sent to AI')", () => {
    expect(stage7).not.toContain("b7abf0");
    expect(stage7).not.toContain("6b5ca5");
    expect(stage7).not.toContain("5b29fe");
    expect(stage7).not.toContain("--cloud");
  });

  it("does not change button radius (8px, decided) or section spacing (120px, decided)", () => {
    expect(stage7).not.toContain("border-radius: 999px");
    expect(stage7).not.toContain("r-pill");
    expect(stage7).not.toContain("--section");
    expect(src("../styles/tokens.css")).toContain("--section: 7.5rem;");
    expect(src("../styles/base.css")).toContain(".btn-pill { border-radius: var(--r-input);");
  });

  it("does not leak into the landing page, templates page or portfolio editor", () => {
    // The canvas colour itself is shared with the hero demo frame (that is
    // the point of the treatment); the editor selectors must not appear
    // in the landing or portfolio stylesheets.
    expect(src("../styles/landing.css")).not.toContain("section-list-head");
    expect(src("../styles/landing.css")).not.toContain(".editor-view");
    expect(src("../styles/portfolio.css")).not.toContain("section-list-head");
    expect(src("../styles/portfolio.css")).not.toContain(".editor-view");
  });

  it("every feature is still present in the CV editor", () => {
    const editor = src("./editor.ts");
    const forms = src("./forms.ts");
    const list = src("./section-list.ts");
    // AI actions: Improve (per bullet), Tailor, ATS, cover letter.
    expect(forms).toContain('"Improve"');
    expect(editor).toContain('"Tailor to job"');
    expect(editor).toContain('"Cover letter"');
    expect(editor).toContain('"ATS view"');
    expect(editor).toContain("createAtsView");
    // Ledger, theme toggle, undo/redo in the ⋯ menu.
    expect(editor).toContain('item("Privacy ledger"');
    expect(editor).toContain('item("Toggle theme"');
    expect(editor).toContain('item("Undo"');
    expect(editor).toContain('item("Redo"');
    // Template picker, PDF export, drag-and-drop reorder, mobile tabs.
    expect(editor).toContain("onTemplateChange: (id) => applyTemplate(id)");
    expect(editor).toContain("downloadPdf");
    expect(editor).toContain('"Download PDF"');
    expect(list).toContain("draggable: true");
    expect(editor).toContain('class: "segmented bottom-tabs"');
    expect(editor).toContain("mobile-show-edit");
    expect(editor).toContain("mobile-show-preview");
  });
});

describe("section list: a section already in the list never appears under 'Add a section'", () => {
  it("addableSections is empty for a fresh CV (all four built-ins are always in the resolved order)", () => {
    expect(addableSections(resolveOrder(emptyCv()))).toEqual([]);
  });

  it("addableSections returns only built-ins missing from the order", () => {
    const order = ["summary", "experience", "education", "projects", "skills", "certifications", "languages", "volunteering"] as SectionId[];
    expect(addableSections(order)).toEqual(["awards"]);
  });

  it("refresh renders Add buttons only from addableSections, never the raw ADDABLE list", () => {
    const list = src("./section-list.ts");
    expect(list).toContain("...addableSections(order).map(addBuiltIn)");
    expect(list).not.toContain("...ADDABLE.map(addBuiltIn)");
  });
});
