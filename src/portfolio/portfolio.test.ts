import { describe, expect, it } from "vitest";
import { createMemoryStore, createPhotoStore, photoKeyFor } from "./photos";
import { emptyPortfolio, validatePortfolio, resolvePortfolioOrder } from "./types";
import { sanitizePortfolio, loadPortfolio, savePortfolio } from "./storage";
import { PREVIEW_DEVICE_WIDTHS, previewFrameSize } from "../ui/portfolio";

describe("previewFrameSize", () => {
  it("renders desktop at 1200px, scaled to the ~510px preview column", () => {
    const s = previewFrameSize(510, 600, PREVIEW_DEVICE_WIDTHS.desktop);
    expect(s.width).toBe(1200);
    expect(s.scale).toBeCloseTo(510 / 1200, 5);
    expect(s.height).toBe(Math.round(600 / (510 / 1200)));
  });
  it("renders tablet at 768px, scaled — visibly narrower than desktop, not clamped to it", () => {
    const s = previewFrameSize(510, 600, PREVIEW_DEVICE_WIDTHS.tablet);
    expect(s.width).toBe(768);
    expect(s.scale).toBeCloseTo(510 / 768, 5);
    expect(s.scale).toBeGreaterThan(previewFrameSize(510, 600, PREVIEW_DEVICE_WIDTHS.desktop).scale);
  });
  it("renders mobile at 390px unscaled when the column is wider", () => {
    const s = previewFrameSize(510, 600, PREVIEW_DEVICE_WIDTHS.mobile);
    expect(s).toEqual({ width: 390, height: 600, scale: 1 });
  });
  it("never scales up on a very wide screen", () => {
    const s = previewFrameSize(1400, 800, PREVIEW_DEVICE_WIDTHS.tablet);
    expect(s).toEqual({ width: 768, height: 800, scale: 1 });
  });
});

describe("photo store (in-memory)", () => {
  it("saves, loads, lists and deletes blobs by key", async () => {
    const store = createPhotoStore(createMemoryStore());
    const key = photoKeyFor("profile", "abc");
    expect(key).toBe("photo:profile:abc");
    await store.save(key, new Blob(["x"], { type: "image/webp" }));
    const loaded = await store.load(key);
    expect(loaded?.type).toBe("image/webp");
    expect(await store.keys()).toContain(key);
    await store.remove(key);
    expect(await store.load(key)).toBeUndefined();
  });
});

describe("validatePortfolio", () => {
  it("requires a name, a headline and at least one project or role", () => {
    const issues = validatePortfolio(emptyPortfolio());
    expect(issues.map((i) => i.field)).toContain("name");
    expect(issues.map((i) => i.field)).toContain("headline");
    expect(issues.map((i) => i.field)).toContain("projects");
  });

  it("flags a bad email and a testimonial without a name", () => {
    const p = emptyPortfolio();
    p.name = "Alex";
    p.headline = "Dev";
    p.contact.email = "not-an-email";
    p.projects = [{ id: "1", title: "X", summary: "S", problem: "", built: "", stack: [], result: "", liveUrl: "", repoUrl: "", coverKey: "", screenshotKeys: [] }];
    p.testimonials = [{ id: "t", quote: "Great!", name: "", role: "" }];
    const fields = validatePortfolio(p).map((i) => i.field);
    expect(fields).toContain("email");
    expect(fields).toContain("testimonial:t");
  });

  it("passes a complete portfolio", () => {
    const p = emptyPortfolio();
    p.name = "Alex";
    p.headline = "Dev";
    p.projects = [{ id: "1", title: "X", summary: "S", problem: "", built: "", stack: [], result: "", liveUrl: "", repoUrl: "", coverKey: "", screenshotKeys: [] }];
    expect(validatePortfolio(p)).toEqual([]);
  });
});

describe("resolvePortfolioOrder", () => {
  it("drops unknown ids and appends missing sections", () => {
    const p = emptyPortfolio();
    p.order = ["projects", "bogus", "about"] as never;
    expect(resolvePortfolioOrder(p)).toEqual(["projects", "about", "skills", "experience", "education", "services", "testimonials", "contact"]);
  });
});

describe("portfolio storage", () => {
  it("round-trips through a fake localStorage and sanitizes junk", () => {
    const map = new Map<string, string>();
    const store = { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => void map.set(k, v) };
    const p = emptyPortfolio();
    p.name = "Alex";
    p.theme.accent = "not-a-colour";
    expect(savePortfolio(p, store)).toBe(true);
    const loaded = loadPortfolio(store);
    expect(loaded?.name).toBe("Alex");
    expect(loaded?.theme.accent).toBe("#5b29fe");
    expect(sanitizePortfolio({ name: 42, order: ["nope"], theme: { mode: "dark" } }).name).toBe("");
  });
});
