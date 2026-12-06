import { describe, expect, it } from "vitest";
import { entryTitle, sectionComplete } from "./progress";
import { sampleCv } from "./sample";
import { emptyCv, emptyExperience } from "./types";
import { chooseInitialView, hashFor } from "../ui/route-state";

describe("sectionComplete", () => {
  it("is false for every section of an empty CV", () => {
    const cv = emptyCv();
    for (const k of ["profile", "summary", "experience", "education", "projects", "skills"] as const) expect(sectionComplete(cv, k)).toBe(false);
  });

  it("needs a bullet for experience and name plus email for profile", () => {
    const cv = emptyCv();
    cv.experience.push({ ...emptyExperience(), role: "Analyst" });
    expect(sectionComplete(cv, "experience")).toBe(false);
    cv.experience[0]!.bullets = ["Built reports"];
    expect(sectionComplete(cv, "experience")).toBe(true);
    cv.profile.fullName = "A B";
    expect(sectionComplete(cv, "profile")).toBe(false);
    cv.profile.email = "a@b.co";
    expect(sectionComplete(cv, "profile")).toBe(true);
  });

  it("marks the sample CV complete, summary included", () => {
    const cv = sampleCv();
    expect(sectionComplete(cv, "profile")).toBe(true);
    expect(sectionComplete(cv, "experience")).toBe(true);
    expect(sectionComplete(cv, "summary")).toBe(true);
  });
});

describe("entryTitle", () => {
  it("reads Role at Company, dates", () => {
    expect(entryTitle({ role: "Analyst", company: "Acme", start: "2023", end: "Present" }, "New")).toBe("Analyst at Acme, 2023 - Present");
    expect(entryTitle({ role: "Analyst" }, "New")).toBe("Analyst");
    expect(entryTitle({}, "New role")).toBe("New role");
  });
});

describe("chooseInitialView", () => {
  it("sends returning visitors with a saved CV to the editor", () => {
    expect(chooseInitialView("", true)).toBe("editor");
    expect(chooseInitialView("", false)).toBe("landing");
  });

  it("lets an explicit hash win", () => {
    expect(chooseInitialView("#/", true)).toBe("landing");
    expect(chooseInitialView("#/editor", false)).toBe("editor");
    expect(hashFor("editor")).toBe("#/editor");
    expect(hashFor("landing")).toBe("#/");
  });
});
