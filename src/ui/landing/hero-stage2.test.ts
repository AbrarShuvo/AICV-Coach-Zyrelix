import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

const src = (rel: string): string => readFileSync(new URL(rel, import.meta.url), "utf8");

/** The <640px hero rules live in the last `@media (max-width: 639px)` block. */
const mobileHeroCss = (): string => {
  const css = src("../../styles/landing.css");
  return css.slice(css.lastIndexOf("@media (max-width: 639px)"));
};

describe("Pass 4 Stage 2: hero frame + loop", () => {
  it("theme-color is black #000000", () => {
    const html = src("../../../index.html");
    expect(html).toContain('<meta name="theme-color" content="#000000" />');
    expect(html).not.toContain('content="#0A0F0D"');
  });

  it("the CV page is smaller and centred on a dark canvas, flanked by the rail and AI panel", () => {
    const text = src("./landing.ts");
    expect(text).toContain("const DEMO_PAGE_FRACTION = 0.66;");
    expect(text).toContain("const scale = (w * (mobile ? 1 : DEMO_PAGE_FRACTION)) / 595;");
    expect(text).toContain('class: "demo-rail"');
    expect(text).toContain('class: "demo-ai"');
    const css = src("../../styles/landing.css");
    expect(css).toContain(".demo-body { position: relative; display: grid; grid-template-columns: 10rem minmax(0, 1fr) 14rem;");
    expect(css).toContain(".demo-paper-wrap { overflow: hidden; position: relative; display: flex; justify-content: center; padding: var(--s-6) var(--s-5);");
    // Near-black canvas in dark theme, darker than the panels around it.
    expect(css).toContain(':root[data-theme="dark"] .demo-paper-wrap { background: #050505; }');
    // Centred by flex + top-center origin (top-left would leave the shrunken
    // page hugging the left edge of its layout box).
    expect(css).toContain("transform-origin: top center;");
    expect(css).toContain(".demo-paper { width: 595px; flex: none;");
    // The page reads as a sheet on the canvas, not a flat white slab.
    expect(css).toContain("box-shadow: 0 24px 48px rgb(0 0 0 / 0.45);");
  });

  it("the crop height is a visual distance, not double-scaled (or the smaller page clips the rewritten line)", () => {
    const text = src("./landing.ts");
    expect(text).toContain("Math.min(paper.scrollHeight * scale, bottom) + padY");
    expect(text).not.toContain("Math.min(paper.scrollHeight, bottom) * scale");
    // The wrap's border-box padding is added back to the crop height.
    expect(text).toContain("const padY = parseFloat(wrapStyle.paddingTop) + parseFloat(wrapStyle.paddingBottom);");
  });

  it("the 12s loop is intact and a visible cursor glides through its steps", () => {
    const text = src("./landing.ts");
    expect(text).toContain("const DEMO_LOOP_MS = 12000;");
    expect(text).toContain('const DEMO_OLD = "was responsible for making reports for the sales team every week";');
    expect(text).toContain('const DEMO_NEW = "Produced weekly sales reports for the team, improving results by [metric]";');
    expect(text).toContain("name and email removed");
    expect(text).toContain("countUp(scoreNum, 71)");
    // Cursor: one element, one stop per loop step, moved by transform only.
    expect(text).toContain('h("span", { class: "demo-cursor", "aria-hidden": "true" }, icon("mouse-pointer-2"))');
    expect(text).toContain("const CURSOR_STOPS: Array<[number, number, number]> = [");
    for (const at of ["[0, 0.38, 0.72]", "[1500, 0.9, 0.14]", "[3000, 0.38, 0.8]", "[6000, 0.9, 0.48]", "[9500, 0.9, 0.74]"]) {
      expect(text, `missing cursor stop ${at}`).toContain(at);
    }
    expect(text).toContain("cursor.style.transform = `translate(${Math.round(stop[1] * bw)}px, ${Math.round(stop[2] * bh)}px)`;");
    expect(text).toContain('demoFrame.addEventListener("mouseenter"');
    // Static final frame under reduced motion.
    expect(text).toContain("clock = DEMO_LOOP_MS - 1;");
    const css = src("../../styles/landing.css");
    expect(css).toContain(".demo-cursor { position: absolute; top: 0; left: 0; z-index: 3;");
    expect(css).toContain("transition: transform 600ms var(--ease);");
    expect(css).toContain(".demo-cursor .icon { width: 100%; height: 100%; fill: var(--ink); stroke: var(--bg); }");
    expect(src("../icons.ts")).toContain('"mouse-pointer-2"');
  });

  it("under 640px the page is full width with one floating AI rewrite card and no side panels", () => {
    const text = src("./landing.ts");
    // Mobile fit: full-width page (fraction 1), decided by the same 639px
    // breakpoint the CSS uses.
    expect(text).toContain('window.matchMedia("(max-width: 639px)").matches');
    const css = mobileHeroCss();
    expect(css).toContain(".demo-body { display: block; }");
    expect(css).toContain(".demo-paper-wrap { padding: 0; }");
    expect(css).toContain(".demo-ai { position: absolute; left: var(--s-3); right: var(--s-3); bottom: var(--s-3);");
    expect(css).toContain(".demo-ai .demo-match, .demo-ai .demo-ledger { display: none; }");
    // The rail is already hidden at ≤1100px; the cursor hides here too.
    expect(css).toContain(".demo-cursor { display: none; }");
    expect(src("../../styles/landing.css")).toContain("@media (max-width: 1100px) {\n  .demo-body { grid-template-columns: minmax(0, 1fr) 14rem; }\n  .demo-rail { display: none; }");
  });

  it("the hero uses site emerald only, no template palette leaks into it", () => {
    const css = src("../../styles/landing.css");
    for (const hex of ["#5b29fe", "#ff4829", "#34d399"]) {
      expect(css, `landing.css leaks template accent ${hex}`).not.toContain(hex);
    }
    // Emerald stays the accent; gold stays out of the demo panels. It is
    // allowed only on the redaction placeholder marks (mark.ph).
    expect(css).toContain("border-left: 2px solid var(--ink);");
    const goldLines = css.split("\n").filter((l) => l.includes("var(--gold)"));
    expect(goldLines.length).toBeGreaterThan(0);
    for (const line of goldLines) expect(line).toMatch(/mark\.ph/);
  });
});
