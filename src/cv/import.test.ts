import { describe, expect, it } from "vitest";
import { extractContacts, importJsonToCv, parseJsonResume, prepareImportText, summarizeImport } from "./import";

const CV_TEXT = `Jordan Rivera
Data Analyst · Berlin, Germany
jordan.rivera@example.com | +49 30 12345678 | linkedin.com/in/jordanrivera | github.com/jrivera

SUMMARY
Data analyst with 3 years of experience.

EXPERIENCE
Data Analyst, Northwind Demo Co., Berlin, Jun 2024 - Present
- Built weekly sales reports
- Cleaned data using SQL`;

describe("extractContacts", () => {
  it("finds name, email, international phone, links and location", () => {
    const c = extractContacts(CV_TEXT);
    expect(c.fullName).toBe("Jordan Rivera");
    expect(c.email).toBe("jordan.rivera@example.com");
    expect(c.phone).toBe("+49 30 12345678");
    expect(c.links).toEqual(["linkedin.com/in/jordanrivera", "github.com/jrivera"]);
    expect(c.address).toBe("Berlin, Germany");
  });

  it("handles no email and no phone", () => {
    const c = extractContacts("Alex Chen\nProduct Designer\n\nEXPERIENCE\nDesigner at Studio");
    expect(c.fullName).toBe("Alex Chen");
    expect(c.email).toBe("");
    expect(c.phone).toBe("");
  });

  it("does not mistake a date range for a phone number", () => {
    const c = extractContacts("Sam Lee\nAnalyst, 2021 - 2023\nsam@example.com");
    expect(c.phone).toBe("");
    expect(c.email).toBe("sam@example.com");
  });

  it("collects multiple links and strips trailing punctuation", () => {
    const c = extractContacts("Priya Nair\npriya@example.com, https://priya.dev, www.linkedin.com/in/priya, github.com/priya.");
    expect(c.links).toContain("https://priya.dev");
    expect(c.links).toContain("www.linkedin.com/in/priya");
    expect(c.links).toContain("github.com/priya");
  });

  it("handles a US phone with parentheses and dashes", () => {
    const c = extractContacts("Jamie Fox\n(415) 555-0132\njamie@example.com");
    expect(c.phone).toBe("(415) 555-0132");
  });

  it("does not take a section heading as the name", () => {
    const c = extractContacts("SUMMARY\nExperienced analyst\njordan@example.com");
    expect(c.fullName).toBe("");
  });
});

describe("prepareImportText", () => {
  it("removes contact lines and keeps the rest", () => {
    const contacts = extractContacts(CV_TEXT);
    const rest = prepareImportText(CV_TEXT, contacts);
    expect(rest).not.toMatch(/Jordan Rivera|jordan\.rivera@example\.com|49 30|linkedin|github|Berlin, Germany/);
    expect(rest).toContain("Data analyst with 3 years of experience");
    expect(rest).toContain("Built weekly sales reports");
  });

  it("removes a line that only shares the phone digits in another format", () => {
    const contacts = { fullName: "", email: "", phone: "+1 415 555 0132", links: [], address: "" };
    const rest = prepareImportText("Call me: 415-555-0132\nSkills: SQL", contacts);
    expect(rest).not.toContain("415-555-0132");
    expect(rest).toContain("Skills: SQL");
  });

  it("keeps everything when no contacts were found", () => {
    const rest = prepareImportText("Skills: SQL, Python", { fullName: "", email: "", phone: "", links: [], address: "" });
    expect(rest).toBe("Skills: SQL, Python");
  });
});

describe("parseJsonResume", () => {
  it("maps the JSON Resume schema onto CvData", () => {
    const cv = parseJsonResume({
      basics: {
        name: "Jordan Rivera",
        email: "jordan@example.com",
        phone: "+49 30 12345678",
        url: "https://jordan.dev",
        summary: "Data analyst.",
        location: { city: "Berlin", countryCode: "DE" },
        profiles: [{ network: "LinkedIn", url: "https://linkedin.com/in/jordanrivera" }],
      },
      work: [{ name: "Northwind", position: "Data Analyst", startDate: "2024-06", endDate: "", highlights: ["Built reports"], location: "Berlin" }],
      education: [{ institution: "Example State University", studyType: "BSc", area: "Data Science", startDate: "2022", endDate: "2026", courses: ["Statistics"] }],
      skills: [{ name: "SQL", keywords: ["Postgres", "MySQL"] }],
      projects: [{ name: "Bike Dashboard", url: "https://example.com", highlights: ["Made a dashboard"] }],
      awards: [{ title: "Best Analyst", awarder: "Northwind", date: "2024-12-01" }],
      certificates: [{ name: "Google Data Analytics", issuer: "Google", date: "2023" }],
      languages: [{ language: "English", fluency: "Native" }],
      volunteer: [{ organization: "Code Club", position: "Mentor", startDate: "2023", highlights: ["Taught Python"] }],
    });
    expect(cv).not.toBeNull();
    expect(cv?.profile.fullName).toBe("Jordan Rivera");
    expect(cv?.profile.links).toContain("https://jordan.dev");
    expect(cv?.profile.links).toContain("https://linkedin.com/in/jordanrivera");
    expect(cv?.profile.address).toBe("Berlin, DE");
    expect(cv?.summary).toBe("Data analyst.");
    expect(cv?.experience[0]).toMatchObject({ role: "Data Analyst", company: "Northwind", start: "2024-06", end: "Present" });
    expect(cv?.experience[0]?.bullets).toEqual(["Built reports"]);
    expect(cv?.education[0]).toMatchObject({ school: "Example State University", degree: "BSc Data Science", details: "Statistics" });
    expect(cv?.skills).toEqual(["SQL", "Postgres", "MySQL"]);
    expect(cv?.projects[0]).toMatchObject({ name: "Bike Dashboard", link: "https://example.com" });
    expect(cv?.awards[0]).toMatchObject({ title: "Best Analyst", issuer: "Northwind", year: "2024" });
    expect(cv?.certifications[0]).toMatchObject({ name: "Google Data Analytics", issuer: "Google", year: "2023" });
    expect(cv?.languages[0]).toMatchObject({ name: "English", level: "Native" });
    expect(cv?.volunteering[0]).toMatchObject({ role: "Mentor", org: "Code Club" });
    expect(cv?.order).toEqual(expect.arrayContaining(["summary", "experience"]));
  });

  it("returns null for non-objects and tolerates missing sections", () => {
    expect(parseJsonResume(null)).toBeNull();
    expect(parseJsonResume("nope")).toBeNull();
    expect(parseJsonResume([])).toBeNull();
    const cv = parseJsonResume({ basics: { name: "Alex" } });
    expect(cv?.profile.fullName).toBe("Alex");
    expect(cv?.experience).toEqual([]);
    expect(cv?.skills).toEqual([]);
  });

  it("drops fields with no CvData equivalent instead of guessing", () => {
    const cv = parseJsonResume({ basics: { name: "Alex" }, publications: [{ name: "A paper" }], interests: [{ name: "Chess" }] });
    expect(cv?.profile.fullName).toBe("Alex");
    expect(JSON.stringify(cv)).not.toContain("A paper");
  });
});

describe("importJsonToCv", () => {
  const reply = JSON.stringify({
    profile: { fullName: "Should Lose", email: "x@y.z", phone: "1", links: [], address: "" },
    summary: "Analyst.",
    experience: [{ role: "Analyst", company: "Northwind", location: "Berlin", start: "2024", end: "Present", bullets: ["Built reports"] }],
    skills: ["SQL", "Python"],
    education: [],
    projects: [],
    certifications: [],
    languages: [],
    volunteering: [],
    awards: [],
  });

  it("maps the AI import JSON onto CvData, preferring local contacts", () => {
    const contacts = { fullName: "Jordan Rivera", email: "jordan@example.com", phone: "+49 1", links: ["https://jordan.dev"], address: "Berlin" };
    const cv = importJsonToCv(reply, contacts);
    expect(cv?.profile.fullName).toBe("Jordan Rivera");
    expect(cv?.profile.email).toBe("jordan@example.com");
    expect(cv?.summary).toBe("Analyst.");
    expect(cv?.experience[0]).toMatchObject({ role: "Analyst", company: "Northwind", bullets: ["Built reports"] });
    expect(cv?.skills).toEqual(["SQL", "Python"]);
    expect(cv?.experience[0]?.id).toBeTruthy();
  });

  it("returns null for invalid JSON or non-object JSON", () => {
    expect(importJsonToCv("not json")).toBeNull();
    expect(importJsonToCv("[1,2]")).toBeNull();
    expect(importJsonToCv("")).toBeNull();
    expect(importJsonToCv("{\"summary\": \"ok\"}")).not.toBeNull();
  });

  it("drops unknown fields and wrong-typed values (a lone string coerces to a one-item list)", () => {
    const cv = importJsonToCv(JSON.stringify({ summary: 42, skills: "SQL", experience: [{ role: "Analyst", bullets: "not an array" }], surprise: true }));
    expect(cv?.summary).toBe("");
    expect(cv?.skills).toEqual(["SQL"]);
    expect(cv?.experience[0]?.bullets).toEqual(["not an array"]);
  });
});

describe("summarizeImport (review-screen rows)", () => {
  it("lists each non-empty section with a count and preview", () => {
    const cv = parseJsonResume({
      basics: { name: "Jordan Rivera", email: "jordan@example.com" },
      work: [{ name: "Northwind", position: "Analyst", startDate: "2024", highlights: ["Built reports"] }],
      skills: [{ name: "SQL" }],
    });
    const rows = summarizeImport(cv!);
    expect(rows.map((r) => r.section)).toEqual(["Profile", "Experience", "Skills"]);
    expect(rows.find((r) => r.section === "Experience")).toMatchObject({ count: 1 });
    expect(rows.find((r) => r.section === "Experience")?.preview).toContain("Northwind");
  });

  it("returns no rows for an empty CV", () => {
    const cv = parseJsonResume({});
    expect(summarizeImport(cv!)).toEqual([]);
  });
});
