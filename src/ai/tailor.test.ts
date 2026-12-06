import { describe, expect, it } from "vitest";
import {
  buildKeywordFitInput,
  collectBullets,
  cvHasKeyword,
  extractKeywords,
  findSourceBullet,
  keywordCoverage,
  parseKeywordFit,
  parseTailorReply,
  reconcileKeywords,
  replaceBulletInCv,
  STOPWORDS,
  stem,
} from "./tailor";
import { cvToPlainText } from "../cv/text";
import { sampleCv } from "../cv/sample";

const JD = `We are hiring a Data Analyst. You will build dashboards in Tableau, write SQL every day and
present data analysis to stakeholders. Strong SQL and Tableau skills are required. Experience with Python is a plus.
You will own stakeholder reporting and data analysis projects.`;

describe("extractKeywords", () => {
  it("finds repeated skills and phrases and ignores filler words", () => {
    const k = extractKeywords(JD);
    expect(k).toEqual(expect.arrayContaining(["sql", "tableau", "data analysis"]));
    expect(k).not.toContain("experience");
    expect(k).not.toContain("required");
    expect(k).not.toContain("the");
  });

  it("drops generic job-post words but keeps real skills", () => {
    const jd = `We need someone comfortable building dashboards. You will prepare weekly reports, building dashboards in Tableau
and prepare weekly reports with SQL. Strong SQL and Tableau required. Someone comfortable with SQL will need to prepare weekly reports.`;
    const k = extractKeywords(jd);
    for (const bad of ["someone", "comfortable", "building", "prepare", "weekly", "strong", "required", "need", "will"]) {
      expect(k.join(" ").split(" ")).not.toContain(bad);
    }
    expect(k).toEqual(expect.arrayContaining(["sql", "tableau", "dashboards"]));
  });

  it("is deterministic", () => {
    expect(extractKeywords(JD)).toEqual(extractKeywords(JD));
  });

  it("keeps known tools even when mentioned once", () => {
    expect(extractKeywords(JD)).toContain("python");
  });

  it("returns nothing for empty input and caps the list", () => {
    expect(extractKeywords("   ")).toEqual([]);
    expect(extractKeywords(JD, 3)).toHaveLength(3);
  });

  it("falls back to single words for a short post", () => {
    const k = extractKeywords("Looking for a barista with latte art skills");
    expect(k).toEqual(expect.arrayContaining(["barista", "latte", "art"]));
  });
});

describe("keywordCoverage", () => {
  const cv = "Built dashboards in Tableau. Wrote SQL queries. Data analysis for the sales team.";

  it("splits matched and missing and computes the percentage", () => {
    const c = keywordCoverage(cv, ["sql", "tableau", "python", "data analysis"]);
    expect(c.matched).toEqual(["sql", "tableau", "data analysis"]);
    expect(c.missing).toEqual(["python"]);
    expect(c.score).toBe(75);
  });

  it("matches simple plurals", () => {
    expect(cvHasKeyword(cv, "dashboard")).toBe(true);
    expect(stem("analyses")).toBe("analyse");
    expect(stem("policies")).toBe("policy");
  });

  it("matches whole words only", () => {
    expect(cvHasKeyword("I use JavaScript", "java")).toBe(false);
    expect(cvHasKeyword("I use C++ daily", "c++")).toBe(true);
  });

  it("gives no score when there are no keywords", () => {
    expect(keywordCoverage(cv, []).score).toBeUndefined();
  });

  it("scores 0 when nothing matches and 100 when everything does", () => {
    expect(keywordCoverage("nothing here", ["sql"]).score).toBe(0);
    expect(keywordCoverage("sql", ["sql"]).score).toBe(100);
  });
});

describe("parseTailorReply", () => {
  it("parses keywords and dash suggestions", () => {
    const r = parseTailorReply("KEYWORDS: stakeholder reporting, dashboards, SQL\nSUGGESTIONS:\n- Mention reporting tools.\n- Move projects up.");
    expect(r.keywords).toEqual(["stakeholder reporting", "dashboards", "SQL"]);
    expect(r.suggestions).toEqual(["Mention reporting tools.", "Move projects up."]);
  });

  it("tolerates bold labels and other bullet styles", () => {
    const r = parseTailorReply("**KEYWORDS:** a, b\n**SUGGESTIONS:**\n* one\n• two");
    expect(r.keywords).toEqual(["a", "b"]);
    expect(r.suggestions).toEqual(["one", "two"]);
  });

  it("drops suggestions that tell the user to claim or invent experience", () => {
    const r = parseTailorReply("KEYWORDS: x\nSUGGESTIONS:\n- Claim you led a team of 10.\n- Reorder your skills.");
    expect(r.suggestions).toEqual(["Reorder your skills."]);
  });

  it("caps lengths and ignores garbage", () => {
    const many = Array.from({ length: 12 }, (_, i) => `k${i}`).join(", ");
    expect(parseTailorReply(`KEYWORDS: ${many}`).keywords).toHaveLength(8);
    expect(parseTailorReply("nothing useful")).toEqual({ keywords: [], suggestions: [] });
  });
});

describe("reconcileKeywords", () => {
  it("removes keywords the CV already contains", () => {
    expect(reconcileKeywords("I know SQL well", ["SQL", "Tableau"])).toEqual(["Tableau"]);
  });
});

describe("STOPWORDS", () => {
  it("lists the common words that never count as keywords", () => {
    for (const w of ["the", "and", "with", "for", "you", "will", "our", "please", "thank"]) {
      expect(STOPWORDS).toContain(w);
    }
  });

  it("keeps junk words out of the keyword score", () => {
    const jd = `Our team will work with you and for you. The team will help you with our work, and you will join our team.
      We need SQL and Tableau. Strong SQL and Tableau skills. You will build dashboards with SQL and Tableau every day.`;
    const k = extractKeywords(jd);
    for (const bad of ["the", "and", "with", "for", "you", "will", "our", "team", "please"]) {
      expect(k).not.toContain(bad);
    }
    expect(k).toEqual(expect.arrayContaining(["sql", "tableau"]));
  });
});

describe("buildKeywordFitInput", () => {
  it("packs the keyword and the existing bullets with the honesty instruction", () => {
    const input = buildKeywordFitInput("Tableau", ["Built dashboards.", "Wrote SQL queries."]);
    expect(input).toContain("KEYWORD: Tableau");
    expect(input).toContain("- Built dashboards.");
    expect(input).toContain("- Wrote SQL queries.");
    expect(input).toContain("NO FIT");
    expect(input).toContain("SOURCE:");
    expect(input).toContain("REWORDED:");
  });
});

describe("parseKeywordFit", () => {
  const bullets = ["Built dashboards in Tableau for the sales team.", "Wrote SQL queries for weekly reports."];

  it("accepts a reply that quotes a real bullet and rewords it with the keyword", () => {
    const reply = "KEYWORDS: stakeholder reporting\nSUGGESTIONS:\n- SOURCE: Wrote SQL queries for weekly reports.\n- REWORDED: Wrote SQL queries for weekly stakeholder reporting.";
    const fit = parseKeywordFit(reply, "stakeholder reporting", bullets);
    expect(fit.fit).toBe(true);
    if (fit.fit) {
      expect(fit.sourceBullet).toBe("Wrote SQL queries for weekly reports.");
      expect(fit.suggestion).toContain("stakeholder reporting");
    }
  });

  it("says no honest fit when the model answers NO FIT", () => {
    const fit = parseKeywordFit("NO FIT", "kubernetes", bullets);
    expect(fit).toEqual({ fit: false, keyword: "kubernetes", reason: "No honest fit in your current bullets. Don't add it" });
  });

  it("says no honest fit for a generic reply that names no existing bullet", () => {
    // This is what the demo mock backend returns for the tailor task.
    const fit = parseKeywordFit(
      "KEYWORDS: stakeholder reporting, dashboards, SQL\nSUGGESTIONS:\n- Mention reporting tools you already use in your experience bullets.\n- Move your most relevant project higher up.",
      "stakeholder reporting",
      bullets,
    );
    expect(fit.fit).toBe(false);
    if (!fit.fit) expect(fit.reason).toBe("No honest fit in your current bullets. Don't add it");
  });

  it("says no honest fit when the quoted bullet is not in the CV", () => {
    const reply = "KEYWORDS: python\nSUGGESTIONS:\n- SOURCE: Automated pipelines in Python daily.\n- REWORDED: Automated pipelines in Python daily for reports.";
    expect(parseKeywordFit(reply, "python", bullets).fit).toBe(false);
  });

  it("says no honest fit when the rewording does not mention the keyword", () => {
    const reply = "KEYWORDS: python\nSUGGESTIONS:\n- SOURCE: Wrote SQL queries for weekly reports.\n- REWORDED: Wrote SQL queries for weekly reports on time.";
    expect(parseKeywordFit(reply, "python", bullets).fit).toBe(false);
  });
});

describe("findSourceBullet", () => {
  it("matches a verbatim quote and a near-quote, and nothing else", () => {
    const bullets = ["Built dashboards in Tableau for the sales team.", "Wrote SQL queries for weekly reports."];
    expect(findSourceBullet("As in 'Built dashboards in Tableau for the sales team', say more.", bullets)).toBe(bullets[0]);
    expect(findSourceBullet("Reword 'built dashboards in Tableau for the sales team every week' to add reporting.", bullets)).toBe(bullets[0]);
    expect(findSourceBullet("Mention reporting tools you already use.", bullets)).toBeNull();
  });
});

describe("collectBullets and replaceBulletInCv", () => {
  it("collects bullets from experience and projects", () => {
    const bullets = collectBullets(sampleCv());
    expect(bullets).toContain("was responsible for making reports for the sales team every week");
    expect(bullets).toContain("made a dashboard to show bike usage by day");
  });

  it("replaces a bullet in place and reports when it is missing", () => {
    const cv = sampleCv();
    expect(replaceBulletInCv(cv, "made a dashboard to show bike usage by day", "Built a Tableau dashboard to show bike usage by day")).toBe(true);
    expect(cv.projects[0]?.bullets).toEqual(["Built a Tableau dashboard to show bike usage by day"]);
    expect(replaceBulletInCv(cv, "not a real bullet", "x")).toBe(false);
  });

  it("recomputes the match score before and after an accepted change", () => {
    const cv = sampleCv();
    const keywords = ["tableau", "sql", "python"];
    const before = keywordCoverage(cvToPlainText(cv), keywords);
    expect(before.score).toBe(67);
    replaceBulletInCv(cv, "made a dashboard to show bike usage by day", "Built a Tableau dashboard to show bike usage by day");
    const after = keywordCoverage(cvToPlainText(cv), keywords);
    expect(after.score).toBe(100);
    expect(after.matched).toContain("tableau");
    expect(before.score).toBeLessThan(after.score ?? 0);
  });
});
