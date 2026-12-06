import { describe, expect, it } from "vitest";
import { cvToPortfolio, extractContacts, linkSlot, parseCaseStudy, portfolioAiText, portfolioCaseStudyInput, portfolioOrderInput } from "./map";
import { sampleCv } from "../cv/sample";
import { emptyPortfolio } from "./types";

describe("extractContacts", () => {
  it("finds email, phone and links in raw CV text", () => {
    const found = extractContacts("Jordan Rivera\njordan@example.com\n+1 555 010 4477\nSee linkedin.com/in/jordan-rivera-demo and github.com/jordan-rivera-demo");
    expect(found.email).toBe("jordan@example.com");
    expect(found.phone).toContain("555");
    expect(found.links).toContain("linkedin.com/in/jordan-rivera-demo");
    expect(found.links).toContain("github.com/jordan-rivera-demo");
  });

  it("ignores date ranges that look like phone numbers", () => {
    const found = extractContacts("Worked 2021 - 2023 at Example Co.");
    expect(found.phone).toBe("");
    expect(found.email).toBe("");
  });
});

describe("linkSlot", () => {
  it("sorts links into contact slots", () => {
    expect(linkSlot("https://www.linkedin.com/in/x")).toBe("linkedin");
    expect(linkSlot("github.com/x")).toBe("github");
    expect(linkSlot("https://x.com/x")).toBe("x");
    expect(linkSlot("https://contra.com/x")).toBe("contra");
    expect(linkSlot("https://example.com")).toBe("website");
    expect(linkSlot("not a link")).toBeNull();
  });
});

describe("cvToPortfolio", () => {
  it("maps the sample CV onto a portfolio", () => {
    const p = cvToPortfolio(sampleCv());
    expect(p.name).toBe("Jordan Rivera");
    expect(p.contact.email).toBe("jordan.rivera@example.com");
    expect(p.contact.linkedin).toContain("linkedin.com");
    expect(p.contact.github).toContain("github.com");
    expect(p.projects).toHaveLength(1);
    expect(p.projects[0]?.title).toBe("Campus Bike Share Dashboard");
    expect(p.experience).toHaveLength(2);
    expect(p.experience[0]?.achievements).toHaveLength(3);
    expect(p.skills[0]?.skills).toContain("Python");
    expect(p.education[0]?.school).toBe("Example State University");
  });

  it("keeps email and phone hidden by default", () => {
    const p = cvToPortfolio(sampleCv());
    expect(p.contact.showEmail).toBe(false);
    expect(p.contact.showPhone).toBe(false);
  });
});

describe("portfolioAiText", () => {
  it("never includes photo storage keys or image data", () => {
    const p = emptyPortfolio();
    p.name = "Jordan Rivera";
    p.bio = "Data analyst.";
    p.photoKey = "photo:profile:abc123";
    p.projects = [{ id: "1", title: "Dashboard", summary: "Bike dashboard", problem: "", built: "", stack: ["Python"], result: "", liveUrl: "", repoUrl: "", coverKey: "photo:cover:xyz", screenshotKeys: ["photo:screenshot:q"] }];
    const text = portfolioAiText(p);
    expect(text).not.toContain("photo:");
    expect(text).not.toContain("abc123");
    expect(text).not.toContain("data:image");
    expect(text).toContain("Dashboard");
    expect(text).toContain("Python");
  });
});

describe("portfolioOrderInput", () => {
  it("lists titles then the job post after the marker", () => {
    const p = emptyPortfolio();
    p.projects = [
      { id: "1", title: "Alpha", summary: "First", problem: "", built: "", stack: [], result: "", liveUrl: "", repoUrl: "", coverKey: "", screenshotKeys: [] },
      { id: "2", title: "Beta", summary: "Second", problem: "", built: "", stack: [], result: "", liveUrl: "", repoUrl: "", coverKey: "", screenshotKeys: [] },
    ];
    const input = portfolioOrderInput(p.projects, "We need a Python developer.");
    expect(input).toContain("- Alpha — First");
    expect(input).toContain("--- JOB ---");
    expect(input).toContain("We need a Python developer.");
  });
});

describe("parseCaseStudy", () => {
  it("splits a case-study reply back into project fields", () => {
    const parsed = parseCaseStudy("Problem\nThe team wasted Mondays.\nWhat I built\nA Python script.\nResult\nSaved a morning by [metric].");
    expect(parsed.problem).toContain("Mondays");
    expect(parsed.built).toContain("Python script");
    expect(parsed.result).toContain("[metric]");
  });
});

describe("portfolioCaseStudyInput", () => {
  it("includes only text fields, never photo keys", () => {
    const pr = { id: "1", title: "Dash", summary: "S", problem: "P", built: "B", stack: ["Python"], result: "R", liveUrl: "", repoUrl: "", coverKey: "photo:cover:secret", screenshotKeys: [] };
    expect(portfolioCaseStudyInput(pr)).not.toContain("photo:");
    expect(portfolioCaseStudyInput(pr)).toContain("Title: Dash");
  });
});
