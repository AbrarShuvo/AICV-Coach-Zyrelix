import { describe, expect, it } from "vitest";
import { diffChips, highlightPlaceholders, receiptFor } from "./present";

describe("receiptFor", () => {
  it("states that text was sent to the AI, with size and what was removed", () => {
    const r = receiptFor({ sentToCloud: "Bullet: [NAME] did x", removed: ["name", "email"] });
    expect(r.tone).toBe("cloud");
    expect(r.text).toMatch(/Sent to AI/);
    expect(r.text).toMatch(/name and email removed first/);
    expect(r.text).toMatch(/\d+ bytes/);
    expect(r.text).not.toMatch(/device/);
  });

  it("is honest when nothing could be removed", () => {
    expect(receiptFor({ sentToCloud: "x", removed: [] }).text).toMatch(/no personal details found to remove/);
  });

  it("says nothing was sent in demo mode", () => {
    const r = receiptFor({ sentToCloud: "", removed: [], demo: true });
    expect(r.tone).toBe("neutral");
    expect(r.text).toMatch(/Nothing was sent/);
  });
});

describe("diffChips", () => {
  it("shows the metric placeholder chip as needing attention", () => {
    const chips = diffChips("worked on weekly reports for sales", "Produced weekly sales reports, improving results by [metric]");
    const labels = chips.map((c) => c.label);
    expect(labels).toContain("+ metric placeholder");
    expect(labels).toContain("- weak opener");
    expect(chips.find((c) => c.label === "+ metric placeholder")?.tone).toBe("warn");
  });

  it("caps at three chips and handles empty output", () => {
    expect(diffChips("helped with x", "Produced x, improving results by [metric]").length).toBeLessThanOrEqual(3);
    expect(diffChips("a", "")).toEqual([]);
  });

  it("does not claim a metric placeholder that was not added", () => {
    expect(diffChips("Built reports", "Built weekly reports").map((c) => c.label)).not.toContain("+ metric placeholder");
  });
});

describe("highlightPlaceholders", () => {
  it("splits out redaction placeholders", () => {
    expect(highlightPlaceholders("Hi [NAME], mail [EMAIL_2] now")).toEqual([
      { text: "Hi ", placeholder: false },
      { text: "[NAME]", placeholder: true },
      { text: ", mail ", placeholder: false },
      { text: "[EMAIL_2]", placeholder: true },
      { text: " now", placeholder: false },
    ]);
  });

  it("leaves [metric] and plain text alone", () => {
    expect(highlightPlaceholders("by [metric]")).toEqual([{ text: "by [metric]", placeholder: false }]);
    expect(highlightPlaceholders("")).toEqual([]);
  });
});

describe("demo mode receipts", () => {
  it("never claims the device or the cloud when the fake AI answered", () => {
    const r = receiptFor({ sentToCloud: "", removed: [], demo: true });
    expect(r.tone).toBe("neutral");
    expect(r.label).toBe("Demo AI");
    expect(r.text).not.toMatch(/Sent to AI/);
    expect(r.text).toMatch(/Nothing was sent anywhere/);
  });
});
