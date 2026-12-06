import { describe, expect, it } from "vitest";
import { redact, restore } from "./redactor";
import { SAMPLE_PROFILE } from "../data/sample-cv";

describe("redact", () => {
  it("removes exact profile values and name parts", () => {
    const input = "Jordan Rivera (jordan.rivera@example.com, +1 555 010 4477) built dashboards. Contact Rivera.";
    const { text, removed } = redact(input, SAMPLE_PROFILE);
    expect(text).not.toMatch(/Jordan|Rivera|example\.com|555/);
    expect(removed).toEqual(expect.arrayContaining(["name", "email", "phone"]));
  });

  it("catches emails, links and phones the profile does not list", () => {
    const { text } = redact("Mail sam@other.org or visit https://sam.dev/me or call 0812 3456 7890", SAMPLE_PROFILE);
    expect(text).not.toMatch(/sam@other\.org|sam\.dev|3456/);
  });

  it("does not treat date ranges as phone numbers", () => {
    const { text } = redact("Analyst, 2021 - 2023, improved reports", SAMPLE_PROFILE);
    expect(text).toContain("2021 - 2023");
  });

  it("restores original values in the reply", () => {
    const { text, map } = redact("Email jordan.rivera@example.com about the report", SAMPLE_PROFILE);
    expect(restore(`Wrote to ${text.match(/\[EMAIL\]/)?.[0]}`, map)).toBe("Wrote to jordan.rivera@example.com");
  });

  it("leaves text without personal details unchanged", () => {
    const { text, removed } = redact("Improved report turnaround by automating Excel steps", SAMPLE_PROFILE);
    expect(text).toBe("Improved report turnaround by automating Excel steps");
    expect(removed).toEqual([]);
  });
});
