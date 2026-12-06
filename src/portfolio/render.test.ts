import { describe, expect, it } from "vitest";
import { buildReadmeTxt, buildRobotsTxt, buildSitemapXml, renderCaseStudyHtml, renderPortfolioHtml, slugify } from "./render";
import { minimalPortfolio, samplePortfolio } from "./sample";
import { emptyPortfolio } from "./types";

const OPTS = { fontBase: "fonts", assets: {} };

describe("renderPortfolioHtml", () => {
  it("renders semantic HTML with meta, Open Graph and JSON-LD", () => {
    const html = renderPortfolioHtml(samplePortfolio(), OPTS);
    expect(html).toContain("<!doctype html>");
    expect(html).toContain("<main");
    expect(html).toContain("<header");
    expect(html).toContain("<footer");
    expect(html).toContain('property="og:title"');
    expect(html).toContain('property="og:description"');
    expect(html).toContain('"@type":"Person"');
    expect(html).toContain('"@type":"WebSite"');
    expect(html).toContain("<title>Jordan Rivera — Portfolio</title>");
  });

  it("header CTA shows the full custom label on wide screens and a short pill below 720px", () => {
    const html = renderPortfolioHtml(samplePortfolio(), OPTS);
    expect(html).toContain('<span class="cta-long">Let&#39;s build something useful →</span>');
    expect(html).toContain('<span class="cta-short">Get in touch →</span>');
    expect(html).toContain(".site-header nav .btn .cta-short{display:none}");
    expect(html).toContain(".site-header nav .btn .cta-long{display:none}");
    expect(html).toContain(".site-header nav .btn .cta-short{display:inline}");
  });

  it("at phone widths the headline breaks onto its own line and the header CTA fits", () => {
    const html = renderPortfolioHtml(samplePortfolio(), OPTS);
    // Name and headline share one h1: below 720px the headline is a block,
    // so it never reads as one run-on line ("Jordan RiveraData analyst…").
    expect(html).toContain(".hero-accent{display:block}");
    // Brand + links + CTA is wider than 390px, so below 480px the nav links
    // hide (same as Dark Studio) and the header is brand + CTA only.
    expect(html).toContain("@media (max-width:480px){.site-header nav a.nav-link{display:none}}");
  });

  it("loads no external resources: fonts and images are relative", () => {
    const html = renderPortfolioHtml(samplePortfolio(), OPTS);
    expect(html).not.toMatch(/src="https?:\/\//);
    expect(html).not.toMatch(/href="https?:\/\/fonts\./);
    expect(html).toContain("fonts/plus-jakarta-sans-var.woff2");
  });

  it("gives every image an alt attribute", () => {
    const p = samplePortfolio();
    p.photoKey = "photo:profile:x";
    const html = renderPortfolioHtml(p, { fontBase: "fonts", assets: { "photo:profile:x": "assets/photo.webp" } });
    const imgs = html.match(/<img[^>]*>/g) ?? [];
    expect(imgs.length).toBeGreaterThan(0);
    for (const img of imgs) expect(img).toContain("alt=");
  });

  it("hides email and phone by default, shows them when toggled on", () => {
    const p = samplePortfolio();
    const hidden = renderPortfolioHtml(p, OPTS);
    expect(hidden).not.toContain("mailto:");
    expect(hidden).not.toContain("jordan.rivera@example.com");
    p.contact.showEmail = true;
    const shown = renderPortfolioHtml(p, OPTS);
    expect(shown).toContain("mailto:jordan.rivera@example.com");
  });

  it("highlights a missing [metric] instead of hiding it", () => {
    const p = samplePortfolio();
    p.projects[0]!.result = "Improved results by [metric].";
    const html = renderPortfolioHtml(p, OPTS);
    expect(html).toContain('<span class="metric">[metric]</span>');
  });

  it("escapes user text so no markup can leak into the page", () => {
    const p = samplePortfolio();
    p.name = "<script>alert(1)</script>";
    const html = renderPortfolioHtml(p, OPTS);
    expect(html).not.toContain("<script>alert(1)</script>");
    expect(html).toContain("&lt;script&gt;");
  });

  it("renders a minimal profile (no photo, one project) without empty sections breaking the layout", () => {
    const html = renderPortfolioHtml(minimalPortfolio(), OPTS);
    expect(html).toContain("Alex Doe");
    expect(html).toContain("Campus Bike Share Dashboard");
    expect(html).not.toContain("undefined");
    expect(html).not.toContain("[object");
  });

  it("respects the theme accent and font pair", () => {
    const p = samplePortfolio();
    p.theme.accent = "#0f5132";
    p.theme.fonts = "coach";
    const html = renderPortfolioHtml(p, OPTS);
    expect(html).toContain("#0f5132");
    expect(html).toContain("instrument-sans-latin-400-normal.woff2");
  });

  it("gives cover-less projects a dotted-pattern slot, never a big number", () => {
    const html = renderPortfolioHtml(samplePortfolio(), OPTS);
    // Both sample projects have no cover: two pattern slots, one per card.
    expect(html.match(/class="card-pattern"/g)?.length).toBe(2);
    expect(html).not.toContain("card-no");
    expect(html).toContain("Campus Bike Share Dashboard");
    expect(html).toContain("Helpdesk Inbox Cleanup");
    // The pattern is CSS-only (violet dots, same 16/9 slot as a cover image).
    expect(html).toContain("radial-gradient(var(--violet-soft)");
    expect(html).toContain(".card-pattern{");
    expect(html).not.toContain("linear-gradient");
  });

  it("uses a cover image when the project has one, and the pattern only for the rest", () => {
    const p = samplePortfolio();
    p.projects[0]!.coverKey = "cover:x";
    const html = renderPortfolioHtml(p, { fontBase: "fonts", assets: { "cover:x": "cover.webp" } });
    expect(html).toContain('src="cover.webp"');
    expect(html).toContain('alt="Cover image for Campus Bike Share Dashboard"');
    expect(html.match(/class="card-pattern"/g)?.length).toBe(1);
    expect(html).not.toContain("card-no");
  });

  it("renders the minimal profile's one cover-less project with the pattern slot", () => {
    const html = renderPortfolioHtml(minimalPortfolio(), OPTS);
    expect(html).toContain("Alex Doe");
    expect(html).toContain("Campus Bike Share Dashboard");
    expect(html.match(/class="card-pattern"/g)?.length).toBe(1);
    expect(html).not.toContain("card-no");
    expect(html).not.toContain("undefined");
  });
});

describe("renderCaseStudyHtml", () => {
  it("renders an article page with Problem / What I built / Result and screenshots", () => {
    const p = samplePortfolio();
    const pr = p.projects[0]!;
    const html = renderCaseStudyHtml(p, pr, { fontBase: "fonts", assets: { "photo:cover:c": "assets/cover.webp" } });
    expect(html).toContain("<h2>Problem</h2>");
    expect(html).toContain("<h2>What I built</h2>");
    expect(html).toContain("<h2>Result</h2>");
    expect(html).toContain("Campus Bike Share Dashboard");
    expect(html).toContain('href="../index.html"');
  });
});

describe("slugify", () => {
  it("makes safe file names", () => {
    expect(slugify("Campus Bike Share Dashboard")).toBe("campus-bike-share-dashboard");
    expect(slugify("Hello, World!")).toBe("hello-world");
  });
});

describe("sitemap / robots / readme", () => {
  it("lists the home page and every case-study page", () => {
    const xml = buildSitemapXml(samplePortfolio(), "https://example.com");
    expect(xml).toContain("<loc>https://example.com/</loc>");
    expect(xml).toContain("campus-bike-share-dashboard.html");
  });

  it("robots allows everything and points at the sitemap", () => {
    expect(buildRobotsTxt("https://example.com")).toContain("Sitemap: https://example.com/sitemap.xml");
  });

  it("README covers GitHub Pages, Vercel and Netlify in 3 steps each", () => {
    const readme = buildReadmeTxt("Jordan Rivera");
    expect(readme).toContain("GitHub Pages");
    expect(readme).toContain("Vercel");
    expect(readme).toContain("Netlify");
  });
});

describe("empty portfolio", () => {
  it("renders without crashing", () => {
    const html = renderPortfolioHtml(emptyPortfolio(), OPTS);
    expect(html).toContain("No projects yet");
    expect(html).not.toContain("undefined");
  });
});
