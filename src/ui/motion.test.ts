import { describe, expect, it, beforeEach, afterEach } from "vitest";
import { countBetween, countUp } from "./motion";
import { gauge } from "./gauge";

/** Minimal fake DOM: enough for the SVG builder (createElementNS, attributes,
 *  append, textContent, class lookup). The animated path is verified live in
 *  the browser harness; these tests pin the from/to states it animates between. */
class FakeEl {
  tag: string;
  attrs = new Map<string, string>();
  children: Array<FakeEl | { textContent: string }> = [];
  text = "";
  styleMap = new Map<string, string>();
  style = { setProperty: (k: string, v: string): void => { this.styleMap.set(k, v); } };
  constructor(tag: string) {
    this.tag = tag;
  }
  setAttribute(k: string, v: string): void {
    this.attrs.set(k, v);
  }
  getAttribute(k: string): string | null {
    return this.attrs.get(k) ?? null;
  }
  append(child: FakeEl | { textContent: string }): void {
    this.children.push(child);
    if ("textContent" in child && typeof child.textContent === "string" && !("tag" in child)) this.text += child.textContent;
  }
  querySelector(sel: string): FakeEl | null {
    const cls = sel.startsWith(".") ? sel.slice(1) : sel;
    for (const c of this.children) {
      if ("tag" in c) {
        if (c.attrs.get("class") === cls) return c;
        const found = c.querySelector(sel);
        if (found) return found;
      }
    }
    return null;
  }
  get textContent(): string {
    return this.text;
  }
  set textContent(v: string | null) {
    this.text = v ?? "";
    this.children = [];
  }
}

const installFakeDom = (): void => {
  (globalThis as unknown as { document: unknown }).document = {
    createElementNS: (_ns: string, tag: string): FakeEl => new FakeEl(tag),
    createElement: (tag: string): FakeEl => new FakeEl(tag),
    createTextNode: (text: string): { textContent: string } => ({ textContent: text }),
    documentElement: { getAttribute: (): string | null => "off" },
  };
  (globalThis as unknown as { window: unknown }).window = {};
};

describe("countUp / countBetween", () => {
  beforeEach(installFakeDom);
  afterEach(() => {
    delete (globalThis as unknown as { document?: unknown }).document;
    delete (globalThis as unknown as { window?: unknown }).window;
  });

  it("sets the final value at once when motion is reduced", () => {
    const el: { textContent: string | null } = { textContent: null };
    countUp(el, 9);
    expect(el.textContent).toBe("9");
    countBetween(el, 29, 36);
    expect(el.textContent).toBe("36");
  });

  it("sets the value at once when from equals to", () => {
    const el: { textContent: string | null } = { textContent: null };
    countBetween(el, 50, 50);
    expect(el.textContent).toBe("50");
  });
});

describe("gauge from-score (moment 4 start state)", () => {
  beforeEach(installFakeDom);
  afterEach(() => {
    delete (globalThis as unknown as { document?: unknown }).document;
    delete (globalThis as unknown as { window?: unknown }).window;
  });

  it("renders the score with the arc filled to it", () => {
    const g = gauge(67) as unknown as FakeEl;
    expect(g.querySelector(".gauge-num")?.textContent).toBe("67%");
    expect(g.querySelector(".gauge-value")?.getAttribute("style")).toBe("--off:33");
  });

  it("renders the previous score first when fromScore is given", () => {
    const g = gauge(67, "Keyword match", 29) as unknown as FakeEl;
    expect(g.querySelector(".gauge-num")?.textContent).toBe("29%");
    expect(g.querySelector(".gauge-value")?.getAttribute("style")).toBe("--off:71");
  });

  it("has no value arc at zero", () => {
    const g = gauge(0) as unknown as FakeEl;
    expect(g.querySelector(".gauge-value")).toBeNull();
  });
});
