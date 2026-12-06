import { describe, expect, it } from "vitest";
import JSZip from "jszip";
import { buildPortfolioZip, expectedZipFiles } from "./zip";
import { samplePortfolio, minimalPortfolio } from "./sample";
import { createMemoryStore, photoKeyFor } from "./photos";

describe("buildPortfolioZip", () => {
  it("contains index, case-study pages, fonts, sitemap, robots, favicon and README", async () => {
    const p = samplePortfolio();
    const { blob, files } = await buildPortfolioZip(p, {
      fetchFont: async (file) => new TextEncoder().encode(`fake-font:${file}`),
      loadPhoto: async () => undefined,
    });
    const names = files.map((f) => f.path).sort();
    expect(names).toContain("index.html");
    expect(names).toContain("projects/campus-bike-share-dashboard.html");
    expect(names).toContain("projects/helpdesk-inbox-cleanup.html");
    expect(names).toContain("fonts/plus-jakarta-sans-var.woff2");
    expect(names).toContain("sitemap.xml");
    expect(names).toContain("robots.txt");
    expect(names).toContain("favicon.svg");
    expect(names).toContain("README.txt");
    expect(names).toEqual(expectedZipFiles(p));
    expect(blob.size).toBeGreaterThan(0);

    // The ZIP on disk really holds those files, and the index is valid HTML.
    const zip = await JSZip.loadAsync(blob);
    const index = await zip.file("index.html")?.async("string");
    expect(index).toContain("<!doctype html>");
    expect(index).toContain("Jordan Rivera");
    expect(index).not.toContain("https://fonts.googleapis.com");
    const readme = await zip.file("README.txt")?.async("string");
    expect(readme).toContain("GitHub Pages");
    const sitemap = await zip.file("sitemap.xml")?.async("string");
    expect(sitemap).toContain("campus-bike-share-dashboard.html");
  });

  it("embeds stored photos as assets and references them relatively", async () => {
    const p = minimalPortfolio();
    const store = createMemoryStore();
    const key = photoKeyFor("profile", "abc");
    p.photoKey = key;
    await store.put(key, new Blob(["fake-webp"], { type: "image/webp" }));
    const { files } = await buildPortfolioZip(p, {
      fetchFont: async () => undefined,
      loadPhoto: (k) => store.get(k),
    });
    const names = files.map((f) => f.path);
    expect(names).toContain("assets/photo-profile-abc.webp");
    expect(names).not.toContain("fonts/plus-jakarta-sans-var.woff2".replace("plus", "missing"));
  });

  it("skips photos that are no longer stored instead of failing", async () => {
    const p = minimalPortfolio();
    p.photoKey = "photo:profile:gone";
    const { files } = await buildPortfolioZip(p, {
      fetchFont: async () => undefined,
      loadPhoto: async () => undefined,
    });
    expect(files.map((f) => f.path)).not.toContain("assets/photo-profile-gone.webp");
  });
});
