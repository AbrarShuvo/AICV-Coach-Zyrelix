import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

const src = (rel: string): string => readFileSync(new URL(rel, import.meta.url), "utf8");

/** The spotlight rules live between the Spotlight and Templates gallery banners. */
const spotlightCss = (): string => {
  const css = src("../../styles/landing.css");
  return css.slice(css.indexOf("/* ----- Spotlight"), css.indexOf("/* ----- Templates gallery"));
};

describe("Pass 4 Stage 3: nav", () => {
  it("nav is transparent black with a hairline border; links 14px at 80% white", () => {
    const css = src("../../styles/landing.css");
    expect(css).toContain(".nav { position: sticky; top: 0; z-index: 40; height: 4rem; background: color-mix(in srgb, var(--bg) 80%, transparent);");
    expect(css).toContain("border-bottom: 1px solid var(--line); }");
    expect(css).toContain(".nav-link { display: inline-flex; align-items: center; min-height: var(--hit); padding: 0 var(--s-3); background: none; border: 0; border-radius: var(--r-input); font: 400 var(--fs-14)/1 var(--font-sans); color: color-mix(in srgb, var(--ink) 80%, transparent);");
    // The old solid bar (surface at 92% + strong border) is gone.
    expect(css).not.toContain("color-mix(in srgb, var(--surface) 92%, transparent)");
  });

  it("emerald marks the active nav accent; dropdown panels are hairline with 14px items", () => {
    const css = src("../../styles/landing.css");
    expect(css).toContain('.nav-link[aria-current="true"] { color: var(--brand); }');
    expect(css).toContain('.nav-link[aria-expanded="true"] { background: var(--sunk); color: var(--ink); }');
    expect(css).toContain(".popover { animation: pop-in 150ms var(--ease); border-color: var(--line); }");
    expect(css).toContain(".nav-menu-rich-icon { flex: none; width: 2rem; height: 2rem; display: grid; place-items: center; border: 1px solid var(--line); border-radius: var(--r-input); color: var(--ink); }");
    expect(css).toContain(".nav-menu-rich-title { font: 600 var(--fs-body)/1.333 var(--font-sans); letter-spacing: -0.005em; color: var(--ink); }");
    expect(css).toContain(".nav-menu-rich-desc { font-size: var(--fs-body); line-height: 1.333; letter-spacing: -0.005em; color: var(--muted); }");
    // The scroll spy can mark the dropdown for the section in view.
    const text = src("./landing.ts");
    expect(text).toContain('dropdown("Product", productItems, "how")');
    expect(text).toContain('dropdown("Templates", templatesItems, "templates")');
    expect(text).toContain('const dropdown = (label: string, items: RichItem[], section?: string): HTMLElement => {');
  });

  it("Start free stays the white 8px button and the mobile sheet still works", () => {
    const text = src("./landing.ts");
    expect(text).toContain('class: "btn btn-pill btn-primary", onclick: () => openEditor({ sample: true }) }, "Start free"');
    expect(text).toContain('class: "nav-link nav-open", onclick: () => openEditor() }, "Open editor"');
    // .btn-pill keeps its name for the landing CTA hooks but is 8px, and
    // .btn-primary is white in dark mode (see base.css).
    const base = src("../../styles/base.css");
    expect(base).toContain(".btn-pill { border-radius: var(--r-input);");
    expect(base).toContain(".btn-primary { background: #ffffff; border-color: #ffffff; color: #0A0F0D;");
    // Mobile sheet: still mounted at the view root, not inside the header.
    expect(text).toContain('createSheet("Menu", { full: true })');
    expect(text).toContain('class: "sheet-nav", "aria-label": "Mobile"');
    expect(text).toContain("return { el: header, menuEl: menu.el };");
  });
});

describe("Pass 4 Stage 3: proof row", () => {
  it("quiet scale: 28px values, 20px denominators, 15px muted labels, centred, lots of space", () => {
    const css = src("../../styles/landing.css");
    // 96px top + bottom (var(--s-9)) around small centred stats.
    expect(css).toContain(".proof { background: var(--proof-bg); color: var(--proof-ink); padding-block: var(--s-9); }");
    expect(src("../../styles/tokens.css")).toContain("--s-9: 6rem;");
    expect(css).toContain(".stat { display: grid; gap: var(--s-2); align-content: start; justify-items: center; text-align: center;");
    expect(css).toContain(".stat-value { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: center; gap: var(--s-2); font-size: var(--fs-28);");
    expect(css).toContain(".stat-value.mono { font-family: var(--font-sans); font-variant-numeric: tabular-nums; font-size: var(--fs-28);");
    expect(css).toContain(".stat-den { color: var(--proof-muted); font-size: var(--fs-20); }");
    expect(css).toContain(".stat-word { font: 600 var(--fs-20)/1.1 var(--font-sans);");
    expect(css).toContain(".stat-label { font-size: var(--fs-body); line-height: 1.333; letter-spacing: -0.005em; color: var(--proof-muted);");
    // The old 40px values are gone everywhere (desktop and the 480px rule).
    expect(css).not.toContain("font-size: var(--fs-40); line-height: 1; color: var(--proof-ink);");
    expect(css).toContain(".stat-value { min-height: 1.75rem; }");
  });

  it("values are still computed from code, nothing invented", () => {
    const text = src("./landing.ts");
    expect(text).toContain("TEMPLATE_ORDER.length + PORTFOLIO_TEMPLATES.length");
    expect(text).toContain("runSampleAtsCheck");
    expect(text).toContain("countUp(num, report.passed)");
    expect(text).toContain("ATS checks passed on the sample CV, run in your browser");
    expect(text).toContain("CV copies stored on our servers. There's no database, and AI text isn't logged.");
  });
});

describe("Pass 4 Stage 3: spotlight", () => {
  it("the first state is still Blog Light", () => {
    const text = src("./landing.ts");
    expect(text).toContain('{ template: "abrar-blog-light", accent: "#5b29fe", mode: "light" },');
    expect(text).toContain("const SPOTLIGHT_STATES: Array<{ template: PortfolioTemplateId; accent: string; mode: \"light\" | \"dark\" }>");
  });

  it("the frame scrolls through the whole portfolio: position survives template switches", () => {
    const text = src("./landing.ts");
    // A template switch reloads the framed document, which resets its scroll
    // to the top. Without the load listener the frame would only ever show
    // the hero (~96px of scroll in the 4s before the next switch, while the
    // sample portfolio is seven sections plus a footer).
    expect(text).toContain('frame.addEventListener("load", () => {');
    expect(text).toContain("let savedScroll = 0;");
    expect(text).toContain("doc.scrollTop = Math.min(savedScroll, max);");
    expect(text).toContain("savedScroll = doc.scrollTop;");
    // The scroll stops at the bottom at the end of the page.
    expect(text).toContain("doc.scrollTop = max;");
    expect(text).toContain("window.cancelAnimationFrame(scrollRaf);");
    expect(text).toContain("const SPOTLIGHT_STEP_MS = 4000;");
  });

  it("scroll speed is derived from the framed height so a full traversal takes about a minute", () => {
    const text = src("./landing.ts");
    expect(text).toContain("const SPOTLIGHT_TRAVERSE_FRAMES = 60 * 60;");
    expect(text).toContain("scrollSpeed = max / SPOTLIGHT_TRAVERSE_FRAMES;");
    expect(text).toContain("const next = doc.scrollTop + scrollSpeed;");
    expect(text).not.toContain("const next = doc.scrollTop + 0.4;");
  });

  it("the panel beside the frame drives the change; it pauses on hover and is static under reduced motion", () => {
    const text = src("./landing.ts");
    expect(text).toContain('class: "spotlight-panel", "aria-label": "Portfolio controls"');
    expect(text).toContain('class: "spotlight-chip"');
    expect(text).toContain('class: "spotlight-dot"');
    expect(text).toContain("renderState(state)");
    // The frame chrome shows which template the panel selected.
    expect(text).toContain('h("div", { class: "hero-frame spotlight-frame-wrap" }, h("div", { class: "hero-frame-bar" }');
    expect(text).toContain("frameTitle.textContent = PORTFOLIO_TEMPLATES.find((t) => t.id === s.template)?.name ?? s.template;");
    expect(text).toContain('frameWrap.addEventListener("mouseenter"');
    expect(text).toContain('panel.addEventListener("mouseenter"');
    expect(text).toContain("if (paused || !visible || reducedMotion()) return;");
    expect(text).toContain("if (reducedMotion()) return;");
    expect(text).toContain('"Build your portfolio"');
    const css = src("../../styles/landing.css");
    expect(css).toContain(".spotlight-stage { position: relative; margin-top: var(--s-6); display: grid; grid-template-columns: minmax(0, 1fr) 15rem;");
  });

  it("frame + panel use the site palette only. Ink actives, hairlines, no template colours", () => {
    const css = spotlightCss();
    expect(css).toContain(".spotlight-frame-wrap { transition: opacity 300ms var(--ease); border-color: var(--line); }");
    expect(css).toContain(".spotlight-panel { position: static; max-width: none; display: grid; gap: var(--s-2); padding: var(--s-3) var(--s-4); background: var(--surface); border: 1px solid var(--line);");
    expect(css).toContain(".spotlight-panel-label { margin: 0; font: 500 var(--fs-12)/1.2 var(--font-sans); letter-spacing: 0; color: var(--muted); }");
    expect(css).toContain(".spotlight-chip { padding: 0.35rem 0.7rem; border-radius: var(--r-input); border: 1px solid var(--line);");
    expect(css).toContain('.spotlight-chip[aria-pressed="true"] { background: var(--ink); color: var(--bg); border-color: transparent; }');
    expect(css).toContain('.spotlight-dot[aria-pressed="true"] { border-color: var(--ink); box-shadow: 0 0 0 2px var(--bg), 0 0 0 3px var(--ink); }');
    // No template palette hexes in the spotlight rules (Blog Light accent,
    // Elias orange, Dark Studio green, the green/dark accent presets).
    for (const hex of ["#5b29fe", "#ff4829", "#34d399", "#0f5132", "#c2410c"]) {
      expect(css, `spotlight CSS leaks template accent ${hex}`).not.toContain(hex);
    }
    expect(css).not.toContain("var(--gold)");
  });
});
