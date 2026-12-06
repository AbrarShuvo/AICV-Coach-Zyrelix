import { describe, expect, it } from "vitest";
import { isCvEmpty, emptyCv, emptyExperience } from "../cv/types";

describe("isCvEmpty", () => {
  it("is true for a new CV and false once anything is entered", () => {
    expect(isCvEmpty(emptyCv())).toBe(true);
    const a = emptyCv();
    a.profile.fullName = "A B";
    expect(isCvEmpty(a)).toBe(false);
    const b = emptyCv();
    b.experience.push(emptyExperience());
    expect(isCvEmpty(b)).toBe(false);
    const c = emptyCv();
    c.skills = ["SQL"];
    expect(isCvEmpty(c)).toBe(false);
  });
});

import { pillState } from "./status-pill";

describe("pillState (honest status copy)", () => {
  it("says AI sends redacted text and that local checks send nothing", () => {
    const st = pillState(false);
    expect(st.label).toBe("AI sends redacted text");
    expect(st.body).toMatch(/OpenRouter/);
    expect(st.body).toMatch(/best-effort/);
    expect(st.body).not.toMatch(/on-device|Nano|your device/i);
  });

  it("labels demo mode as such", () => {
    expect(pillState(true).label).toBe("Demo mode");
  });
});
