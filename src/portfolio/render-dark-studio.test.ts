import { describe, expect, it } from "vitest";
import { renderPortfolioHtml } from "./render";
import { darkStudioCss, renderDarkStudioCaseStudyHtml, renderDarkStudioHtml } from "./render-dark-studio";
import { fontFilesFor } from "./render";
import { minimalPortfolio, samplePortfolio } from "./sample";
import { sanitizePortfolio } from "./storage";
import { emptyPortfolio, PORTFOLIO_TEMPLATES } from "./types";
import { expectedZipFiles } from "./zip";

const OPTS = { fontBase: "fonts", assets: {} };

const darkSample = () => {
  const p = samplePortfolio();
  p.template = "dark-studio";
  p.theme.fonts = "elias";
  return p;
};

describe("template registry", () => {
  it("lists all four templates", () => {
    expect(PORTFOLIO_TEMPLATES.map((t) => t.id)).toEqual(["abrar-blog-light", "elias-editorial", "dark-studio", "bento-glass"]);
    expect(PORTFOLIO_TEMPLATES[2]?.name).toBe("Dark Studio");
  });
});

describe("template switch", () => {
  it("renders Dark Studio when the template is dark-studio, blog otherwise", () => {
    const dark = renderPortfolioHtml(darkSample(), OPTS);
    expect(dark).toContain("ds-hero");
    expect(dark).toContain("#34d399");
    expect(dark).not.toContain("ea-hero");
    const blog = renderPortfolioHtml(samplePortfolio(), OPTS);
    expect(blog).toContain("post-card");
    expect(blog).not.toContain("ds-hero");
    expect(blog).not.toContain("34d399");
  });

  it("forces the elias fonts whatever theme.fonts the save carries", () => {
    const p = darkSample();
    p.theme.fonts = "blog";
    const html = renderPortfolioHtml(p, OPTS);
    expect(html).toContain("inter-latin-900-normal.woff2");
    expect(html).not.toContain("plus-jakarta-sans-var.woff2");
  });
});

describe("Dark Studio hero", () => {
  it("shows the giant left-aligned name, headline, bio and contact links", () => {
    const html = renderDarkStudioHtml(darkSample(), OPTS);
    expect(html).toContain("Jordan Rivera");
    expect(html).toContain("ds-name");
    expect(html).toContain("Data analyst who turns messy data into clear decisions.");
    expect(html).toContain("Springfield");
    expect(html).toContain("Available for freelance data work from January 2027.");
    expect(html).toContain("ds-links");
  });

  it("renders a minimal profile (no photo, one project) with no empty sections", () => {
    const p = minimalPortfolio();
    p.template = "dark-studio";
    p.theme.fonts = "elias";
    p.education = [];
    const html = renderDarkStudioHtml(p, OPTS);
    expect(html).toContain("Alex Doe");
    expect(html).toContain("Campus Bike Share Dashboard");
    expect(html).toContain("ds-hero");
    expect(html).toContain("ds-foot-word");
    expect(html).not.toContain("undefined");
    expect(html).not.toContain("[object");
    // Minimal data has no experience, no services, no education/certificates:
    // those sections must be absent, not empty shells. (The sample CV's
    // education entries are cleared above, so education must hide too.)
    expect(html).not.toContain('id="experience"');
    expect(html).not.toContain('id="services"');
    expect(html).not.toContain('id="education"');
  });
});

describe("Dark Studio rules", () => {
  it("uses no gradient text anywhere", () => {
    const html = renderDarkStudioHtml(darkSample(), OPTS);
    expect(html).not.toContain("linear-gradient");
    expect(html).not.toContain("grad-text");
    const css = darkStudioCss(darkSample().theme, "fonts");
    expect(css).not.toContain("linear-gradient");
    expect(css).not.toContain("grad-text");
  });

  it("never renders a testimonials section, even when the data has testimonials", () => {
    const html = renderDarkStudioHtml(darkSample(), OPTS);
    expect(darkSample().testimonials.length).toBeGreaterThan(0);
    expect(html).not.toContain("testimonial");
    expect(html).not.toContain("Kind words");
    expect(html).not.toContain("Sam Carter");
    expect(html).not.toContain('id="testimonials"');
  });

  it("renders projects as large tiles, with a patterned dark tile (title + stack, no big number) when there is no cover", () => {
    const html = renderDarkStudioHtml(darkSample(), OPTS);
    expect(html).toContain("ds-tile-featured");
    expect(html).toContain("ds-tile-blank");
    // The pattern is CSS-only (green dots on the dark tile); no big number anywhere.
    expect(html).not.toContain("ds-tile-no");
    const css = darkStudioCss(darkSample().theme, "fonts");
    expect(css).not.toContain("ds-tile-no");
    expect(css).toContain("radial-gradient(rgb(52 211 153 / .16)");
    expect(html).toContain("Campus Bike Share Dashboard");
    expect(html).toContain("projects/campus-bike-share-dashboard.html");
  });

  it("shows the cover image when a project has one", () => {
    const p = darkSample();
    p.projects[0]!.coverKey = "cover:x";
    const html = renderDarkStudioHtml(p, { fontBase: "fonts", assets: { "cover:x": "assets/cover.webp" } });
    expect(html).toContain('src="assets/cover.webp"');
    expect(html).toContain('alt="Cover image for Campus Bike Share Dashboard"');
  });

  it("hides the projects section when there are no projects", () => {
    const p = darkSample();
    p.projects = [];
    const html = renderDarkStudioHtml(p, OPTS);
    expect(html).not.toContain('id="projects"');
    // Markup markers only: the stylesheet itself defines .ds-tile classes.
    expect(html).not.toContain('class="ds-tile');
  });

  it("escapes user text so no markup can leak into the page", () => {
    const p = darkSample();
    p.name = "<script>alert(1)</script>";
    const html = renderDarkStudioHtml(p, OPTS);
    expect(html).not.toContain("<script>alert(1)");
    expect(html).toContain("&lt;script&gt;");
  });

  it("loads no external assets: fonts and images are relative", () => {
    const html = renderDarkStudioHtml(darkSample(), OPTS);
    expect(html).not.toMatch(/src="https?:\/\//);
    expect(html).not.toMatch(/href="https?:\/\/fonts\./);
    expect(html).not.toMatch(/url\("https?:\/\//);
    expect(html).not.toMatch(/fonts\.googleapis\.com/);
    expect(html).toContain("fonts/inter-latin-900-normal.woff2");
    expect(html).toContain("fonts/figtree-latin-wght-normal.woff2");
    expect(html).toContain("fonts/ibm-plex-mono-latin-400-normal.woff2");
  });

  it("hides email and phone by default, shows them when toggled on", () => {
    const p = darkSample();
    const hidden = renderDarkStudioHtml(p, OPTS);
    expect(hidden).not.toContain("mailto:");
    expect(hidden).not.toContain("jordan.rivera@example.com");
    p.contact.showEmail = true;
    const shown = renderDarkStudioHtml(p, OPTS);
    expect(shown).toContain("mailto:jordan.rivera@example.com");
  });

  it("gives every image an alt attribute", () => {
    const p = darkSample();
    p.projects[0]!.coverKey = "cover:x";
    const html = renderDarkStudioHtml(p, { fontBase: "fonts", assets: { "cover:x": "assets/cover.webp" } });
    const imgs = html.match(/<img\s[^>]*>/g) ?? [];
    expect(imgs.length).toBeGreaterThan(0);
    for (const img of imgs) expect(img).toContain("alt=");
  });

  it("reveals on scroll with transform/opacity only, and stays visible without JS", () => {
    const css = darkStudioCss(darkSample().theme, "fonts");
    expect(css).toContain(".ds-js .ds-reveal{opacity:0;transform:translateY(16px)");
    expect(css).toContain("transition:opacity .6s ease-out,transform .6s ease-out");
    expect(css).toContain("@media (prefers-reduced-motion:reduce)");
    // No .ds-js class in the static HTML: without JS nothing is hidden.
    const html = renderDarkStudioHtml(darkSample(), OPTS);
    expect(html).not.toContain('class="ds-js"');
    expect(html).toContain("IntersectionObserver");
  });
});

describe("Dark Studio case study", () => {
  it("renders Problem / What I built / Result and more projects in the same dark chrome", () => {
    const p = darkSample();
    const pr = p.projects[0]!;
    const html = renderDarkStudioCaseStudyHtml(p, pr, OPTS);
    expect(html).toContain("<h2>Problem</h2>");
    expect(html).toContain("<h2>What I built</h2>");
    expect(html).toContain("<h2>Result</h2>");
    expect(html).toContain("Campus Bike Share Dashboard");
    expect(html).toContain("ds-foot-word");
    expect(html).toContain("#34d399");
    expect(html).toContain("ds-article");
    expect(html).not.toContain("linear-gradient");
    expect(html).not.toContain("testimonial");
  });

  it("renders the minimal case study without crashing", () => {
    const p = minimalPortfolio();
    p.template = "dark-studio";
    const pr = p.projects[0]!;
    const html = renderDarkStudioCaseStudyHtml(p, pr, OPTS);
    expect(html).toContain("Campus Bike Share Dashboard");
    expect(html).not.toContain("undefined");
  });
});

describe("Dark Studio storage + ZIP", () => {
  it("sanitizes the dark-studio template and forces elias fonts for it", () => {
    const dark = sanitizePortfolio({ name: "Alex", template: "dark-studio", theme: { accent: "#0f5132", mode: "light", fonts: "blog" } });
    expect(dark.template).toBe("dark-studio");
    expect(dark.theme.fonts).toBe("elias");
  });

  it("ships the three elias fonts in the ZIP file list", () => {
    expect(fontFilesFor("elias")).toEqual([
      "inter-latin-900-normal.woff2",
      "figtree-latin-wght-normal.woff2",
      "ibm-plex-mono-latin-400-normal.woff2",
    ]);
    const files = expectedZipFiles(darkSample());
    expect(files).toContain("fonts/inter-latin-900-normal.woff2");
    expect(files).toContain("fonts/figtree-latin-wght-normal.woff2");
    expect(files).toContain("fonts/ibm-plex-mono-latin-400-normal.woff2");
    expect(files).not.toContain("fonts/plus-jakarta-sans-var.woff2");
  });

  it("an empty portfolio renders without crashing", () => {
    const p = emptyPortfolio();
    p.template = "dark-studio";
    const html = renderDarkStudioHtml(p, OPTS);
    expect(html).toContain("Portfolio");
    expect(html).not.toContain("undefined");
  });
});
