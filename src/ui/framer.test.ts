import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { DEFAULT_DESIGN, loadDesign, saveDesign } from "../cv/design";
import type { DesignSettings } from "../cv/design";
import { onceVisible } from "./motion";

const src = (rel: string): string => readFileSync(new URL(rel, import.meta.url), "utf8");

/** In-memory stand-in for localStorage (loadDesign/saveDesign take a Store). */
const fakeStore = (): { data: Map<string, string>; getItem(k: string): string | null; setItem(k: string, v: string): void } => {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => { data.set(k, v); } };
};

describe("template persistence (Prompt 6 flip regression)", () => {
  it("re-reading the persisted design recovers Classic after an in-memory flip to Mono Poster", () => {
    const store = fakeStore();
    saveDesign({ ...DEFAULT_DESIGN, template: "classic" }, store);
    // The bug: a mode switch changed the editor's in-memory copy with no click.
    const inMemory: DesignSettings = { ...DEFAULT_DESIGN, template: "mono-poster" };
    expect(inMemory.template).toBe("mono-poster");
    // The guard: renderAll re-reads the persisted copy, so the editor can
    // never show a template that differs from what is stored.
    expect(loadDesign(store).template).toBe("classic");
  });

  it("save/load round-trips every template id", () => {
    const store = fakeStore();
    for (const template of ["classic", "mono-poster", "noir-accent"] as const) {
      saveDesign({ ...DEFAULT_DESIGN, template }, store);
      expect(loadDesign(store).template).toBe(template);
    }
  });

  it("editor renderAll re-reads the persisted design before painting (source guard)", () => {
    const text = src("./editor.ts");
    const renderAll = text.slice(text.indexOf("const renderAll"));
    const reread = renderAll.indexOf("design = loadDesign();");
    const paint = renderAll.indexOf("designPanel.setDesign(design)");
    expect(reread).toBeGreaterThan(-1);
    expect(paint).toBeGreaterThan(-1);
    expect(reread).toBeLessThan(paint);
  });
});

describe("shared app shell parity (Prompt 6 top-bar defect)", () => {
  it("both editors build their top bar from createAppBar with the same controls", () => {
    for (const file of ["./editor.ts", "./portfolio.ts"]) {
      const text = src(file);
      expect(text).toContain("createAppBar({");
      for (const key of ["docName:", "savedLabel:", "primaryBtn:"]) {
        expect(text, `${file} is missing ${key}`).toContain(key);
      }
      expect(text, `${file} is missing moreBtn`).toContain("moreBtn,");
      // §1 bar, exactly: no undo/redo buttons, no ledger button, no demo pill.
      const call = text.slice(text.indexOf("createAppBar({"), text.indexOf("});", text.indexOf("createAppBar({")));
      for (const key of ["undo:", "redo:", "ledgerBtn:", "demoTag:"]) {
        expect(call, `${file} still passes ${key} to the bar`).not.toContain(key);
      }
    }
  });

  it("neither editor builds its own inline app-bar header any more", () => {
    expect(src("./editor.ts")).not.toContain('h("header", { class: "app-bar"');
    expect(src("./portfolio.ts")).not.toContain('h("header", { class: "app-bar');
  });

  it("the shared bar itself carries save status and theme toggle, nothing else", () => {
    const text = src("./shell.ts");
    expect(text).not.toContain('aria-label": "Undo"');
    expect(text).not.toContain('aria-label": "Redo"');
    expect(text).not.toContain("ledgerButton");
    expect(text).not.toContain("demoTag");
    expect(text).toContain("themeToggle()");
    expect(text).toContain("savedLabel");
  });

  it("undo/redo live in the ⋯ menus, with the ledger beside them", () => {
    for (const file of ["./editor.ts", "./portfolio.ts"]) {
      const text = src(file);
      expect(text).toContain('item("Undo"');
      expect(text).toContain('item("Redo"');
      expect(text).toContain('item("Privacy ledger"');
    }
  });
});

describe("landing FAQ accordion", () => {
  it("uses native details/summary with five questions", () => {
    const text = src("./landing/landing.ts");
    expect(text).toContain('h("details", { class: "faq-item" }');
    expect(text).toContain('h("summary", null, h("span", null, q), icon("chevron-down"))');
    const faqBlock = text.slice(text.indexOf("const FAQ"), text.indexOf("];", text.indexOf("const FAQ")));
    const items = faqBlock.split("\n").filter((l) => l.trim().startsWith('["'));
    expect(items.length).toBe(5);
  });

  it("rotates the chevron when a question is open", () => {
    expect(src("../styles/landing.css")).toContain(".faq-item[open] summary .icon { transform: rotate(180deg); }");
  });
});

describe("reveal-on-scroll fallback", () => {
  it("calls the callback at once when IntersectionObserver is missing", () => {
    let called = 0;
    onceVisible({} as Element, () => { called += 1; });
    expect(called).toBe(1);
  });

  it("fires through a fake IntersectionObserver only when intersecting", () => {
    let observed: Element | null = null;
    let disconnected = false;
    const handlers: Array<(entries: Array<{ isIntersecting: boolean }>) => void> = [];
    class FakeIO {
      constructor(cb: (entries: Array<{ isIntersecting: boolean }>) => void) { handlers.push(cb); }
      observe(el: Element): void { observed = el; }
      disconnect(): void { disconnected = true; }
    }
    (globalThis as unknown as { IntersectionObserver: typeof FakeIO }).IntersectionObserver = FakeIO;
    try {
      let called = 0;
      const el = {} as Element;
      onceVisible(el, () => { called += 1; });
      expect(observed).toBe(el);
      expect(handlers).toHaveLength(1);
      handlers[0]?.([{ isIntersecting: false }]);
      expect(called).toBe(0);
      handlers[0]?.([{ isIntersecting: true }]);
      expect(called).toBe(1);
      expect(disconnected).toBe(true);
    } finally {
      delete (globalThis as unknown as { IntersectionObserver?: unknown }).IntersectionObserver;
    }
  });

  it("the landing wires the fallback for every .reveal section when scroll-driven CSS is unsupported", () => {
    const text = src("./landing/landing.ts");
    expect(text).toContain('CSS.supports("animation-timeline: view()")');
    expect(text).toContain('onceVisible(section, () => section.classList.add("in"))');
  });
});

describe("Framer landing (Prompt 7)", () => {
  it("has the new hero headline, the framed editor demo and the 12s scripted loop", () => {
    const text = src("./landing/landing.ts");
    expect(text).toContain("Rewrite your CV without sending");
    expect(text).toContain('"your name"');
    expect(text).toContain(" to the AI.");
    expect(text).toContain('class: "hero-frame demo-frame"');
    expect(text).toContain("DEMO_LOOP_MS");
    expect(text).toContain("name and email removed");
    expect(text).toContain('class: "btn btn-pill btn-primary btn-lg"');
  });

  it("has the Product dropdown, Templates/Portfolio/Privacy links and Start free", () => {
    const text = src("./landing/landing.ts");
    expect(text).toContain('dropdown("Product"');
    expect(text).toContain('dropdown("Templates"');
    // No Resources dropdown while the repo is private: its links (repo,
    // threat model, changelog, licence) are all removed.
    expect(text).not.toContain('dropdown("Resources"');
    expect(text).toContain('"Start free"');
    expect(text).toContain('"Open editor"');
    expect(text).toContain('class: "nav-menu-rich-item menu-item"');
  });

  it("shows the real templates gallery and the real portfolio site", () => {
    const text = src("./landing/landing.ts");
    expect(text).toContain("createTemplatesSection");
    expect(text).toContain("gallery-tabs");
    expect(text).toContain("renderPortfolioHtml(");
    expect(text).toContain("samplePortfolio()");
  });

  it("the contrast script covers the neutral palette and the emerald accent", () => {
    const text = src("../../scripts/contrast.mjs");
    expect(text).toContain("#2FD08F");
    expect(text).toContain('bg: "#000000"');
    expect(text).toContain("elevated");
    expect(text).toContain("#7E5E1A");
    expect(text).toContain("#E8C77A");
  });

  it("the shared bar fits at 390px: theme toggle hides into the ⋯ menu at ≤639px", () => {
    const css = src("../styles/editor.css");
    expect(css).toContain(".app-bar .theme-toggle { display: none; }");
    expect(src("./editor.ts")).toContain('item("Toggle theme", "sun", () => toggleTheme())');
    expect(src("./editor.ts")).toContain('item("Privacy ledger", "list", () => deps.openLedger())');
    expect(src("./portfolio.ts")).toContain('item("Toggle theme", "sun", () => toggleTheme())');
    expect(src("./portfolio.ts")).toContain('item("Privacy ledger", "list", () => deps.openLedger())');
  });

  it("scroll reveal targets .reveal itself (a supporting browser must not leave sections at opacity 0)", () => {
    const css = src("../styles/motion.css");
    expect(css).toContain("@supports (animation-timeline: view())");
    const block = css.slice(css.indexOf("@supports (animation-timeline: view())"));
    expect(block).toContain(".reveal { animation: rise");
    expect(block).not.toContain(".reveal-scroll");
  });

  it("every var(--x) used without a fallback is defined in tokens.css", () => {
    const tokens = src("../styles/tokens.css");
    const defined = new Set([...tokens.matchAll(/--([a-z0-9-]+):/g)].map((m) => m[1]));
    const cssFiles = ["base.css", "components.css", "editor.css", "landing.css", "motion.css", "portfolio.css", "sections.css", "templates.css", "templates-page.css"];
    const missing: string[] = [];
    for (const file of cssFiles) {
      const css = src(`../styles/${file}`);
      for (const m of css.matchAll(/var\(--([a-z0-9-]+)\)/g)) {
        if (!defined.has(m[1]) && !missing.includes(`${file}: --${m[1]}`)) missing.push(`${file}: --${m[1]}`);
      }
    }
    expect(missing).toEqual([]);
  });
});

describe("Prompt 6 re-run (P6R): design panel, motion, gallery, components", () => {
  it("the CV Design panel carries a Template control wired to applyTemplate", () => {
    const panel = src("./design-panel.ts");
    expect(panel).toContain('h("legend", null, "Template")');
    expect(panel).toContain('h("optgroup"');
    expect(panel).toContain("onTemplateChange");
    expect(panel).toContain("TEMPLATE_META");
    expect(src("./editor.ts")).toContain("onTemplateChange: (id) => applyTemplate(id)");
  });

  it("motion is pass-3: 500-700ms rise on enter, 150ms dropdowns, transform/opacity only. Loops are JS-driven and pause on hover", () => {
    const motion = src("../styles/motion.css");
    expect(motion).toContain("500-700ms");
    expect(motion).toContain("nav dropdowns\n   150ms");
    expect(motion).toContain("rise 600ms");
    expect(motion).not.toContain("infinite");
    const landing = src("../styles/landing.css");
    expect(landing).not.toContain("infinite");
    expect(landing).not.toContain("8s ");
    expect(landing).not.toContain("rewrite-old-in");
    expect(landing).not.toContain("rewrite-new-in");
    expect(src("../styles/tokens.css")).not.toContain("--dur-slow");
    // The hero demo loops by design (the brief); the spotlight and
    // feature demos play once. All pause on hover and go static under
    // reduced motion.
    const text = src("./landing/landing.ts");
    expect(text).toContain('demoFrame.addEventListener("mouseenter"');
    expect(text).toContain('frameWrap.addEventListener("mouseenter"');
    expect(text).toContain("reducedMotion()");
  });

  it("gallery thumbnails re-fit on resize, visibility and font load (not just on mount)", () => {
    const text = src("./template-gallery.ts");
    expect(text).toContain("ResizeObserver");
    expect(text).toContain("IntersectionObserver");
    expect(text).toContain("document.fonts.ready");
    expect(text).toContain('rootMargin: "200px"');
  });

  it("landing + templates-page cards re-fit per thumb when they become visible", () => {
    // Grid-level observers miss a thumb that was hidden (tab/filter) or
    // zero-width at mount; each card's own observers catch it the moment
    // it gets a size, so miniatures never stay blank.
    const cards = src("./template-cards.ts");
    expect(cards).toContain("export const observeCardFit");
    expect(cards).toContain("rootMargin: \"200px\"");
    const landing = src("./landing/landing.ts");
    expect(landing).toContain("observeCardFit(card, fit)");
    const page = src("./templates-page.ts");
    expect(page).toContain("observeCardFit(card, fit)");
  });

  it("landing template cards sit in a 4-column grid and lift on hover (no strip, no grey boxes)", () => {
    const css = src("../styles/landing.css");
    expect(css).toContain(".templates-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr));");
    expect(css).toContain(".templates-grid .template-card:hover { transform: translateY(-4px);");
    expect(css).not.toContain(".templates-strip");
  });

  it("the preview header never squeezes its tabs under the zoom control", () => {
    const css = src("../styles/editor.css");
    expect(css).toContain(".preview-head .right-tabs { flex: 1; min-width: max-content; }");
  });

  it("the portfolio preview wrap has a definite height below 1280px (no ResizeObserver runaway)", () => {
    const css = src("../styles/portfolio.css");
    expect(css).toContain(".pf-preview-col .pf-preview-wrap { flex: none; height: 78vh; }");
  });

  it("one switch and one empty-state component, used everywhere", () => {
    const dom = src("./dom.ts");
    expect(dom).toContain("export const switchControl");
    expect(dom).toContain("export const emptyState");
    expect(dom).toContain('role: "switch"');
    expect(src("../styles/components.css")).toContain(".ui-switch");
    expect(src("../styles/components.css")).toContain(".panel-title-sm");
    expect(src("./design-panel.ts")).toContain("switchControl(");
    expect(src("./portfolio.ts")).toContain("switchControl(");
    expect(src("./editor.ts")).toContain('h("h2", { class: "panel-title-sm" }, "Design")');
    expect(src("./portfolio.ts")).toContain('h("h2", { class: "panel-title-sm" }, "Design")');
  });

  it("the portfolio template card shows a real miniature, not a text box", () => {
    const cards = src("./template-cards.ts");
    expect(cards).toContain('class: "pf-template-thumb"');
    expect(cards).toContain('class: "pf-template-frame"');
    expect(cards).toContain("renderPortfolioHtml(");
    expect(cards).toContain("samplePortfolio()");
    const text = src("./landing/landing.ts");
    expect(text).toContain("fitPfThumb");
    expect(text).toContain("ResizeObserver");
    expect(text).toContain("IntersectionObserver");
    expect(text).not.toContain("pf-template-visual");
    const css = src("../styles/landing.css");
    expect(css).toContain(".pf-template-frame { display: block; width: 1200px;");
    expect(css).toContain("transform: scale(var(--pf-scale");
    expect(css).not.toContain(".pf-template-visual");
  });

  it("the portfolio Design drawer never scrolls sideways: its selects take the drawer width", () => {
    const css = src("../styles/portfolio.css");
    expect(css).toContain(".design-drawer .pf-field.pf-inline { flex-direction: column; align-items: stretch; }");
    expect(css).toContain(".design-drawer .pf-field.pf-inline select { width: 100%; min-width: 0; font: 500 var(--fs-14)/1 var(--font-sans); padding: 0 2rem 0 var(--s-3);");
    // Backstop: nothing in the drawer may scroll horizontally.
    expect(src("../styles/components.css")).toContain("overflow-y: auto; overflow-x: hidden; }");
  });

  it("the drawer selects render at .ui-select type, not the inherited 17px: the longest Fonts value fits", () => {
    // Regression: `.pf-field select` (0,1,1) beats `.ui-select` (0,1,0), so the drawer selects rendered
    // at the inherited 17px with 12px right padding. "Coach (Instrument Sans + Fraunces)" measured
    // 294.5px against a 293px text area and the Elias value clipped under the chevron. The drawer rule
    // must re-declare the .ui-select font and its 2rem chevron padding, or the clip comes back.
    const css = src("../styles/portfolio.css");
    const rule = css.slice(css.indexOf(".design-drawer .pf-field.pf-inline select {"));
    expect(rule).toContain("font: 500 var(--fs-14)/1 var(--font-sans)");
    expect(rule).toContain("padding: 0 2rem 0 var(--s-3)");
    // `.pf-field select` also wipes the chevron with its `background` shorthand: re-declare it, or the
    // 2rem gap is empty and the control reads as a text input.
    expect(rule).toContain("background-image: url(\"data:image/svg+xml;utf8,<svg");
    expect(rule).toContain("background-position: right 0.6rem center;");
    // The rule must keep winning over `.pf-field select`: three classes + element beats one class + element.
    expect(rule.slice(0, rule.indexOf("{"))).toContain(".design-drawer .pf-field.pf-inline select");
  });

  it("both template selects are plain native selects with a change handler (an automation click quirk, not a defect)", () => {
    const panel = src("./design-panel.ts");
    expect(panel).toContain('h("select", { class: "ui-select", "aria-label": "Template" })');
    expect(panel).toContain('addEventListener("change"');
    const pf = src("./portfolio.ts");
    expect(pf).toContain('h("select", { class: "ui-select", onchange: (e: Event) => {');
    expect(pf).toContain("d.template = (e.target as HTMLSelectElement).value");
  });
});

describe("Pass 4 Stage 1 (tokens + palette + global scale)", () => {
  it("tokens carry the neutral site palette in both themes", () => {
    const tokens = src("../styles/tokens.css");
    // Dark: black canvas, neutral panels, white ink, emerald + hover +
    // on-emerald, gold.
    for (const hex of ["#000000", "#111111", "#1F1F1F", "#171717", "#FFFFFF", "#2FD08F", "#26B87C", "#062A1C", "#E8C77A"]) {
      expect(tokens, `tokens missing dark ${hex}`).toContain(hex);
    }
    // Light: white, ink, emerald, darkened gold (5.99:1 on white).
    for (const hex of ["#FFFFFF", "#F5F5F5", "#F0F0F0", "#000000", "#157A52", "#7E5E1A"]) {
      expect(tokens, `tokens missing light ${hex}`).toContain(hex);
    }
    // Borders are the white 6% wash in dark, ink 6% in light.
    expect(tokens).toContain("rgb(255 255 255 / 0.06)");
    expect(tokens).toContain("rgb(0 0 0 / 0.06)");
    // Body text is ink at 60% opacity in both themes.
    expect(tokens).toContain("rgb(255 255 255 / 0.6)");
    expect(tokens).toContain("rgb(0 0 0 / 0.6)");
    // The old brand greens are gone from the site tokens.
    expect(tokens).not.toContain("34d399");
    expect(tokens).not.toContain("0f5132");
    // Light gold rule: #7E5E1A must never be used on dark (3.22:1).
    expect(tokens).toContain("Do NOT use #7E5E1A on dark");
  });

  it("hero clamp is 36–56px (54px at 1440px, 36px at 390px) and body is 15px", () => {
    const tokens = src("../styles/tokens.css");
    expect(tokens).toContain("--fs-display: clamp(2.25rem, 3.75vw, 3.5rem);");
    expect(tokens).toContain("--fs-body: 0.9375rem;");
    // Section headlines stay 44px; section spacing stays Framer's 120+120.
    expect(tokens).toContain("--fs-44: 2.75rem;");
    expect(tokens).toContain("--section: 7.5rem;");
    // No type above 64px: the largest token caps at 4rem.
    expect(tokens).toContain("--fs-72: clamp(2.75rem, 6vw, 4rem);");
    const landing = src("../styles/landing.css");
    expect(landing).toContain(".spotlight-title { font-size: var(--fs-44); line-height: 1.1; letter-spacing: -0.04em; max-width: 18ch; }");
    // Mobile H2 is 28px, same tracking. The rule must name .section h2 and
    // .spotlight-title (not a bare h2): the class selectors would beat a
    // bare-h2 media query at any width.
    expect(landing).toContain("@media (max-width: 767px) {\n  .section h2, .spotlight-title { font-size: 1.75rem; }");
  });

  it("adjacent landing sections share one --section gap (no doubled 240px band); hero emphasis has no background slab", () => {
    const tokens = src("../styles/tokens.css");
    // The per-section value stays Framer's 120px.
    expect(tokens).toContain("--section: 7.5rem;");
    const landing = src("../styles/landing.css");
    expect(landing).toContain(".section { padding-block: var(--section); }");
    // A section directly after another section drops its top padding: the
    // previous section's bottom padding already provides the gap, so two
    // stacked 120px paddings no longer leave a 240px band of empty canvas.
    expect(landing).toContain("#landing-main > section + section { padding-top: 0; }");
    // The hero emphasis is typographic only: no background wash behind it.
    expect(landing).toContain(".em { font-style: italic; font-weight: 400; color: var(--ink); background: none; }");
  });

  it("h1/h2 are 500, body copy is 60%, nav links are 14px at 80%", () => {
    const base = src("../styles/base.css");
    expect(base).toContain("h1, h2 { font-family: var(--font-display); font-weight: 500; letter-spacing: -0.04em; }");
    expect(base).toContain("p, li, dd, dt, label, summary, figcaption, th, td, legend { color: var(--muted); }");
    expect(base).toContain("small { font-size: 0.8125rem;");
    const landing = src("../styles/landing.css");
    expect(landing).toContain("font: 400 var(--fs-14)/1 var(--font-sans); color: color-mix(in srgb, var(--ink) 80%, transparent);");
    expect(landing).toContain(".lead { font-size: var(--fs-18);");
  });

  it("buttons are Framer's 8px radius, not pills, with 14px text", () => {
    const base = src("../styles/base.css");
    expect(base).toContain(".btn-pill { border-radius: var(--r-input);");
    expect(base).not.toContain(".btn-pill { border-radius: var(--r-pill);");
    expect(base).toContain(".btn-lg { min-height: 3rem; padding: 0 var(--s-5); font-size: var(--fs-14); }");
    // Primary pill: white + ink on dark, ink + white on light (21:1 dark).
    expect(base).toContain('.btn-primary { background: #ffffff; border-color: #ffffff; color: #0A0F0D;');
    expect(base).toContain(':root[data-theme="light"] .btn-primary { background: #0A0F0D; border-color: #0A0F0D; color: #FFFFFF; }');
    // The emerald hover token is still defined in tokens.css, even though
    // the dead .btn-accent rule (its only user) is gone.
    expect(src("../styles/tokens.css")).toContain("--brand-hover: #26B87C;");
  });

  it("the contrast script enforces both gold pairs at 4.5:1 (no large-text-only rule)", () => {
    const text = src("../../scripts/contrast.mjs");
    expect(text).toContain('["dark gold on black", "#E8C77A", "#000000", 4.5]');
    expect(text).toContain('["light gold on white", "#7E5E1A", "#FFFFFF", 4.5]');
    expect(text).not.toContain("#9A7424");
    expect(text).not.toContain("large-text-only");
    expect(text).toContain("process.exit(failures === 0 ? 0 : 1)");
  });

  it("template palettes are untouched by the site palette change", () => {
    expect(src("../portfolio/render-dark-studio.ts")).toContain("#34d399");
    expect(src("../portfolio/render.ts")).toContain("#5b29fe");
    expect(src("../portfolio/render-elias.ts")).toContain("#ff4829");
  });
});

describe("Pass 3 (Framer-structured rebuild)", () => {
  it("the gallery has All / CV / Portfolio tabs that hide/show card groups and refit the thumbnails", () => {
    const text = src("./landing/landing.ts");
    expect(text).toContain('const setTab = (tab: "all" | "cv" | "portfolio"): void => {');
    expect(text).toContain('class: "gallery-tab"');
    expect(text).toContain('c.hidden = tab === "portfolio"');
    expect(text).toContain('c.hidden = tab === "cv"');
    expect(text).toContain("requestAnimationFrame(() => fitAll())");
    // Stage 4: the nav Templates menu opens the full templates page instead
    // of scrolling to the landing section.
    expect(text).toContain('onClick: () => openTemplates("cv")');
    expect(text).toContain('onClick: () => openTemplates("portfolio")');
    expect(text).toContain('onClick: () => openTemplates("all")');
    expect(text).not.toContain("setGalleryTab");
    // The tabs are buttons, so the site rule is 8px corners, not full pills.
    expect(src("../styles/landing.css")).toContain(".gallery-tab { padding: 0.5rem 1rem; border-radius: var(--r-input);");
  });

  it("the hero demo loops 12s: select → Improve → strike → type → ledger → score ticks up", () => {
    const text = src("./landing/landing.ts");
    expect(text).toContain("const DEMO_LOOP_MS = 12000;");
    expect(text).toContain('const DEMO_OLD = "was responsible for making reports for the sales team every week";');
    expect(text).toContain('const DEMO_NEW = "Produced weekly sales reports for the team, improving results by [metric]";');
    expect(text).toContain("name and email removed");
    expect(text).toContain("countUp(scoreNum, 71)");
    expect(text).toContain('demoFrame.addEventListener("mouseenter"');
    // Static final frame under reduced motion.
    expect(text).toContain("clock = DEMO_LOOP_MS - 1;");
  });

  it("the spotlight cycles real portfolio states and its panel controls visibly change the site", () => {
    const text = src("./landing/landing.ts");
    expect(text).toContain("SPOTLIGHT_STATES");
    expect(text).toContain("const SPOTLIGHT_STEP_MS = 4000;");
    expect(text).toContain("const autoScroll");
    expect(text).toContain("renderState(state)");
    expect(text).toContain('class: "spotlight-chip"');
    expect(text).toContain('class: "spotlight-dot"');
    expect(text).toContain('frameWrap.addEventListener("mouseenter"');
    expect(text).toContain('"Build your portfolio"');
  });

  it("the proof row computes its numbers from code, never invents them", () => {
    const text = src("./landing/landing.ts");
    expect(text).toContain("TEMPLATE_ORDER.length + PORTFOLIO_TEMPLATES.length");
    expect(text).toContain("runSampleAtsCheck");
    expect(text).toContain("ATS checks passed on the sample CV, run in your browser");
  });

  it("no gradient text and no Fraunces in the landing UI or Template 1", () => {
    const text = src("./landing/landing.ts");
    expect(text).not.toContain("linear-gradient");
    expect(text).not.toContain("font-serif");
    const css = src("../styles/landing.css");
    expect(css).not.toContain("linear-gradient");
    expect(css).not.toContain("font-serif");
    const render = src("../portfolio/render.ts");
    expect(render).not.toContain("grad-text");
    expect(render).not.toContain("--grad-text");
  });

  it("the portfolio start page is split screen: options left, live preview + switcher right", () => {
    const text = src("./portfolio.ts");
    expect(text).toContain('class: "pf-start-options"');
    expect(text).toContain('class: "pf-start-preview"');
    expect(text).toContain('class: "pf-start-switcher"');
    expect(text).toContain('classList.add("pf-start-preview-switching")');
    expect(text).toContain("startTemplate");
    expect(text).toContain("fitPfThumb");
    const css = src("../styles/portfolio.css");
    expect(css).toContain(".pf-start { display: grid; grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);");
    expect(css).toContain(".pf-start-preview-switching { opacity: 0; transform: scale(0.98); }");
  });

  it("the fixed-palette templates disable the Design drawer accent/mode/fonts controls", () => {
    const text = src("./portfolio.ts");
    expect(text).toContain("isFixedTemplate");
    expect(text).toContain('"dark-studio"');
    expect(text).toContain('"bento-glass"');
    expect(text).toContain("Dark Studio sets its own colours and fonts.");
    expect(text).toContain("Bento sets its own colours and fonts.");
  });

  it("the cream-panel text is set on the elements (base.css colours p/li directly)", () => {
    const css = src("../styles/landing.css");
    expect(css).toContain(".tailor-cv p, .tailor-cv li { color: #141a16; }");
    expect(css).toContain(".ats-readback p { color: #141a16; }");
  });

  it("the spotlight panel sits beside the frame, not over the site", () => {
    const css = src("../styles/landing.css");
    expect(css).toContain(".spotlight-stage { position: relative; margin-top: var(--s-6); display: grid; grid-template-columns: minmax(0, 1fr) 15rem;");
    expect(css).toContain(".spotlight-panel { position: static;");
    expect(css).not.toContain(".spotlight-panel { position: absolute;");
  });

  it("the portfolio nav wraps at narrow widths (no horizontal overflow at 360px)", () => {
    expect(src("../portfolio/render.ts")).toContain(".site-header nav{flex-wrap:wrap}");
    expect(src("../portfolio/render-bento.ts")).toContain(".bn-header nav{flex-wrap:wrap}");
  });

  it("the mobile menu sheet is mounted at the view root, not inside the blurred nav", () => {
    const text = src("./landing/landing.ts");
    // .nav has backdrop-filter, which makes it the containing block for
    // fixed-position descendants: a sheet inside the header would stretch
    // to the 64px header and its links would be clipped.
    expect(text).toContain("return { el: header, menuEl: menu.el };");
    expect(text).toContain("nav.menuEl,");
    expect(text).toContain("backdrop-filter");
  });
});
