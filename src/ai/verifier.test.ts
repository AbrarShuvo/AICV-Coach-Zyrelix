import { describe, expect, it } from "vitest";
import { verify } from "./verifier";

const original = "was responsible for making reports for the sales team every week";

const coverOriginal = (cv: string, job: string): string => `TONE: plain\nLENGTH: short\n--- CV ---\n${cv}\n--- JOB ---\n${job}`;

const COVER_CV =
  "Jordan Rivera\nEXPERIENCE\nData Analyst at Northwind Traders\n- Built dashboards in Tableau.\n- Wrote SQL queries for weekly reports.\nSKILLS\nSQL, Tableau";
const COVER_JOB = "Data Analyst at Northwind Traders. We need SQL and Tableau. Build dashboards for stakeholders.";

const cleanLetter =
  "Dear Hiring Manager,\n\nI am applying for the Data Analyst role at Northwind Traders. In my work I built dashboards in Tableau and wrote SQL queries for weekly reports.\n\nKind regards,\nJordan Rivera";

describe("verify", () => {
  it("accepts a clean rewrite", () => {
    expect(verify("improve", original, "Produced weekly sales reports for the sales team").ok).toBe(true);
  });

  it("allows the [metric] placeholder", () => {
    expect(verify("improve", original, "Produced weekly sales reports, improving [metric]").ok).toBe(true);
  });

  it("rejects an invented number", () => {
    const v = verify("improve", original, "Produced weekly sales reports, saving 40% of time");
    expect(v.ok).toBe(false);
    expect(v.reasons[0]).toMatch(/number/);
  });

  it("rejects an invented tool", () => {
    const v = verify("improve", original, "Automated weekly sales reports using Python");
    expect(v.ok).toBe(false);
  });

  it("rejects a weak opener", () => {
    expect(verify("improve", original, "Responsible for weekly sales reports").ok).toBe(false);
  });

  it("rejects chatty or formatted answers", () => {
    expect(verify("improve", original, "Here is the improved bullet: Produced reports").ok).toBe(false);
    expect(verify("improve", original, "- Produced weekly sales reports").ok).toBe(false);
  });

  it("rejects wildly different length", () => {
    expect(verify("improve", original, "Led " + "reporting ".repeat(40)).ok).toBe(false);
  });

  it("rejects an empty answer", () => {
    expect(verify("improve", original, "   ").ok).toBe(false);
  });
});

describe("verify cover_letter", () => {
  const cover = (letter: string): ReturnType<typeof verify> => verify("cover_letter", coverOriginal(COVER_CV, COVER_JOB), letter);

  it("accepts a clean letter that only uses the CV and the job post", () => {
    expect(cover(cleanLetter).ok).toBe(true);
  });

  it("accepts the 'Dear Hiring Manager' greeting and a role title from the job post", () => {
    expect(cover("Dear Hiring Manager,\n\nI am applying for the Data Analyst role.").ok).toBe(true);
  });

  it("accepts an employer named in the job post", () => {
    const jobNamesAcme = "Acme Corp is hiring a Data Analyst. We need SQL and Tableau.";
    const v = verify("cover_letter", coverOriginal(COVER_CV, jobNamesAcme), "Dear Hiring Manager,\n\nI would love to join Acme Corp as a Data Analyst.");
    expect(v.ok).toBe(true);
  });

  it("rejects an invented employer", () => {
    const v = cover("Dear Hiring Manager,\n\nAt Acme Corp I led reporting for the sales team.");
    expect(v.ok).toBe(false);
    expect(v.reasons.join(" ")).toMatch(/employer/);
  });

  it("rejects an invented number or percent", () => {
    const v = cover(`${cleanLetter}\n\nI increased reporting speed by 40%.`);
    expect(v.ok).toBe(false);
    expect(v.reasons.join(" ")).toMatch(/number/);
  });

  it("rejects an invented tool", () => {
    const v = cover(`${cleanLetter}\n\nI automated the reports using Python.`);
    expect(v.ok).toBe(false);
    expect(v.reasons.join(" ")).toMatch(/tool/);
  });

  it("accepts a year that is not in the CV or job post (a date, not an invented result)", () => {
    expect(cover(`${cleanLetter}\n\nI have been working in data since 2023.`).ok).toBe(true);
  });

  it("rejects a chatty preamble in a letter too", () => {
    expect(cover("Here is a cover letter for you:\n\nDear Hiring Manager,").ok).toBe(false);
  });
});

describe("verify import", () => {
  const importOriginal = "Jordan Rivera\nSales Support Assistant, Northwind Demo Co. | Jun 2024 - Present\n- was responsible for making reports for the sales team every week";

  it("accepts a JSON restructuring of the same text, wrapper words included", () => {
    const reply = JSON.stringify({
      profile: { fullName: "Jordan Rivera", email: "", phone: "", links: [], address: "" },
      summary: "CV imported from the supplied text.",
      experience: [{ role: "Sales Support Assistant", company: "Northwind Demo Co.", location: "", start: "Jun 2024", end: "Present", bullets: ["was responsible for making reports for the sales team every week"] }],
      education: [],
      projects: [],
      skills: [],
      certifications: [],
      languages: [],
      volunteering: [],
      awards: [],
    });
    expect(verify("import", importOriginal, reply).ok).toBe(true);
  });

  it("still rejects an empty import reply", () => {
    expect(verify("import", importOriginal, "   ").ok).toBe(false);
  });
});

describe("verify cover_letter phrases", () => {
  it("does not flag 'My CV' as an invented employer", () => {
    const letter = "Dear Hiring Manager,\n\nI am applying for the role described in the job post. My CV shows experience relevant to the work, and I would welcome the chance to contribute to your team.\n\nThank you for considering my application.\n\nKind regards";
    expect(verify("cover_letter", coverOriginal(COVER_CV, COVER_JOB), letter).ok).toBe(true);
  });
});
