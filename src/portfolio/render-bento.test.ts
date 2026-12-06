import { describe, expect, it } from "vitest";
import { renderPortfolioHtml } from "./render";
import { bentoCss, renderBentoCaseStudyHtml, renderBentoHtml } from "./render-bento";
import { fontFilesFor } from "./render";
import { minimalPortfolio, samplePortfolio } from "./sample";
import { sanitizePortfolio } from "./storage";
import { emptyPortfolio, PORTFOLIO_TEMPLATES } from "./types";
import { expectedZipFiles } from "./zip";

const OPTS = { fontBase: "fonts", assets: {} };

const bentoSample = () => {
  const p = samplePortfolio();
  p.template = "bento-glass";
  p.theme.fonts = "blog";
  return p;
};

describe("template registry", () => {
  it("lists all four templates", () => {
    expect(PORTFOLIO_TEMPLATES.map((t) => t.id)).toEqual(["abrar-blog-light", "elias-editorial", "dark-studio", "bento-glass"]);
    expect(PORTFOLIO_TEMPLATES[3]?.name).toBe("Bento");
  });
});

describe("template switch", () => {
  it("renders Bento when the template is bento-glass, blog otherwise", () => {
    const bento = renderPortfolioHtml(bentoSample(), OPTS);
    expect(bento).toContain("bn-grid");
    expect(bento).toContain("#5b29fe");
    const blog = renderPortfolioHtml(samplePortfolio(), OPTS);
    expect(blog).toContain("post-card");
    expect(blog).not.toContain("bn-grid");
    expect(blog).not.toContain("bn-tile");
  });

  it("forces the blog fonts whatever theme.fonts the save carries", () => {
    const p = bentoSample();
    p.theme.fonts = "mono";
    const html = renderPortfolioHtml(p, OPTS);
    expect(html).toContain("plus-jakarta-sans-var.woff2");
    expect(html).not.toContain("jetbrains-mono-latin-wght-normal.woff2");
    expect(html).not.toContain("inter-latin-900-normal.woff2");
  });
});

describe("Bento home", () => {
  it("shows the name, headline and both sample projects", () => {
    const html = renderBentoHtml(bentoSample(), OPTS);
    expect(html).toContain("Jordan Rivera");
    expect(html).toContain("Data analyst who turns messy data into clear decisions.");
    expect(html).toContain("Campus Bike Share Dashboard");
    expect(html).toContain("Helpdesk Inbox Cleanup");
    expect(html).toContain("projects/campus-bike-share-dashboard.html");
    expect(html).toContain("Available for freelance data work from January 2027.");
  });

  it("has no gradient text anywhere (solid colours only)", () => {
    const html = renderBentoHtml(bentoSample(), OPTS);
    expect(html).not.toContain("linear-gradient");
    expect(html).not.toContain("grad-text");
    const css = bentoCss(bentoSample().theme, "fonts");
    expect(css).not.toContain("linear-gradient");
    expect(css).not.toContain("grad-text");
    const caseHtml = renderBentoCaseStudyHtml(bentoSample(), bentoSample().projects[0]!, OPTS);
    expect(caseHtml).not.toContain("linear-gradient");
    expect(caseHtml).not.toContain("grad-text");
  });

  it("never renders a testimonials section, even when the data has them", () => {
    const html = renderBentoHtml(bentoSample(), OPTS);
    expect(bentoSample().testimonials.length).toBeGreaterThan(0);
    expect(html).not.toContain("testimonials");
    expect(html).not.toContain("Kind words");
    expect(html).not.toContain("Sam Carter");
  });

  it("renders a minimal profile (no photo, one project) with no empty boxes", () => {
    const p = minimalPortfolio();
    p.template = "bento-glass";
    p.theme.fonts = "blog";
    const html = renderBentoHtml(p, OPTS);
    expect(html).toContain("Alex Doe");
    expect(html).toContain("Campus Bike Share Dashboard");
    expect(html).not.toContain("undefined");
    expect(html).not.toContain("[object");
    // No photo, no photo tile at all (the stylesheet still defines the class).
    expect(html).not.toContain('class="bn-tile bn-photo');
    expect(html).not.toContain("<img");
    // Empty sections hide cleanly: no experience, no services, no testimonials.
    expect(html).not.toContain('id="experience"');
    expect(html).not.toContain('id="services"');
    // Hero + stats + skills + contact + the one project stay intact.
    expect(html).toContain('id="contact"');
    expect(html).toContain('id="skills"');
    expect(html).toContain('id="projects"');
    expect(html).toContain("HTML");
  });

  it("renders a photo tile when a photo exists", () => {
    const p = bentoSample();
    p.photoKey = "photo:profile:x";
    const html = renderBentoHtml(p, { fontBase: "fonts", assets: { "photo:profile:x": "test-photo.png" } });
    expect(html).toContain("bn-photo");
    expect(html).toContain('src="test-photo.png"');
    expect(html).toContain('alt="Photo of Jordan Rivera"');
  });

  it("shows a cover-less project's title once (in the tint block, not repeated in the body)", () => {
    const html = renderBentoHtml(bentoSample(), OPTS);
    // Once per project: the tint block carries the title; the body below it
    // must not repeat it (or the stack eyebrow) a second time.
    expect(html.split("Campus Bike Share Dashboard").length - 1).toBe(1);
    expect(html.split("Helpdesk Inbox Cleanup").length - 1).toBe(1);
  });

  it("gives cover-less projects a tinted tile with a dotted pattern, never a big number or a grey placeholder", () => {
    const html = renderBentoHtml(bentoSample(), OPTS);
    expect(html).toContain("bn-no-cover");
    // The pattern is CSS-only (violet dots on the tint); no big number anywhere.
    expect(html).not.toContain("bn-big-no");
    const css = bentoCss(bentoSample().theme, "fonts");
    expect(css).not.toContain("bn-big-no");
    expect(css).toContain("radial-gradient(rgb(91 41 254 / .14)");
    expect(html).toContain("bn-tint-lavender");
    expect(html).toContain("bn-tint-lemon");
    expect(html).not.toContain("placeholder");
  });

  it("uses a cover image when the project has one", () => {
    const p = bentoSample();
    p.projects[0]!.coverKey = "cover:x";
    const html = renderBentoHtml(p, { fontBase: "fonts", assets: { "cover:x": "cover.webp" } });
    expect(html).toContain("bn-cover");
    expect(html).toContain('src="cover.webp"');
  });

  it("escapes user text so no markup can leak into the page", () => {
    const p = bentoSample();
    p.name = "<script>alert(1)</script>";
    const html = renderBentoHtml(p, OPTS);
    expect(html).not.toContain("<script>alert(1)");
    expect(html).toContain("&lt;script&gt;");
  });

  it("loads no external assets: fonts and images are relative", () => {
    const html = renderBentoHtml(bentoSample(), OPTS);
    expect(html).not.toMatch(/src="https?:\/\//);
    expect(html).not.toMatch(/href="https?:\/\/fonts\./);
    expect(html).not.toMatch(/url\("https?:\/\//);
    expect(html).not.toMatch(/fonts\.googleapis\.com/);
    expect(html).toContain("fonts/plus-jakarta-sans-var.woff2");
  });

  it("hides email and phone by default, shows them when toggled on", () => {
    const p = bentoSample();
    const hidden = renderBentoHtml(p, OPTS);
    expect(hidden).not.toContain("mailto:");
    expect(hidden).not.toContain("jordan.rivera@example.com");
    p.contact.showEmail = true;
    const shown = renderBentoHtml(p, OPTS);
    expect(shown).toContain("mailto:jordan.rivera@example.com");
  });

  it("gives every image an alt attribute", () => {
    const p = bentoSample();
    p.photoKey = "photo:profile:x";
    const html = renderBentoHtml(p, { fontBase: "fonts", assets: { "photo:profile:x": "assets/photo.webp" } });
    const imgs = html.match(/<img\s[^>]*>/g) ?? [];
    expect(imgs.length).toBeGreaterThan(0);
    for (const img of imgs) expect(img).toContain("alt=");
  });

  it("keeps the rise entrance transform/opacity-only and static under reduced motion", () => {
    const css = bentoCss(bentoSample().theme, "fonts");
    expect(css).toContain("@keyframes bn-rise");
    expect(css).toContain("@media (prefers-reduced-motion:reduce){.bn-rise{animation:none}}");
  });

  it("an empty portfolio renders without crashing", () => {
    const p = emptyPortfolio();
    p.template = "bento-glass";
    const html = renderBentoHtml(p, OPTS);
    expect(html).toContain("Portfolio");
    expect(html).not.toContain("undefined");
  });
});

describe("Bento case study", () => {
  it("renders Problem / What I built / Result as tinted tiles, plus more projects and CTA", () => {
    const p = bentoSample();
    const pr = p.projects[0]!;
    const html = renderBentoCaseStudyHtml(p, pr, OPTS);
    expect(html).toContain("<h2>Problem</h2>");
    expect(html).toContain("<h2>What I built</h2>");
    expect(html).toContain("<h2>Result</h2>");
    expect(html).toContain("bn-tint-lavender");
    expect(html).toContain("bn-tint-lemon");
    expect(html).toContain("bn-tint-lilac");
    expect(html).toContain("Campus Bike Share Dashboard");
    expect(html).toContain("Helpdesk Inbox Cleanup");
    expect(html).toContain("Like what you see?");
    expect(html).toContain("#5b29fe");
  });

  it("hides empty case-study sections instead of leaving blank tiles", () => {
    const p = bentoSample();
    const pr = { ...p.projects[0]!, problem: "", built: "", result: "" };
    const html = renderBentoCaseStudyHtml(p, pr, OPTS);
    expect(html).not.toContain("<h2>Problem</h2>");
    expect(html).not.toContain("<h2>What I built</h2>");
    expect(html).not.toContain("<h2>Result</h2>");
    // The stylesheet still defines the class; no case-study tile markup.
    expect(html).not.toContain('class="bn-tile bn-case-tile');
  });
});

describe("Bento storage + ZIP", () => {
  it("defaults a missing template to abrar-blog-light, and forces blog fonts for Bento", () => {
    const old = sanitizePortfolio({ name: "Alex", theme: { accent: "#0f5132", mode: "light", fonts: "blog" } });
    expect(old.template).toBe("abrar-blog-light");
    const bento = sanitizePortfolio({ name: "Alex", template: "bento-glass", theme: { accent: "#0f5132", mode: "light", fonts: "mono" } });
    expect(bento.template).toBe("bento-glass");
    expect(bento.theme.fonts).toBe("blog");
    const unknown = sanitizePortfolio({ name: "Alex", template: "nope" });
    expect(unknown.template).toBe("abrar-blog-light");
  });

  it("ships the blog font in the ZIP file list", () => {
    expect(fontFilesFor("blog")).toEqual(["plus-jakarta-sans-var.woff2"]);
    const files = expectedZipFiles(bentoSample());
    expect(files).toContain("fonts/plus-jakarta-sans-var.woff2");
    expect(files).not.toContain("fonts/inter-latin-900-normal.woff2");
    expect(files).not.toContain("fonts/jetbrains-mono-latin-wght-normal.woff2");
  });
});
