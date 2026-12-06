import { describe, expect, it } from "vitest";
import { HistoryStack } from "./history";
import { emptyCv } from "./types";
import type { CvData } from "./types";

const cvWithSummary = (summary: string): CvData => ({ ...emptyCv(), summary });

describe("HistoryStack", () => {
  it("undoes and redoes in order", () => {
    const h = new HistoryStack();
    h.push(cvWithSummary("one"));
    h.push(cvWithSummary("two"));
    h.push(cvWithSummary("three"));
    expect(h.canUndo()).toBe(true);
    expect(h.canRedo()).toBe(false);
    expect(h.undo()?.summary).toBe("two");
    expect(h.undo()?.summary).toBe("one");
    expect(h.undo()).toBeNull();
    expect(h.canUndo()).toBe(false);
    expect(h.redo()?.summary).toBe("two");
    expect(h.redo()?.summary).toBe("three");
    expect(h.redo()).toBeNull();
  });

  it("returns null from undo/redo on an empty stack", () => {
    const h = new HistoryStack();
    expect(h.undo()).toBeNull();
    expect(h.redo()).toBeNull();
    h.push(cvWithSummary("only"));
    expect(h.undo()).toBeNull();
  });

  it("caps at 50 entries (oldest states drop off)", () => {
    const h = new HistoryStack(50);
    for (let i = 0; i < 55; i++) h.push(cvWithSummary(`v${i}`));
    expect(h.size).toBe(50);
    let undos = 0;
    let lastNonNull: CvData | null = null;
    let next: CvData | null;
    while ((next = h.undo()) !== null) {
      undos++;
      lastNonNull = next;
    }
    expect(undos).toBe(50);
    // The oldest surviving state is v4 (v0–v3 dropped).
    expect(lastNonNull?.summary).toBe("v4");
  });

  it("coalesces consecutive identical states", () => {
    const h = new HistoryStack();
    h.push(cvWithSummary("same"));
    h.push(cvWithSummary("same"));
    h.push(cvWithSummary("same"));
    expect(h.size).toBe(0);
    expect(h.canUndo()).toBe(false);
    h.push(cvWithSummary("different"));
    expect(h.size).toBe(1);
    expect(h.undo()?.summary).toBe("same");
  });

  it("clears the redo stack on a new push", () => {
    const h = new HistoryStack();
    h.push(cvWithSummary("one"));
    h.push(cvWithSummary("two"));
    expect(h.undo()?.summary).toBe("one");
    expect(h.canRedo()).toBe(true);
    h.push(cvWithSummary("three"));
    expect(h.canRedo()).toBe(false);
    expect(h.redo()).toBeNull();
    expect(h.undo()?.summary).toBe("one");
  });

  it("deep-copies on push, so later mutations cannot rewrite history", () => {
    const h = new HistoryStack();
    const cv = cvWithSummary("original");
    h.push(cv);
    cv.summary = "mutated after push";
    cv.skills.push("new skill");
    h.push(cvWithSummary("next"));
    const undone = h.undo();
    expect(undone?.summary).toBe("original");
    expect(undone?.skills).toEqual([]);
  });

  it("deep-copies on undo/redo, so the caller cannot mutate the stack", () => {
    const h = new HistoryStack();
    h.push(cvWithSummary("one"));
    h.push(cvWithSummary("two"));
    const undone = h.undo();
    expect(undone?.summary).toBe("one");
    if (undone) undone.summary = "tampered";
    expect(h.redo()?.summary).toBe("two");
    expect(h.undo()?.summary).toBe("one");
  });

  it("clear() empties everything", () => {
    const h = new HistoryStack();
    h.push(cvWithSummary("one"));
    h.push(cvWithSummary("two"));
    h.clear();
    expect(h.canUndo()).toBe(false);
    expect(h.canRedo()).toBe(false);
    expect(h.size).toBe(0);
  });
});
