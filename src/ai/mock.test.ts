import { describe, expect, it } from "vitest";
import { mockBackend } from "./mock";
import { buildKeywordFitInput, parseKeywordFit } from "./tailor";

describe("mockBackend keyword fit", () => {
  it("returns a structured fit the honest parser accepts", async () => {
    const bullets = ["was responsible for making reports for the sales team every week", "helped with customer questions on the helpdesk"];
    const reply = await mockBackend("tailor", buildKeywordFitInput("Tableau", bullets));
    const fit = parseKeywordFit(reply, "Tableau", bullets);
    expect(fit.fit).toBe(true);
    if (fit.fit) {
      expect(fit.sourceBullet).toBe(bullets[0]);
      expect(fit.suggestion).toContain("Tableau");
    }
  });

  it("answers NO FIT when the bullet already mentions the keyword", async () => {
    const bullets = ["worked on a project to clean data using Excel"];
    const reply = await mockBackend("tailor", buildKeywordFitInput("Excel", bullets));
    expect(parseKeywordFit(reply, "Excel", bullets).fit).toBe(false);
  });
});
