import { beforeEach, describe, expect, it, vi } from "vitest";
import { dismissToasts, toast } from "./toast";

/** Minimal fake DOM: enough for the toast host (createElement, append,
 *  remove, replaceChildren). Timers never fire in these tests; dismissal is
 *  what removes a toast. */
class FakeEl {
  tag: string;
  className = "";
  children: FakeEl[] = [];
  parent: FakeEl | null = null;
  constructor(tag: string) {
    this.tag = tag;
  }
  setAttribute(): void {}
  addEventListener(): void {}
  append(...nodes: Array<FakeEl | string>): void {
    for (const n of nodes) {
      if (typeof n === "string") continue;
      n.parent = this;
      this.children.push(n);
    }
  }
  remove(): void {
    if (this.parent) this.parent.children = this.parent.children.filter((c) => c !== this);
    this.parent = null;
  }
  replaceChildren(): void {
    this.children = [];
  }
}

const body = new FakeEl("body");

const toastCount = (): number =>
  body.children.find((c) => c.className === "toasts")?.children.length ?? 0;

describe("dismissToasts", () => {
  beforeEach(() => {
    vi.stubGlobal("document", { body, createElement: (tag: string) => new FakeEl(tag) });
    vi.stubGlobal("window", { setTimeout: () => 0 });
    dismissToasts();
  });

  it("removes a toast that is still on screen", () => {
    toast("Almost there: Add your name.");
    expect(toastCount()).toBe(1);
    dismissToasts();
    expect(toastCount()).toBe(0);
  });

  it("is a no-op when nothing is showing", () => {
    expect(() => dismissToasts()).not.toThrow();
    expect(toastCount()).toBe(0);
  });

  it("a toast shown after dismissing still appears", () => {
    toast("Almost there: Add your name.");
    dismissToasts();
    toast("Sample portfolio loaded");
    expect(toastCount()).toBe(1);
  });
});
