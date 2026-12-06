import { describe, expect, it } from "vitest";
import { verify } from "./verifier";
import { mockBackend } from "./mock";

describe("verifier: portfolio tasks", () => {
  it("accepts an honest hero line built only from the input", () => {
    const v = verify("portfolio_hero", "Name: Jordan Rivera\nSkills: Python, SQL", "Data analyst who turns messy data into clear decisions.");
    expect(v.ok).toBe(true);
  });

  it("rejects a hero line that invents a number", () => {
    const v = verify("portfolio_hero", "Name: Jordan Rivera\nSkills: Python", "I grew revenue by 40% with Python.");
    expect(v.ok).toBe(false);
    expect(v.reasons.join(" ")).toContain("40");
  });

  it("rejects a case study that invents an employer", () => {
    const v = verify(
      "portfolio_case_study",
      "Title: Dashboard\nSummary: Bike dashboard\nStack: Python",
      "Problem\nThe team at Acme Corp wasted Mondays.\nWhat I built\nA Python dashboard.\nResult\nSaved time by [metric].",
    );
    expect(v.ok).toBe(false);
  });

  it("accepts a case study with the three headings and a [metric] placeholder", () => {
    const v = verify(
      "portfolio_case_study",
      "Title: Dashboard\nSummary: Bike dashboard\nStack: Python",
      "Problem\nThe team wasted Mondays.\nWhat I built\nA Python dashboard.\nResult\nSaved time by [metric].",
    );
    expect(v.ok).toBe(true);
  });

  it("rejects a case study missing the Result heading", () => {
    const v = verify("portfolio_case_study", "Title: Dashboard", "Problem\nSomething.\nWhat I built\nSomething.");
    expect(v.ok).toBe(false);
  });

  it("accepts an ordering that only reorders the given titles", () => {
    const input = "- Alpha — First\n- Beta — Second\n--- JOB ---\nPython developer";
    expect(verify("portfolio_order", input, "Beta\nAlpha").ok).toBe(true);
  });

  it("rejects an ordering that renames or drops a project", () => {
    const input = "- Alpha — First\n- Beta — Second\n--- JOB ---\nPython developer";
    expect(verify("portfolio_order", input, "Beta\nGamma").ok).toBe(false);
    expect(verify("portfolio_order", input, "Beta").ok).toBe(false);
  });

  it("rejects a bio that adds a tool not in the portfolio", () => {
    const v = verify("portfolio_bio", "Bio: Data analyst who uses Python.", "Data analyst who uses Python and Kubernetes daily.");
    expect(v.ok).toBe(false);
  });
});

describe("mock backend: portfolio tasks", () => {
  it("answers all four portfolio tasks without inventing facts", async () => {
    const hero = await mockBackend("portfolio_hero", "Name: Jordan Rivera\nSkills: Python, SQL");
    expect(hero.length).toBeGreaterThan(0);
    expect(hero.length).toBeLessThanOrEqual(90);
    expect(verify("portfolio_hero", "Name: Jordan Rivera\nSkills: Python, SQL", hero).ok).toBe(true);

    const bio = await mockBackend("portfolio_bio", "I am a data analyst. I use Python every day. I like clear reports.");
    expect(verify("portfolio_bio", "I am a data analyst. I use Python every day. I like clear reports.", bio).ok).toBe(true);

    const cs = await mockBackend("portfolio_case_study", "Title: Dashboard\nSummary: Bike dashboard");
    expect(verify("portfolio_case_study", "Title: Dashboard\nSummary: Bike dashboard", cs).ok).toBe(true);

    const order = await mockBackend("portfolio_order", "- Alpha — First\n- Beta — Second\n--- JOB ---\nPython developer");
    expect(order).toBe("Alpha\nBeta");
  }, 10000);
});
