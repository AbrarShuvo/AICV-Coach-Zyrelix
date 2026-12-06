import { describe, expect, it } from "vitest";
import { analyzeAts, findHeadings, findOddChars, hasColumnSigns, markOddChars } from "./ats";
import { itemsToLines } from "./pdf-text";
import type { PdfLine } from "./pdf-text";

const lines = (...texts: string[]): PdfLine[] => texts.map((text) => ({ text, maxGap: 0 }));
const GOOD = lines(
  "Jordan Rivera",
  "jordan.rivera@example.com  |  +1 555 010 2030  |  Springfield",
  "SUMMARY",
  "Data analyst who builds dashboards.",
  "EXPERIENCE",
  "Sales Support Assistant, Northwind Demo Co.  |  Jun 2023 - Present",
  "EDUCATION",
  "BSc Data Science, Example State University  |  2022 - 2026",
  "SKILLS",
  "Excel, SQL, Python",
);
const textOf = (ls: PdfLine[]): string => ls.map((l) => l.text).join("\n");
const byId = (r: ReturnType<typeof analyzeAts>, id: string) => r.checks.find((c) => c.id === id);

describe("analyzeAts", () => {
  it("passes a clean single-column CV", () => {
    const r = analyzeAts({ text: textOf(GOOD), lines: GOOD, pages: 1 });
    expect(r.checks.filter((c) => c.status === "warn")).toEqual([]);
    expect(r.passed).toBe(r.total);
  });

  it("warns about missing headings and says which", () => {
    const ls = lines("Jordan Rivera", "jordan@example.com", "EXPERIENCE", "Did things in 2023");
    const c = byId(analyzeAts({ text: textOf(ls), lines: ls, pages: 1 }), "headings");
    expect(c?.status).toBe("warn");
    expect(c?.detail).toMatch(/Education/);
    expect(c?.detail).toMatch(/Skills/);
  });

  it("accepts Projects instead of Experience", () => {
    const ls = lines("Jordan Rivera", "PROJECTS", "EDUCATION", "SKILLS");
    expect(byId(analyzeAts({ text: textOf(ls), lines: ls, pages: 1 }), "headings")?.status).toBe("pass");
  });

  it("warns when contact details are missing", () => {
    const ls = lines("Jordan Rivera", "Springfield");
    const r = analyzeAts({ text: textOf(ls), lines: ls, pages: 1 });
    expect(byId(r, "email")?.status).toBe("warn");
    expect(byId(r, "phone")?.status).toBe("warn");
  });

  it("warns when the first line is not a name", () => {
    const ls = lines("jordan@example.com", "Jordan Rivera");
    expect(byId(analyzeAts({ text: textOf(ls), lines: ls, pages: 1 }), "name")?.status).toBe("warn");
  });

  it("warns on odd characters and names their code points", () => {
    const ls = [...GOOD, { text: "Led a team 🚀 ★", maxGap: 0 }];
    const c = byId(analyzeAts({ text: textOf(ls), lines: ls, pages: 1 }), "chars");
    expect(c?.status).toBe("warn");
    expect(c?.detail).toMatch(/U\+/);
  });

  it("warns on wide gaps (columns) and on more than two pages", () => {
    const cols = GOOD.map((l, i) => (i === 3 ? { ...l, maxGap: 120 } : l));
    const r = analyzeAts({ text: textOf(cols), lines: cols, pages: 3 });
    expect(byId(r, "columns")?.status).toBe("warn");
    expect(byId(r, "length")?.status).toBe("warn");
  });

  it("warns when there is almost no text", () => {
    expect(byId(analyzeAts({ text: "Hi", lines: lines("Hi"), pages: 1 }), "text")?.status).toBe("warn");
  });
});

describe("helpers", () => {
  it("finds heading variants", () => {
    const h = findHeadings(lines("Work Experience", "Technical Skills:", "Education and Training", "Professional Summary"));
    expect([...h].sort()).toEqual(["education", "experience", "skills", "summary"]);
  });

  it("finds and marks odd characters but not normal punctuation", () => {
    expect(findOddChars("Plain text, with “quotes” — and • bullets.")).toEqual([]);
    expect(findOddChars("a�bﬁ")).toEqual(["�", "ﬁ"]);
    expect(markOddChars("ab�cd")).toEqual([
      { text: "ab", odd: false },
      { text: "�", odd: true },
      { text: "cd", odd: false },
    ]);
    expect(markOddChars("")).toEqual([]);
  });

  it("detects column signs from text too", () => {
    expect(hasColumnSigns(lines("a"), "left      right")).toBe(true);
    expect(hasColumnSigns(lines("a"), "left right")).toBe(false);
  });
});

describe("itemsToLines", () => {
  const item = (str: string, x: number, y: number, width = str.length * 5) => ({ str, transform: [1, 0, 0, 1, x, y], width });

  it("orders lines top to bottom and items left to right", () => {
    const out = itemsToLines([item("world", 60, 700), item("hello", 10, 700), item("first", 10, 760)]);
    expect(out.map((l) => l.text)).toEqual(["first", "hello world"]);
  });

  it("tolerates tiny baseline differences and ignores blank items", () => {
    const out = itemsToLines([item("a", 10, 700), item("b", 40, 701.5), item("  ", 80, 700)]);
    expect(out).toHaveLength(1);
    expect(out[0]?.text).toBe("a b");
  });

  it("reports the widest gap in a line", () => {
    const out = itemsToLines([item("left", 10, 700, 20), item("right", 300, 700, 25)]);
    expect(out[0]?.maxGap).toBe(270);
  });
});
