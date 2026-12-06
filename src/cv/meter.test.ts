import { describe, expect, it } from "vitest";
import { meterBadge, meterForCv, scoreBullet } from "./meter";
import { sampleCv } from "./sample";

describe("scoreBullet", () => {
  it("scores a verb + result + sane length as Strong", () => {
    expect(scoreBullet("Built a dashboard that cut reporting time by 30%")).toEqual({
      level: "Strong",
      tip: "Strong bullet. Clear action and result.",
    });
  });

  it("counts the [metric] placeholder as a result", () => {
    expect(scoreBullet("Cut onboarding time to [metric]").level).toBe("Strong");
  });

  it("scores a number-only result with a verb as Strong", () => {
    expect(scoreBullet("Led a team of 5 engineers").level).toBe("Strong");
  });

  it("scores a passive bullet with no result as Weak and asks for a verb first", () => {
    const r = scoreBullet("was responsible for making reports for the sales team every week");
    expect(r.level).toBe("Weak");
    expect(r.tip).toBe("Start with an action verb");
  });

  it("scores a verb with no result as Weak and asks for a result", () => {
    const r = scoreBullet("Built a dashboard");
    expect(r.level).toBe("Weak");
    expect(r.tip).toBe("Add a result or [metric]");
  });

  it("scores a verb + result that is too long as OK and asks to shorten", () => {
    const long = `Led the migration of the legacy reporting pipeline to a new platform, coordinating 5 engineers across 2 teams, rewriting dozens of queries, and documenting every step so the whole company could keep shipping reports without interruption during the changeover period`;
    const r = scoreBullet(long);
    expect(r.level).toBe("OK");
    expect(r.tip).toBe("Shorten this bullet");
  });

  it("scores a very short bullet as Weak", () => {
    expect(scoreBullet("Helped customers").level).toBe("Weak");
  });

  it("scores an empty bullet as Weak", () => {
    expect(scoreBullet("").level).toBe("Weak");
    expect(scoreBullet("   ").tip).toBe("Start with an action verb");
  });

  it("accepts a leading bullet marker before the verb", () => {
    expect(scoreBullet("• Built a tool that saved 4 hours a week").level).toBe("Strong");
  });
});

describe("meterForCv", () => {
  it("scores every bullet in the sample CV, keyed by section/item/bullet", () => {
    const m = meterForCv(sampleCv());
    // Sample CV: 3 + 1 experience bullets, 1 project bullet.
    expect(Object.keys(m).sort()).toEqual([
      "experience:0:0",
      "experience:0:1",
      "experience:0:2",
      "experience:1:0",
      "projects:0:0",
    ]);
    expect(m["experience:0:0"]?.level).toBe("Weak");
    expect(m["experience:0:0"]?.text).toBe("was responsible for making reports for the sales team every week");
  });

  it("includes volunteering and custom-section lines", () => {
    const cv = sampleCv();
    cv.volunteering = [{ id: "v1", role: "Mentor", org: "Club", start: "", end: "", bullets: ["Ran weekly workshops for 20 students"] }];
    cv.customSections = [{ id: "c1", title: "Notes", lines: ["Won a hackathon"] }];
    const m = meterForCv(cv);
    expect(m["volunteering:0:0"]?.level).toBe("Strong");
    expect(m["custom:0:0"]?.section).toBe("custom");
  });

  it("returns an empty map for an empty CV", () => {
    const cv = sampleCv();
    cv.experience = [];
    cv.projects = [];
    expect(meterForCv(cv)).toEqual({});
  });
});

describe("meterBadge", () => {
  // Vitest runs in node here, so DOM tests only run where document exists.
  it.skipIf(typeof document === "undefined")("renders the level as text with the tip as title", () => {
    const badge = meterBadge({ level: "Strong", tip: "Strong bullet. Clear action and result." });
    expect(badge.textContent).toBe("Strong");
    expect(badge.className).toContain("meter-strong");
    expect(badge.title).toBe("Strong bullet. Clear action and result.");
    expect(badge.innerHTML).toBe("Strong");
  });
});
