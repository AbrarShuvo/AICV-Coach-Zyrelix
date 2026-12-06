import { describe, expect, it } from "vitest";
import { buildPrompt, isTask, TASKS } from "./prompts";
import { handleAi } from "./handler";

describe("portfolio server tasks", () => {
  it("accepts the four portfolio tasks and rejects anything else", () => {
    expect(TASKS).toContain("portfolio_hero");
    expect(TASKS).toContain("portfolio_bio");
    expect(TASKS).toContain("portfolio_case_study");
    expect(TASKS).toContain("portfolio_order");
    expect(isTask("portfolio_hero")).toBe(true);
    expect(isTask("portfolio_order")).toBe(true);
    expect(isTask("delete_everything")).toBe(false);
    expect(isTask("")).toBe(false);
  });

  it("builds server-side prompts that forbid invented facts", () => {
    for (const task of ["portfolio_hero", "portfolio_bio", "portfolio_case_study", "portfolio_order"] as const) {
      const prompt = buildPrompt(task, "Title: Dashboard");
      expect(prompt).toMatch(/only|never invent|exactly as written/i);
    }
    const cs = buildPrompt("portfolio_case_study", "Title: Dashboard");
    expect(cs).toContain("[metric]");
    expect(cs).toContain("Problem");
    expect(cs).toContain("What I built");
    expect(cs).toContain("Result");
  });

  it("serves a portfolio task through the handler with the same guards", async () => {
    const req = new Request("http://localhost/api/ai", {
      method: "POST",
      headers: { "content-type": "application/json", origin: "http://localhost", host: "localhost" },
      body: JSON.stringify({ task: "portfolio_hero", input: "Name: Jordan Rivera" }),
    });
    const res = await handleAi(req, {
      apiKey: "test-key",
      model: "test-model",
      production: false,
      allow: () => true,
      generate: async () => "Data analyst who turns messy data into clear decisions.",
    });
    expect(res.status).toBe(200);
    expect((await res.json() as { text: string }).text).toContain("Data analyst");
  });

  it("still rejects an unknown task at the handler", async () => {
    const req = new Request("http://localhost/api/ai", {
      method: "POST",
      headers: { "content-type": "application/json", origin: "http://localhost", host: "localhost" },
      body: JSON.stringify({ task: "portfolio_delete", input: "x" }),
    });
    const res = await handleAi(req, { apiKey: "k", model: "m", production: false, allow: () => true });
    expect(res.status).toBe(400);
  });
});
