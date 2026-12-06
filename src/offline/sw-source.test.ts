import { describe, expect, it } from "vitest";
import { buildServiceWorker, CACHE_PREFIX, swVersion } from "./sw-source";

describe("swVersion", () => {
  it("is stable, order independent, and changes with the files", () => {
    expect(swVersion(["a.js", "b.css"])).toBe(swVersion(["b.css", "a.js"]));
    expect(swVersion(["a.js"])).not.toBe(swVersion(["a2.js"]));
  });
});

describe("buildServiceWorker", () => {
  const source = buildServiceWorker(["index.html", "assets/app-123.js"], "v1x");

  it("is valid JavaScript", () => {
    expect(() => new Function(source)).not.toThrow();
  });

  it("embeds the version, cache name prefix and the precache list", () => {
    expect(source).toContain('"v1x"');
    expect(source).toContain(CACHE_PREFIX);
    expect(source).toContain("assets/app-123.js");
    expect(source).toContain('"./"');
  });

  it("only handles same-origin GET requests, so AI calls are never intercepted", () => {
    expect(source).toContain('req.method !== "GET"');
    expect(source).toContain("self.location.origin");
  });

  it("never caches /api responses", () => {
    expect(source).toContain('url.pathname.startsWith("/api/")');
  });

  it("escapes file names safely", () => {
    const evil = buildServiceWorker(['x"];alert(1);//'], "v");
    expect(() => new Function(evil)).not.toThrow();
    expect(evil).not.toContain('"x"];alert(1)');
  });
});
