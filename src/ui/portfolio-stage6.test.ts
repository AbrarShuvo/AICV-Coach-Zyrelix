import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { renderPortfolioHtml, portfolioCss } from "../portfolio/render";
import { bentoCss } from "../portfolio/render-bento";
import { darkStudioCss } from "../portfolio/render-dark-studio";
import { minimalPortfolio, samplePortfolio } from "../portfolio/sample";
import type { PortfolioTemplateId } from "../portfolio/types";

const src = (rel: string): string => readFileSync(new URL(rel, import.meta.url), "utf8");

const OPTS = { fontBase: "fonts", assets: {} };

/** Pass 4 Stage 6: start page, project-tile patterns, editor shell. */

describe("start page (Pass 4 §5.1)", () => {
  it("keeps the split layout: options left, live preview + switcher right, cross-fade on switch", () => {
    const text = src("./portfolio.ts");
    expect(text).toContain('class: "pf-start-options"');
    expect(text).toContain('class: "pf-start-preview"');
    expect(text).toContain('class: "pf-start-switcher"');
    expect(text).toContain('classList.add("pf-start-preview-switching")');
    const css = src("../styles/portfolio.css");
    expect(css).toContain(".pf-start { display: grid; grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);");
    expect(css).toContain(".pf-start-preview-switching { opacity: 0; transform: scale(0.98); }");
  });

  it("start-option cards are compact: ~22px headings, 14px body", () => {
    const css = src("../styles/portfolio.css");
    expect(css).toContain(".pf-start-card h2 { margin: 0; font-size: 1.375rem; }");
    expect(css).toContain(".pf-start-card p { margin: 0; font-size: 0.875rem; }");
  });

  it("leaves more space under the page title", () => {
    const css = src("../styles/portfolio.css");
    expect(css).toContain(".pf-start-head { grid-column: 1 / -1; margin-bottom: var(--s-5); }");
  });

  it("empty CV: the From-my-CV option is disabled and links to the CV editor with the exact text", () => {
    const text = src("./portfolio.ts");
    expect(text).toContain('"Your CV is empty. Add one in the CV editor first"');
    expect(text).toContain('class: "pf-empty-cv-link"');
    expect(text).toContain("deps.goEditor()");
    expect(text).toContain("fromCvBtn.disabled = true");
    expect(text).toContain('class: `card pf-start-card${cvEmpty ? " is-disabled" : ""}`');
    const css = src("../styles/portfolio.css");
    expect(css).toContain(".pf-empty-cv-link { font-size: 0.875rem; font-weight: 600; color: var(--ink);");
  });
});

describe("project tiles: cover or pattern, no big numbers (Pass 4 §5.2)", () => {
  it("no template renders a big-number project tile", () => {
    for (const render of [src("../portfolio/render.ts"), src("../portfolio/render-bento.ts"), src("../portfolio/render-dark-studio.ts")]) {
      expect(render).not.toContain("bn-big-no");
      expect(render).not.toContain("ds-tile-no");
      expect(render).not.toContain("card-no");
    }
    expect(src("../portfolio/render-elias.ts")).not.toContain("big-no");
  });

  it("every template's cover-less tile is a CSS-only dotted pattern in its own tint, no images, no gradients", () => {
    // Blog Light: accent dots on the card, same 16/9 slot as a cover image.
    expect(portfolioCss(samplePortfolio().theme, "fonts")).toContain("radial-gradient(");
    expect(portfolioCss(samplePortfolio().theme, "fonts")).toContain("#a78bff");
    // Bento: accent dots on the lavender/lemon/lilac tint.
    expect(bentoCss(samplePortfolio().theme, "fonts")).toContain("radial-gradient(rgb(91 41 254 / .14)");
    // Dark Studio: green dots on the dark tile.
    expect(darkStudioCss(samplePortfolio().theme, "fonts")).toContain("radial-gradient(rgb(52 211 153 / .16)");
    for (const css of [portfolioCss(samplePortfolio().theme, "fonts"), bentoCss(samplePortfolio().theme, "fonts"), darkStudioCss(samplePortfolio().theme, "fonts")]) {
      expect(css).not.toContain("linear-gradient");
    }
  });

  it("all four templates render sample AND minimal data with a pattern tile and no big number", () => {
    const ids: PortfolioTemplateId[] = ["abrar-blog-light", "elias-editorial", "dark-studio", "bento-glass"];
    for (const id of ids) {
      for (const make of [samplePortfolio, minimalPortfolio]) {
        const p = make();
        p.template = id;
        const html = renderPortfolioHtml(p, OPTS);
        expect(html).not.toContain("bn-big-no");
        expect(html).not.toContain("ds-tile-no");
        expect(html).not.toContain("card-no");
        expect(html).not.toContain("undefined");
      }
    }
    // The three pattern templates show a pattern slot on both data sets.
    for (const id of ["abrar-blog-light", "dark-studio", "bento-glass"] as const) {
      expect(renderPortfolioHtml({ ...samplePortfolio(), template: id }, OPTS)).toMatch(/card-pattern|ds-tile-blank|bn-no-cover/);
      expect(renderPortfolioHtml({ ...minimalPortfolio(), template: id }, OPTS)).toMatch(/card-pattern|ds-tile-blank|bn-no-cover/);
    }
  });
});

describe("portfolio editor shell (Pass 4 §5.4)", () => {
  it("is a three-column shell: left sections rail, centre preview canvas, right properties panel", () => {
    const text = src("./portfolio.ts");
    expect(text).toContain('class: "app-rail pf-rail"');
    expect(text).toContain('class: "pf-preview-col"');
    expect(text).toContain('class: "pf-props"');
    expect(text).toContain('class: "design-drawer pf-theme-drawer"');
    // The properties panel holds the Design section AND the section form.
    const shell = text.slice(text.indexOf("shellEl.append("));
    expect(shell).toContain("themeDrawer");
    expect(shell).toContain("formHost");
    expect(shell).toContain("aiHost");
    expect(shell).toContain("pfSectionSelect");
    // Rail first, canvas second, properties third.
    expect(shell.indexOf("pf-rail")).toBeLessThan(shell.indexOf("pf-preview-col"));
    expect(shell.indexOf("pf-preview-col")).toBeLessThan(shell.indexOf("pf-props"));
    const css = src("../styles/portfolio.css");
    expect(css).toContain(".pf-shell { display: grid; grid-template-columns: 15rem minmax(0, 1fr) 21rem;");
  });

  it("the centre column is a dark canvas in both themes, with a dark preview bar", () => {
    const css = src("../styles/portfolio.css");
    expect(css).toContain(".pf-preview-col { position: sticky; top: 4.25rem; max-height: calc(100vh - 5rem); min-width: 0; display: flex; flex-direction: column; background: #0A0F0D;");
    expect(css).toContain(".pf-preview-col .pf-preview-bar { background: #111816;");
    expect(css).toContain(".pf-preview-col .pf-preview-bar .btn { color: #F4F1EA; }");
  });

  it("the preview still renders through a srcdoc iframe (no X-Frame-Options block)", () => {
    const text = src("./portfolio.ts");
    expect(text).toContain("previewFrame.srcdoc = html");
    expect(text).toContain('sandbox: "allow-same-origin"');
    expect(text).toContain('class: "pf-preview-frame"');
  });

  it("mobile tabs still switch Edit / Preview / Design, with Design opening the properties panel", () => {
    const text = src("./portfolio.ts");
    expect(text).toContain('pfMobilePanel = "edit"');
    expect(text).toContain('pfMobilePanel = "preview"');
    expect(text).toContain("setThemeOpen(true)");
    const css = src("../styles/portfolio.css");
    expect(css).toContain(".pf-shell.mobile-show-edit .pf-preview-col { display: none; }");
    expect(css).toContain(".pf-shell.mobile-show-preview .pf-props { display: none; }");
    expect(css).toContain(".pf-preview-col .pf-preview-wrap { flex: none; height: 78vh; }");
  });

  it("keeps every editor feature: Design drawer, section rail, undo/redo, ZIP, theme toggle, ledger", () => {
    const text = src("./portfolio.ts");
    expect(text).toContain('h("h2", { class: "panel-title-sm" }, "Design")');
    expect(text).toContain("isFixedTemplate");
    expect(text).toContain("downloadZip");
    expect(text).toContain('item("Undo", "undo-2", undo');
    expect(text).toContain('item("Privacy ledger", "list", () => deps.openLedger())');
    expect(text).toContain("renderRail()");
    expect(text).toContain("renderEditorForms()");
  });
});
