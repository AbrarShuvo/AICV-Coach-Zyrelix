import { describe, expect, it } from "vitest";
import { renderPortfolioHtml } from "./render";
import { breakCoverLines, breakHeadlineLines, coverFit, eliasCss, estimateNameFit, renderEliasCaseStudyHtml, renderEliasHtml, rolesOf, splitName } from "./render-elias";
import { fontFilesFor } from "./render";
import { minimalPortfolio, samplePortfolio } from "./sample";
import { sanitizePortfolio } from "./storage";
import { emptyPortfolio, PORTFOLIO_TEMPLATES } from "./types";
import { expectedZipFiles } from "./zip";

const OPTS = { fontBase: "fonts", assets: {} };

const eliasSample = () => {
  const p = samplePortfolio();
  p.template = "elias-editorial";
  p.theme.fonts = "elias";
  return p;
};

describe("template registry", () => {
  it("lists all four templates", () => {
    expect(PORTFOLIO_TEMPLATES.map((t) => t.id)).toEqual(["abrar-blog-light", "elias-editorial", "dark-studio", "bento-glass"]);
    expect(PORTFOLIO_TEMPLATES[1]?.name).toBe("Editorial");
  });
});

describe("template switch", () => {
  it("renders Elias when the template is elias-editorial, blog otherwise", () => {
    const elias = renderPortfolioHtml(eliasSample(), OPTS);
    expect(elias).toContain("ea-hero");
    expect(elias).toContain("#ff4829");
    const blog = renderPortfolioHtml(samplePortfolio(), OPTS);
    expect(blog).toContain("post-card");
    expect(blog).not.toContain("ea-hero");
    expect(blog).not.toContain("ff4829");
  });

  it("forces the elias fonts whatever theme.fonts the save carries", () => {
    const p = eliasSample();
    p.theme.fonts = "blog";
    const html = renderPortfolioHtml(p, OPTS);
    expect(html).toContain("inter-latin-900-normal.woff2");
    expect(html).not.toContain("plus-jakarta-sans-var.woff2");
  });
});

describe("Elias hero", () => {
  it("shows the two-line name, first line accent, with roles from the user's own data", () => {
    const html = renderEliasHtml(eliasSample(), OPTS);
    expect(html).toContain("Jordan");
    expect(html).toContain("Rivera");
    expect(html).toContain("ea-name-first");
    expect(html).toContain("ea-name-last");
    expect(rolesOf(eliasSample())).toEqual(["Sales Support Assistant"]);
  });

  it("renders cleanly with no photo", () => {
    const p = eliasSample();
    p.photoKey = "";
    const html = renderEliasHtml(p, OPTS);
    expect(html).toContain("Jordan Rivera");
    expect(html).not.toContain('<img class="ea-portrait"');
    expect(html).not.toContain("undefined");
    // No photo, no portrait slot at all: the hero section carries no photo class, and the paper slab rule is scoped to it.
    expect(html).toContain('<section class="ea-hero"');
    expect(html).not.toContain('<section class="ea-hero ea-has-photo"');
    const css = eliasCss(p.theme, "fonts");
    expect(css).not.toMatch(/(^|\n)\.ea-figure::after\s*\{/);
  });

  it("puts both name lines in front of the portrait when a photo exists", () => {
    const p = eliasSample();
    p.photoKey = "photo:profile:x";
    const html = renderEliasHtml(p, { fontBase: "fonts", assets: { "photo:profile:x": "test-photo.png" } });
    expect(html).toContain('class="ea-hero ea-has-photo"');
    expect(html).toContain('<img class="ea-portrait"');
    // A rectangular photo is opaque, so the name layers must stack above the portrait layer at every viewport.
    const css = eliasCss(p.theme, "fonts");
    expect(css).toContain(".ea-has-photo .ea-name");
    const nameZ = Number(css.match(/\.ea-has-photo \.ea-layer-name \{\s*z-index: (\d+)/)?.[1]);
    const portraitZ = Number(css.match(/\.ea-has-photo \.ea-layer-portrait \{\s*z-index: (\d+)/)?.[1]);
    expect(nameZ).toBeGreaterThan(portraitZ);
    // The book overlaps the name by design; its caption chip must stay readable, so the book keeps its place above the name layers.
    const bookZ = Number(css.match(/\.ea-has-photo \.ea-book \{\s*z-index: (\d+)/)?.[1]);
    expect(bookZ).toBeGreaterThan(nameZ);
    // The portrait paper exists to ground the photo.
    expect(css).toContain(".ea-has-photo .ea-figure::after");
  });

  it("frames a tall cut-out on small screens without an empty slab", () => {
    const p = eliasSample();
    p.photoKey = "photo:profile:x";
    const css = eliasCss(p.theme, "fonts");
    // The paper slab is the portrait's card on small screens: it must be as
    // narrow as the portrait box (46cqw) and left-aligned under it, not a
    // 64cqw slab that leaves a big empty field beside a tall cut-out.
    const slab = css.match(/\.ea-has-photo \.ea-figure::after \{([^}]*)\}/)?.[1] ?? "";
    expect(slab).toContain("width: 46cqw");
    expect(slab).toContain("margin: 3cqw 0 0 -3cqw");
    // Small screens show the whole cut-out (head + hanging hand); wide screens keep the cover crop.
    const wideAt = css.indexOf("@media (min-width: 1024px) and (min-aspect-ratio: 5/4)");
    expect(wideAt).toBeGreaterThan(0);
    expect(css.indexOf("object-fit: contain")).toBeGreaterThan(-1);
    expect(css.indexOf("object-fit: contain")).toBeLessThan(wideAt);
    expect(css.indexOf("object-fit: cover", wideAt)).toBeGreaterThan(wideAt);
  });

  it("renders a minimal profile (no photo, one project)", () => {
    const p = minimalPortfolio();
    p.template = "elias-editorial";
    p.theme.fonts = "elias";
    const html = renderEliasHtml(p, OPTS);
    expect(html).toContain("Alex Doe");
    expect(html).toContain("Campus Bike Share Dashboard");
    expect(html).not.toContain("undefined");
    expect(html).not.toContain("[object");
  });

  it("splits names into first word + rest", () => {
    expect(splitName("Jordan Rivera")).toEqual({ first: "Jordan", last: "Rivera" });
    expect(splitName("Mary Jane Watson")).toEqual({ first: "Mary", last: "Jane Watson" });
    expect(splitName("Madonna")).toEqual({ first: "Madonna", last: "" });
    expect(splitName("")).toEqual({ first: "Portfolio", last: "" });
  });

  it("fits short names at (near) full size and shrinks long ones", () => {
    expect(estimateNameFit("Elias", "Monroe")).toBeGreaterThan(0.9);
    expect(estimateNameFit("Alexander", "Christopher")).toBeLessThan(1);
    expect(estimateNameFit("Alexander", "Christopher")).toBeGreaterThan(0.3);
  });

  it("breaks headlines into balanced lines", () => {
    const lines = breakHeadlineLines("Data analyst who turns messy data into clear decisions.");
    expect(lines.length).toBeLessThanOrEqual(3);
    expect(lines.join(" ")).toBe("Data analyst who turns messy data into clear decisions.");
    expect(breakHeadlineLines("Junior web developer.")).toEqual(["Junior web developer."]);
  });

  it("breaks cover titles into short lines", () => {
    expect(breakCoverLines("Campus Bike Share Dashboard")).toEqual(["Campus", "Bike Share", "Dashboard"]);
    expect(breakCoverLines("A")).toEqual(["A"]);
  });
});

describe("Elias letter pad", () => {
  it("types the availability text, falls back to the CTA text", () => {
    const html = renderEliasHtml(eliasSample(), OPTS);
    expect(html).toContain("Dear tomorrow,");
    expect(html).toContain("Available for freelance data work from January 2027.");
    expect(html).toContain("For tomorrow");
    expect(html).toContain("ea-wax-seal");
    const p = eliasSample();
    p.availability = "";
    const fallback = renderEliasHtml(p, OPTS);
    expect(fallback).toContain("Let&#39;s build something useful");
  });

  it("hides the pad when availability and CTA text are both empty", () => {
    const p = eliasSample();
    p.availability = "";
    p.ctaText = "";
    const html = renderEliasHtml(p, OPTS);
    expect(html).not.toContain('<section class="ea-pad"');
    expect(html).not.toContain("Dear tomorrow,");
  });
});

describe("Elias books", () => {
  it("shows one hardcover per project, first active, with a case-study link", () => {
    const html = renderEliasHtml(eliasSample(), OPTS);
    expect(html).toContain("ea-book-slot is-active");
    expect(html).toContain("ea-book-3d");
    expect(html).toContain("Read the case study");
    expect(html).toContain("projects/campus-bike-share-dashboard.html");
    expect(html).toContain("Chapter one");
  });

  it("hides the book card when there are no projects", () => {
    const p = eliasSample();
    p.projects = [];
    const html = renderEliasHtml(p, OPTS);
    expect(html).not.toContain('<figure class="ea-book"');
  });
});

describe("Elias splash", () => {
  it("is in the exported site and out of the editor preview", () => {
    expect(renderEliasHtml(eliasSample(), OPTS)).toContain('id="ea-splash"');
    expect(renderEliasHtml(eliasSample(), { ...OPTS, splash: false })).not.toContain('id="ea-splash"');
  });
});

describe("Elias safety", () => {
  it("cover titles scale down when the longest line would clip", () => {
    expect(coverFit(["DASHBOARD"])).toBeLessThan(1);
    expect(coverFit(["DASHBOARD"])).toBeGreaterThan(0.6);
    expect(coverFit(["AI"])).toBe(1);
    expect(coverFit(["CAMPUS"])).toBeGreaterThanOrEqual(0.98);
    expect(coverFit(breakCoverLines("Campus Bike Share Dashboard"))).toBeLessThan(1);
    expect(renderEliasHtml(eliasSample(), OPTS)).toContain("--ea-cover-fit:0.");
  });

  it("escapes user text so no markup can leak into the page", () => {
    const p = eliasSample();
    p.name = "<script>alert(1)</script>";
    const html = renderEliasHtml(p, OPTS);
    expect(html).not.toContain("<script>alert(1)");
    expect(html).toContain("&lt;script&gt;");
  });

  it("loads no external assets: fonts and images are relative", () => {
    const html = renderEliasHtml(eliasSample(), OPTS);
    expect(html).not.toMatch(/src="https?:\/\//);
    expect(html).not.toMatch(/href="https?:\/\/fonts\./);
    expect(html).not.toMatch(/url\("https?:\/\//);
    expect(html).not.toMatch(/fonts\.googleapis\.com/);
    expect(html).toContain("fonts/inter-latin-900-normal.woff2");
    expect(html).toContain("fonts/figtree-latin-wght-normal.woff2");
    expect(html).toContain("fonts/ibm-plex-mono-latin-400-normal.woff2");
  });

  it("hides email and phone by default, shows them when toggled on", () => {
    const p = eliasSample();
    const hidden = renderEliasHtml(p, OPTS);
    expect(hidden).not.toContain("mailto:");
    expect(hidden).not.toContain("jordan.rivera@example.com");
    p.contact.showEmail = true;
    const shown = renderEliasHtml(p, OPTS);
    expect(shown).toContain("mailto:jordan.rivera@example.com");
  });

  it("gives every image an alt attribute", () => {
    const p = eliasSample();
    p.photoKey = "photo:profile:x";
    const html = renderEliasHtml(p, { fontBase: "fonts", assets: { "photo:profile:x": "assets/photo.webp" } });
    // Real <img> tags only (a bare "<img>" in a CSS comment must not match).
    const imgs = html.match(/<img\s[^>]*>/g) ?? [];
    expect(imgs.length).toBeGreaterThan(0);
    for (const img of imgs) expect(img).toContain("alt=");
  });
});

describe("Elias case study", () => {
  it("renders Problem / What I built / Result and more projects in the same style", () => {
    const p = eliasSample();
    const pr = p.projects[0]!;
    const html = renderEliasCaseStudyHtml(p, pr, OPTS);
    expect(html).toContain("<h2>Problem</h2>");
    expect(html).toContain("<h2>What I built</h2>");
    expect(html).toContain("<h2>Result</h2>");
    expect(html).toContain("Campus Bike Share Dashboard");
    expect(html).toContain("el-foot-word");
    expect(html).toContain("#ff4829");
  });

  it("has no entrance gating (no JS on this page, so the nav must be visible as-is)", () => {
    const html = renderEliasCaseStudyHtml(eliasSample(), eliasSample().projects[0]!, OPTS);
    // Markup markers only: the stylesheet itself mentions ea-rise/ea-started.
    expect(html).not.toContain('ea-rise"');
    expect(html).not.toContain('class="ea-started"');
  });
});

describe("Elias CSS bases", () => {
  it("defines tokens on :root and the preflight bases (font, links, buttons, book frame)", () => {
    const css = eliasCss(eliasSample().theme, "fonts");
    expect(css).toContain(":root,");
    expect(css).toContain("body{font-family:var(--font-ea-sans)");
    expect(css).toContain("a{color:inherit;text-decoration:none}");
    expect(css).toContain(".ea-book-frame{display:block;width:100%");
    // Caption chip: the caption crosses the giant second name line, so it
    // needs a paper background to stay readable over a solid letterform; the
    // read link is a second row inside the same chip.
    expect(css).toContain(".ea-book-caption{display:flex;flex-wrap:wrap;align-items:center;gap:12px;background:var(--color-ea-paper)");
    expect(css).toContain(".ea-book-read{flex-basis:100%;margin-top:0}");
    // The pad's display:flex would otherwise beat the UA [hidden] rule and
    // the sealed envelope would show stacked under the letter from first paint.
    expect(css).toContain("[hidden]{display:none!important}");
  });

  it("ink-filter SVG sits outside the hero section (inside a container-type element its url() filters render blank in Chrome)", () => {
    const html = renderEliasHtml(eliasSample(), OPTS);
    expect(html.indexOf('id="ea-ink-duotone"')).toBeGreaterThan(-1);
    expect(html.indexOf('id="ea-ink-duotone"')).toBeLessThan(html.indexOf('<section class="ea-hero"'));
  });

  it("nav status drops the redundant Available label when the detail already starts with it", () => {
    const html = renderEliasHtml(eliasSample(), OPTS);
    // Sample availability is "Available for freelance data work from January 2027." — a leading label would repeat the word.
    expect(html).toContain("Available for freelance data…");
    expect(html).not.toContain("Available <span");
    expect(html).toContain("ea-nav-status-note");
  });

  it("nav status keeps the Available label when the detail does not start with it", () => {
    const p = eliasSample();
    p.availability = "Open to part-time work.";
    const html = renderEliasHtml(p, OPTS);
    expect(html).toContain("Available <span");
    expect(html).toContain("Open to part-time work.");
  });
});

describe("Elias nav", () => {
  it("keeps the contact label hidden until the nav is wide enough to fit it (no overlap with the links)", () => {
    const css = eliasCss(eliasSample().theme, "fonts");
    // Measured with the real fonts: the label overlaps the Contact link by
    // 40px at 1200px and 8px at 1280px; it fits from ~1320px (3px spare),
    // so it returns at 1360px (~15px spare).
    expect(css).toContain("@media (max-width: 1359px)");
    const disc = css.slice(css.indexOf("@media (max-width: 1359px)"));
    expect(disc).toContain(".ea-nav-cta .ea-cta-label");
    expect(disc).toContain("clip-path: inset(50%)");
    // The old 1023px threshold is gone from the nav (the case-study 1023px
    // block further down is a different component and stays).
    expect(css).not.toMatch(/@media \(max-width: 1023px\) \{\s*\.ea-nav-cta/);
  });

  it("caps the contact pill at the room the right cell leaves it, so no CTA text can overlap the links", () => {
    const css = eliasCss(eliasSample().theme, "fonts");
    expect(css).toContain(".ea-nav-cta .ea-cta { max-width: 24cqw; }");
    expect(css).toContain("text-overflow: ellipsis");
    expect(css).toContain(".ea-nav-cta .ea-cta-mark { flex: none; }");
  });

  it("renders the four nav links, the status note and the contact pill", () => {
    const html = renderEliasHtml(eliasSample(), OPTS);
    expect(html).toContain("ea-nav-left");
    expect(html).toContain("ea-nav-right");
    expect(html).toContain("Projects");
    expect(html).toContain("Contact");
    expect(html).toContain("ea-nav-cta");
    expect(html).toContain("Let&#39;s build something useful");
  });
});

describe("Elias storage + ZIP", () => {
  it("defaults a missing template to abrar-blog-light, and forces elias fonts for Elias", () => {
    const old = sanitizePortfolio({ name: "Alex", theme: { accent: "#0f5132", mode: "light", fonts: "blog" } });
    expect(old.template).toBe("abrar-blog-light");
    const elias = sanitizePortfolio({ name: "Alex", template: "elias-editorial", theme: { accent: "#0f5132", mode: "light", fonts: "blog" } });
    expect(elias.template).toBe("elias-editorial");
    expect(elias.theme.fonts).toBe("elias");
    const unknown = sanitizePortfolio({ name: "Alex", template: "nope" });
    expect(unknown.template).toBe("abrar-blog-light");
  });

  it("ships the three elias fonts in the ZIP file list", () => {
    expect(fontFilesFor("elias")).toEqual([
      "inter-latin-900-normal.woff2",
      "figtree-latin-wght-normal.woff2",
      "ibm-plex-mono-latin-400-normal.woff2",
    ]);
    const files = expectedZipFiles(eliasSample());
    expect(files).toContain("fonts/inter-latin-900-normal.woff2");
    expect(files).toContain("fonts/figtree-latin-wght-normal.woff2");
    expect(files).toContain("fonts/ibm-plex-mono-latin-400-normal.woff2");
    expect(files).not.toContain("fonts/plus-jakarta-sans-var.woff2");
  });

  it("an empty portfolio renders without crashing", () => {
    const p = emptyPortfolio();
    p.template = "elias-editorial";
    const html = renderEliasHtml(p, OPTS);
    expect(html).toContain("Portfolio");
    expect(html).not.toContain("undefined");
  });
});
