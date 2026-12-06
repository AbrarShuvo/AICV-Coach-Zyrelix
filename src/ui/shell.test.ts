import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { parseZoom, shortcutLabel, zoomScaleFor } from "./shell";
import { emptyPortfolio, portfolioSectionComplete } from "../portfolio/types";

describe("zoomScaleFor (preview zoom)", () => {
  it("returns fixed scales for 75% and 100%", () => {
    expect(zoomScaleFor("75", 500, 500)).toBe(0.75);
    expect(zoomScaleFor("100", 500, 500)).toBe(1);
  });

  it("fits the paper to the column, never above 100%", () => {
    expect(zoomScaleFor("fit", 400, 800)).toBe(0.5);
    expect(zoomScaleFor("fit", 900, 800)).toBe(1);
  });

  it("falls back to 100% when a width is unknown", () => {
    expect(zoomScaleFor("fit", 0, 800)).toBe(1);
    expect(zoomScaleFor("fit", 400, 0)).toBe(1);
  });
});

describe("shortcutLabel (command menu)", () => {
  it("shows ⌘K on Mac and Ctrl+K elsewhere", () => {
    expect(shortcutLabel("MacIntel")).toBe("⌘K");
    expect(shortcutLabel("Win32")).toBe("Ctrl+K");
    expect(shortcutLabel("")).toBe("Ctrl+K");
  });
});

describe("parseZoom", () => {
  it("accepts 75 and fit, and falls back to 100% otherwise", () => {
    expect(parseZoom("75")).toBe("75");
    expect(parseZoom("fit")).toBe("fit");
    expect(parseZoom("100")).toBe("100");
    expect(parseZoom("banana")).toBe("100");
    expect(parseZoom(undefined)).toBe("100");
  });
});

describe("portfolioSectionComplete (rail dots)", () => {
  it("is false for an empty portfolio and true once a section has content", () => {
    const p = emptyPortfolio();
    expect(portfolioSectionComplete(p, "about")).toBe(false);
    expect(portfolioSectionComplete(p, "projects")).toBe(false);
    p.name = "Alex";
    p.bio = "Data analyst.";
    expect(portfolioSectionComplete(p, "about")).toBe(true);
    p.contact.email = "alex@example.com";
    expect(portfolioSectionComplete(p, "contact")).toBe(true);
  });

  it("defaults new portfolios to the Blog Light accent", () => {
    expect(emptyPortfolio().theme.accent).toBe("#5b29fe");
  });
});

describe("vercel.json (§0 preview fix)", () => {
  it("sends frame-ancestors 'self' and no X-Frame-Options DENY", () => {
    const raw = readFileSync(new URL("../../vercel.json", import.meta.url), "utf8");
    const doc = JSON.parse(raw) as { headers: Array<{ headers: Array<{ key: string; value: string }> }> };
    const all = doc.headers.flatMap((h) => h.headers);
    expect(all.some((h) => h.key === "X-Frame-Options")).toBe(false);
    const csp = all.find((h) => h.key === "Content-Security-Policy");
    expect(csp?.value).toBe("frame-ancestors 'self'");
  });
});
