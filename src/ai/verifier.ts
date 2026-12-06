import type { TaskKind } from "./types";

export type Verdict = { ok: boolean; reasons: string[] };

const WEAK_OPENERS = new Set([
  "responsible", "helped", "worked", "was", "were", "i", "my", "the", "a", "an",
  "in", "for", "tasked", "duties", "assisted", "involved", "participated",
]);

const PREAMBLE = /^(here|sure|certainly|of course|improved|rewritten|revised|okay|ok)\b/i;

const TECH_TERMS = [
  "python", "java", "javascript", "typescript", "react", "node", "sql", "aws", "azure",
  "gcp", "docker", "kubernetes", "excel", "tableau", "power bi", "pandas", "numpy",
  "tensorflow", "pytorch", "go", "golang", "git", "linux", "figma", "salesforce",
];

const numbersIn = (s: string): string[] => s.match(/\d+(?:[.,]\d+)?/g) ?? [];

const capitalizedWords = (s: string): string[] => {
  const words = s.replace(/\[[^\]]*\]/g, " ").split(/\s+/).filter(Boolean);
  // The first word is capitalised by convention, so it is not evidence of a new name.
  return words.slice(1).map((w) => w.replace(/^[("'`]+|[.,;:!?)"'`]+$/g, "")).filter((w) => /^[A-Z][A-Za-z0-9+#.]*$/.test(w));
};

const hasTerm = (haystack: string, term: string): boolean =>
  new RegExp(`(^|[^a-z0-9])${term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^a-z0-9]|$)`, "i").test(haystack);

const isYear = (n: string): boolean => /^(19|20)\d{2}$/.test(n);

/** Splits a cover-letter input into its CV and job-post parts (falls back to the whole input as CV). */
const coverLetterSources = (original: string): { cv: string; job: string } => {
  const jobAt = original.indexOf("--- JOB ---");
  if (jobAt < 0) return { cv: original, job: "" };
  const cvAt = original.indexOf("--- CV ---");
  const cv = cvAt >= 0 && cvAt < jobAt ? original.slice(cvAt + "--- CV ---".length, jobAt) : original.slice(0, jobAt);
  return { cv, job: original.slice(jobAt + "--- JOB ---".length) };
};

/** Greetings and sign-offs that look like names but are not employers. */
const LETTER_PHRASES = new Set([
  "hiring manager", "hiring team", "recruitment team", "recruiting team", "talent team",
  "kind regards", "best regards", "warm regards", "sincerely", "yours sincerely", "yours faithfully", "thank you",
  // "My CV shows…" is how a letter refers to the attachment, not an employer.
  "my cv", "my resume", "my résumé",
]);

/** A single capitalised word after "at / with / from / join" that is not in the CV or job post, e.g. "worked at Acme". */
const employerAfterPreposition = (out: string, haystack: string): string | null => {
  const re = /\b(?:at|with|from|join|joined|joining)\s+([A-Z][A-Za-z0-9&+#.]*)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(out))) {
    const word = (m[1] ?? "").replace(/[.,;:!?]+$/, "");
    if (!word || word.length < 2) continue;
    if (TECH_TERMS.some((t) => t.toLowerCase() === word.toLowerCase())) continue;
    if (LETTER_PHRASES.has(word.toLowerCase())) continue;
    if (hasTerm(haystack, word)) continue;
    return word;
  }
  return null;
};

/** A capitalised name (one word after a preposition, or several words in a row) that appears in neither the CV nor the job post. */
const inventedEmployer = (out: string, haystack: string): string | null => {
  // No "." inside a word ("Traders. In" must not read as one name) and no line
  // breaks inside a name ("Jordan Rivera" followed by "I" on the next line is not one name).
  const seqs = out.match(/[A-Z][A-Za-z0-9&+#]*(?:[^\S\n]+[A-Z][A-Za-z0-9&+#]*)+/g) ?? [];
  for (const seq of seqs) {
    const clean = seq.replace(/[.,;:!?]+$/, "").replace(/^(at|with|from|to|for|join|joined)\s+/i, "");
    if (!clean) continue;
    const lower = clean.toLowerCase();
    if (LETTER_PHRASES.has(lower)) continue;
    const words = lower.split(/\s+/);
    if (words.length >= 2 && LETTER_PHRASES.has(words.slice(-2).join(" "))) continue;
    if (hasTerm(haystack, clean)) continue;
    return clean;
  }
  return employerAfterPreposition(out, haystack);
};

/**
 * Plain-code checks on a rewrite. Small models add facts that were never in the CV,
 * so anything new (numbers, tools, names) fails the check. `[metric]` placeholders are allowed.
 */
export const verify = (task: TaskKind, original: string, output: string): Verdict => {
  const reasons: string[] = [];
  const out = output.trim();
  if (!out) return { ok: false, reasons: ["The answer was empty."] };

  if (PREAMBLE.test(out) || /^[-*•#>]|\*\*|```/.test(out)) {
    reasons.push("The answer included extra text or formatting instead of just the rewrite.");
  }

  // Import replies are the same CV text restructured as JSON: the generic
  // new-number/tool/name checks would flag the restructuring itself (the JSON
  // wrapper adds words like "CV"), so they are skipped. The review screen
  // shows the structured result for the user to confirm before anything is replaced.
  if (task === "import") return { ok: reasons.length === 0, reasons };

  // Cover letters may only use facts from the CV or the job post: an employer name,
  // number or tool that appears in neither is invented.
  if (task === "cover_letter") {
    // A letter may only use facts from the CV or the job post: an employer name,
    // number or tool that appears in neither is invented. Years are exempt — a
    // date line ("December 2026") is not an invented result.
    const { cv, job } = coverLetterSources(original);
    const haystack = `${cv}\n${job}`;
    const originalNumbers = new Set(numbersIn(haystack));
    const newNumbers = numbersIn(out.replace(/\[metric\]/gi, "")).filter((n) => !originalNumbers.has(n) && !isYear(n));
    if (newNumbers.length > 0) reasons.push(`It added a number that is not in your CV or the job post (${newNumbers[0]}).`);
    const newTech = TECH_TERMS.find((t) => hasTerm(out, t) && !hasTerm(haystack, t));
    if (newTech) reasons.push(`It added a tool that is not in your CV or the job post (${newTech}).`);
    const invented = inventedEmployer(out, haystack);
    if (invented) reasons.push(`It named an employer that is not in your CV or the job post (${invented}).`);
    return { ok: reasons.length === 0, reasons };
  }

  if (task === "tailor") return { ok: reasons.length === 0, reasons };

  // Portfolio ordering may only reorder titles that are already in the input:
  // every output line must copy a title from a "- Title" line of the input.
  if (task === "portfolio_order") {
    const titles = original
      .split("\n")
      .filter((l) => l.startsWith("- "))
      .map((l) => l.slice(2).split(" — ")[0]?.split(" - ")[0]?.trim() ?? "")
      .filter(Boolean);
    const lines = out.split("\n").map((l) => l.trim()).filter(Boolean);
    if (lines.length === 0) reasons.push("The answer was empty.");
    for (const line of lines) {
      if (!titles.includes(line)) reasons.push(`It added or renamed a project that is not in your portfolio (${line}).`);
    }
    if (lines.length !== titles.length) reasons.push("It dropped or added a project instead of ordering all of them.");
    return { ok: reasons.length === 0, reasons };
  }

  // Portfolio writing tasks: same no-invention checks as CV rewrites, plus
  // a shape check per task. Missing results stay as the literal [metric].
  if (task === "portfolio_hero" || task === "portfolio_bio" || task === "portfolio_case_study") {
    const originalNumbers = new Set(numbersIn(original));
    const newNumbers = numbersIn(out.replace(/\[metric\]/gi, "")).filter((n) => !originalNumbers.has(n));
    if (newNumbers.length > 0) reasons.push(`It added a number that is not in your portfolio (${newNumbers[0]}).`);
    const newTech = TECH_TERMS.find((t) => hasTerm(out, t) && !hasTerm(original, t));
    if (newTech) reasons.push(`It added a tool that is not in your portfolio (${newTech}).`);
    // The required headings contain "I" ("What I built") — strip them before
    // the name check, or every honest case study would fail it.
    const nameSource =
      task === "portfolio_case_study"
        ? out.split("\n").filter((l) => !["Problem", "What I built", "Result"].includes(l.trim())).join("\n")
        : out;
    // Sentence-initial capitals ("Mondays", "Saved") are not names: only a
    // capitalised word in the middle of a sentence is evidence of one.
    const midSentenceNames = (s: string): string[] => {
      // Days and months are capitalised by convention, not names.
      const COMMON = new Set([
        "Monday", "Mondays", "Tuesday", "Tuesdays", "Wednesday", "Wednesdays", "Thursday", "Thursdays",
        "Friday", "Fridays", "Saturday", "Saturdays", "Sunday", "Sundays",
        "January", "February", "March", "April", "May", "June", "July", "August",
        "September", "October", "November", "December", "Jan", "Feb", "Mar", "Apr", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
      ]);
      const outWords: string[] = [];
      for (const sentence of s.split(/(?<=[.!?])\s+|\n+/)) {
        const words = sentence.split(/\s+/).filter(Boolean);
        for (const w of words.slice(1)) {
          const clean = w.replace(/^[("'`]+|[.,;:!?)"'`]+$/g, "");
          if (/^[A-Z][A-Za-z0-9+#.]*$/.test(clean) && !COMMON.has(clean)) outWords.push(clean);
        }
      }
      return outWords;
    };
    const originalWords = new Set(capitalizedWords(original));
    const newNames = midSentenceNames(nameSource).filter((w) => !originalWords.has(w) && w !== "I");
    if (newNames.length > 0) reasons.push(`It added a name that is not in your portfolio (${newNames[0]}).`);
    if (task === "portfolio_hero") {
      if (out.includes("\n")) reasons.push("A hero line should be a single line.");
      if (out.length > 120) reasons.push("The hero line is too long.");
    }
    if (task === "portfolio_bio" && out.length > 600) reasons.push("The bio is too long.");
    if (task === "portfolio_case_study") {
      for (const heading of ["Problem", "What I built", "Result"]) {
        if (!out.split("\n").some((l) => l.trim() === heading)) reasons.push(`The case study is missing the "${heading}" section.`);
      }
    }
    return { ok: reasons.length === 0, reasons };
  }

  const originalNumbers = new Set(numbersIn(original));
  const newNumbers = numbersIn(out.replace(/\[metric\]/gi, "")).filter((n) => !originalNumbers.has(n));
  if (newNumbers.length > 0) reasons.push(`It added a number that is not in your CV (${newNumbers[0]}).`);

  const newTech = TECH_TERMS.find((t) => hasTerm(out, t) && !hasTerm(original, t));
  if (newTech) reasons.push(`It added a tool that is not in your CV (${newTech}).`);

  const originalWords = new Set(capitalizedWords(original));
  const newNames = capitalizedWords(out).filter((w) => !originalWords.has(w));
  if (newNames.length > 0) reasons.push(`It added a name that is not in your CV (${newNames[0]}).`);

  if (task === "improve") {
    if (out.includes("\n")) reasons.push("A bullet should be a single line.");
    const ratio = out.length / Math.max(original.trim().length, 1);
    if (ratio > 2.5 || ratio < 0.4) reasons.push("The length changed too much for a rewrite.");
    if (out.length > 300) reasons.push("The bullet is too long.");
  }

  if (task === "improve") {
    const first = (out.split(/\s+/)[0] ?? "").toLowerCase().replace(/[^a-z]/g, "");
    if (!first || WEAK_OPENERS.has(first)) reasons.push("It does not start with a strong action verb.");
  }

  if (task === "summary" && out.length > 600) reasons.push("The summary is too long.");

  return { ok: reasons.length === 0, reasons };
};
