import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { ALL_TEMPLATE_ITEMS, LANDING_CV_IDS, LANDING_PF_IDS, filterTemplateItems, gridRowsComplete } from "./template-cards";
import { chooseInitialView, hashFor } from "./route-state";

const src = (rel: string): string => readFileSync(new URL(rel, import.meta.url), "utf8");

describe("Pass 4 Stage 4: route", () => {
  it("/#/templates is a view; the hash always wins over a saved CV", () => {
    expect(chooseInitialView("#/templates", false)).toBe("templates");
    expect(chooseInitialView("#/templates", true)).toBe("templates");
    expect(hashFor("templates")).toBe("#/templates");
    // The old routes are unchanged.
    expect(chooseInitialView("#/editor", false)).toBe("editor");
    expect(chooseInitialView("#/portfolio", false)).toBe("portfolio");
    expect(chooseInitialView("#/", false)).toBe("landing");
    expect(hashFor("editor")).toBe("#/editor");
    expect(hashFor("portfolio")).toBe("#/portfolio");
    expect(hashFor("landing")).toBe("#/");
  });

  it("app.ts mounts the templates page and shows it on the templates view", () => {
    const text = src("./app.ts");
    expect(text).toContain("createTemplatesPage");
    expect(text).toContain('next === "templates"');
    expect(text).toContain('"Templates · AI CV Coach"');
    expect(text).toContain("templatesPage.open()");
    expect(text).toContain("templatesPage.el.hidden");
    expect(text).toContain("portfolio.open(pfTemplate)");
  });
});

describe("Pass 4 Stage 4: landing gallery cap (8 cards)", () => {
  it("the mix is 4 CV + 4 portfolio: 3 ATS-safe + 1 creative, all 4 portfolio templates", () => {
    expect(LANDING_CV_IDS).toEqual(["classic", "modern", "compact", "warm-editorial"]);
    expect(LANDING_PF_IDS).toHaveLength(4);
    expect(LANDING_CV_IDS.length + LANDING_PF_IDS.length).toBe(8);
  });

  it("the landing builds only those 8 cards, with no descriptions and no orange notes", () => {
    const text = src("./landing/landing.ts");
    expect(text).toContain("LANDING_CV_IDS");
    expect(text).toContain("LANDING_PF_IDS");
    expect(text).toContain("buildCvCard");
    expect(text).toContain("buildPfCard");
    expect(text).not.toContain("meta.blurb");
    expect(text).not.toContain("creative-note");
    expect(text).not.toContain("for (const id of TEMPLATE_ORDER)");
    expect(text).toContain('"View all templates"');
    expect(text).toContain('href: "#/templates"');
  });

  it("the creative warning lives only in a tooltip on the card (shared builder)", () => {
    const cards = src("./template-cards.ts");
    expect(cards).toContain("CREATIVE_WARNING");
    expect(cards).toContain('class: "template-card-warn"');
    expect(cards).toContain("title: CREATIVE_WARNING");
    expect(cards).not.toContain("creative-note");
    const css = src("../styles/landing.css");
    expect(css).not.toContain(".creative-note");
    expect(css).toContain(".template-card-warn");
  });

  it("the grid is 4 columns with fixed 4:3 thumbnails and equal-height cards", () => {
    const css = src("../styles/landing.css");
    expect(css).toContain(".templates-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr));");
    expect(css).toContain(".templates-grid .template-thumb, .templates-grid .pf-template-thumb { aspect-ratio: 4 / 3; height: auto; }");
    expect(css).toContain(".template-card-actions { display: flex; gap: var(--s-2); padding: 0 var(--s-4) var(--s-4); margin-top: auto;");
    expect(css).toContain(".templates-view-all");
  });

  it("the gallery marks the persisted template as in use, never the default", () => {
    const landing = src("./landing/landing.ts");
    expect(landing).toContain("const persistedCv = loadDesign().template;");
    expect(landing).toContain("persistedCv === id");
    expect(landing).toContain("loadPortfolio()?.template === t.id");
    const cards = src("./template-cards.ts");
    expect(cards).toContain("selected ? `Using ${meta.name}` : \"Use template\"");
    expect(cards).toContain("selected ? `Using ${t.name}` : \"Use template\"");
    const page = src("./templates-page.ts");
    expect(page).toContain("loadDesign().template === id");
    expect(page).toContain("loadPortfolio()?.template === t.id");
  });
});

describe("Pass 4 Stage 4: grid completeness (no orphan card)", () => {
  it("8 / 4 / 4 cards divide evenly by the 4 / 2 / 1 column counts", () => {
    for (const count of [8, 4, 4]) {
      for (const cols of [4, 2, 1]) expect(gridRowsComplete(count, cols), `${count} cards at ${cols} cols`).toBe(true);
    }
  });

  it("a non-featured persisted CV template takes the fourth CV slot, keeping the gallery at 8", () => {
    const landing = src("./landing/landing.ts");
    expect(landing).toContain("LANDING_CV_IDS.slice(0, 3)");
    expect(landing).toContain("for (const id of cvIds)");
    // The grid must stay at 8: a 9th card orphans at 4 columns (see below).
    expect(landing).not.toContain("...LANDING_CV_IDS, persistedCv");
    expect(landing).not.toContain("cvIds.push(persistedCv)");
  });

  it("the old 9-card All tab would orphan at 4 columns, that is why the landing caps at 8", () => {
    expect(gridRowsComplete(9, 4)).toBe(false);
    expect(gridRowsComplete(5, 4)).toBe(false);
    expect(gridRowsComplete(5, 2)).toBe(false);
  });
});

describe("Pass 4 Stage 4: full templates page", () => {
  it("the list has all 13 templates: 9 CV + 4 portfolio", () => {
    expect(ALL_TEMPLATE_ITEMS).toHaveLength(13);
    expect(ALL_TEMPLATE_ITEMS.filter((it) => it.kind === "cv")).toHaveLength(9);
    expect(ALL_TEMPLATE_ITEMS.filter((it) => it.kind === "portfolio")).toHaveLength(4);
  });

  it("tabs + search filter by kind and by name/tag, case-insensitive", () => {
    expect(filterTemplateItems(ALL_TEMPLATE_ITEMS, "all", "")).toHaveLength(13);
    expect(filterTemplateItems(ALL_TEMPLATE_ITEMS, "cv", "")).toHaveLength(9);
    expect(filterTemplateItems(ALL_TEMPLATE_ITEMS, "portfolio", "")).toHaveLength(4);
    expect(filterTemplateItems(ALL_TEMPLATE_ITEMS, "all", "bento").map((it) => it.name)).toEqual(["Bento"]);
    expect(filterTemplateItems(ALL_TEMPLATE_ITEMS, "all", "ATS-SAFE")).toHaveLength(4);
    expect(filterTemplateItems(ALL_TEMPLATE_ITEMS, "all", "creative")).toHaveLength(5);
    expect(filterTemplateItems(ALL_TEMPLATE_ITEMS, "cv", "creative")).toHaveLength(5);
    expect(filterTemplateItems(ALL_TEMPLATE_ITEMS, "portfolio", "creative")).toHaveLength(0);
    expect(filterTemplateItems(ALL_TEMPLATE_ITEMS, "all", "zzz")).toHaveLength(0);
    expect(filterTemplateItems(ALL_TEMPLATE_ITEMS, "all", "  modern  ").map((it) => it.name)).toEqual(["Modern"]);
  });

  it("the page has a search field, tabs, the full grid and an empty state", () => {
    const text = src("./templates-page.ts");
    expect(text).toContain('class: "templates-search"');
    expect(text).toContain('aria-label": "Search templates by name or tag"');
    expect(text).toContain("filterTemplateItems");
    expect(text).toContain('class: "gallery-grid templates-grid templates-page-grid"');
    expect(text).toContain("No templates match that search.");
    expect(text).toContain("TEMPLATE_ORDER");
    expect(text).toContain("PORTFOLIO_TEMPLATES");
  });

  it("the nav Templates menu and the footer point at the full page, not the landing section", () => {
    const text = src("./landing/landing.ts");
    expect(text).toContain('onClick: () => openTemplates("cv")');
    expect(text).toContain('onClick: () => openTemplates("portfolio")');
    expect(text).toContain('onClick: () => openTemplates("all")');
    expect(text).not.toContain("setGalleryTab");
    expect(text).not.toContain('scrollToId("templates")');
  });
});

describe("Pass 4 Stage 4: preview modal + Use template", () => {
  it("the modal is a dialog with a large preview, info, the warning and Use template", () => {
    const text = src("./templates-page.ts");
    expect(text).toContain('role: "dialog", "aria-modal": "true"');
    expect(text).toContain("tpl-modal-preview");
    expect(text).toContain("tpl-modal-desc");
    expect(text).toContain("CREATIVE_WARNING");
    expect(text).toContain('class: "tpl-modal-warning"');
    expect(text).toContain("Make an ATS-safe copy");
    expect(text).toContain('"Use template"');
    expect(text).toContain("Escape");
    expect(text).toContain("tpl-modal-scrim");
  });

  it("Use template enters the right editor with that template selected", () => {
    const text = src("./templates-page.ts");
    expect(text).toContain("deps.openEditor({ template: id })");
    expect(text).toContain("deps.openPortfolio(id)");
    const app = src("./app.ts");
    expect(app).toContain("openPortfolio: (template) => showView(\"portfolio\", true, template)");
    const pf = src("./portfolio.ts");
    expect(pf).toContain("pendingTemplate");
    expect(pf).toContain("open: (template?: PortfolioTemplateId) => void");
    expect(pf).toContain("open = (template?: PortfolioTemplateId): void => {");
    // A requested template never rewrites a saved portfolio.
    expect(pf).toContain("pendingTemplate = stored ? null : (template ?? null);");
  });

  it("the modal warning is muted text, never orange", () => {
    const css = src("../styles/templates-page.css");
    expect(css).toContain(".tpl-modal-warning");
    expect(css).not.toContain("var(--warn");
    expect(css).not.toContain("orange");
    expect(css).not.toContain("#c2410c");
  });

  it("the page CSS uses site tokens only (dark ink, hairlines, ink accents)", () => {
    const css = src("../styles/templates-page.css");
    expect(css).toContain("var(--surface)");
    expect(css).toContain("var(--line)");
    expect(css).toContain("var(--ink)");
    expect(css).not.toContain("#5b29fe");
    expect(css).not.toContain("#ff4829");
    expect(css).not.toContain("#34d399");
  });
});
