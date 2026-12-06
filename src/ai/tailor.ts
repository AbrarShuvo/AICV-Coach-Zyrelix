import type { CvData } from "../cv/types";

/**
 * Local, deterministic job-description analysis. No AI is involved here:
 * the same job description and CV always give the same keywords and score.
 */

export type Coverage = {
  /** 0 to 100, or undefined when the job description gave no usable keywords. */
  score: number | undefined;
  matched: string[];
  missing: string[];
};

export type TailorReply = {
  keywords: string[];
  suggestions: string[];
};

const STOP = new Set(
  ("a an and are as at be been being but by can do does for from had has have he her his i if in into is it its may more most " +
    "must no not of on or our out over she should so such than that the their them then there these they this those to under up " +
    "us was we were what when where which while who will with within without would you your yours also about across after all any " +
    "both each few get gets other some than too very via per please thank thanks thing things way ways every everything anything something full part").split(" "),
);

/**
 * Common words that never count as keywords ("the", "and", "with", "for", "you", "will", "our", ...).
 * "team" and other generic job-post filler are filtered by GENERIC below; the two lists together
 * are what keep junk words out of the keyword score.
 */
export const STOPWORDS: readonly string[] = [...STOP].sort();

/** Words that fill almost every job post and say nothing about fit. */
const GENERIC = new Set(
  ("ability able about additional applicant applicants apply benefits candidate candidates company culture day degree duties " +
    "employer environment equal etc excellent experience experienced including include includes join knowledge looking " +
    "level need needs offer opportunity plus position preferred qualifications required requirements responsibilities " +
    "responsible role salary skills strong team teams understanding using use used well work working years year " +
    "bonus great good help impact new best like make making " +
    "someone anyone everyone comfortable comfort building build builds built prepare prepares preparing prepared weekly daily monthly " +
    "yearly annual annually ensure ensures ensuring provide provides providing seeking seek hire hiring ideal relevant various multiple " +
    "willing passion passionate fast paced motivated driven self starter proven successful solid deep real want wanted nice " +
    "needed require requires requirement hands also across within along both many much more most").split(" "),
);

/** Short or symbol-heavy tools that would otherwise be filtered by length. */
const TECH = new Set(
  ("sql python java javascript typescript react node nodejs aws azure gcp docker kubernetes excel tableau powerbi pandas " +
    "numpy tensorflow pytorch git linux figma salesforce c++ c# go golang r php ruby rust swift kotlin html css api rest " +
    "graphql mongodb postgresql mysql spark hadoop jira agile scrum ci/cd cicd terraform bigquery looker").split(" "),
);

const WORD = /[a-z0-9][a-z0-9+#./]*[a-z0-9+#]|[a-z0-9]/g;

const tokenize = (text: string): string[] =>
  (text.toLowerCase().replace(/[‘’]/g, "'").match(WORD) ?? []).map((t) => t.replace(/\.+$/, ""));

/** Light stemming: enough to match "dashboards" with "dashboard" without a language library. */
export const stem = (word: string): string => {
  if (word.length > 4 && word.endsWith("ies")) return `${word.slice(0, -3)}y`;
  if (word.length > 4 && word.endsWith("sses")) return word.slice(0, -2);
  if (word.length > 3 && word.endsWith("s") && !word.endsWith("ss") && !word.endsWith("us")) return word.slice(0, -1);
  return word;
};

const isKeywordToken = (t: string): boolean =>
  !STOP.has(t) && !GENERIC.has(t) && !/^\d+$/.test(t) && (t.length >= 3 || TECH.has(t));

type Counted = { term: string; count: number; first: number; words: number };

/**
 * Pulls likely skill and topic keywords out of a job description:
 * single words and two-word phrases, ranked by how often they appear.
 */
export const extractKeywords = (jobDescription: string, limit = 20): string[] => {
  const tokens = tokenize(jobDescription);
  const counts = new Map<string, Counted>();

  const bump = (term: string, index: number, words: number): void => {
    const key = term.split(" ").map(stem).join(" ");
    const existing = counts.get(key);
    if (existing) existing.count += 1;
    else counts.set(key, { term, count: 1, first: index, words });
  };

  tokens.forEach((t, i) => {
    if (isKeywordToken(t)) bump(t, i, 1);
    const next = tokens[i + 1];
    if (isKeywordToken(t) && next !== undefined && isKeywordToken(next)) bump(`${t} ${next}`, i, 2);
  });

  const all = [...counts.entries()].map(([key, v]) => ({ key, ...v }));
  const keepPhrase = (c: (typeof all)[number]): boolean => c.words === 2 && c.count >= 2;
  const phrases = all.filter(keepPhrase);

  const keepWord = (c: (typeof all)[number]): boolean => {
    if (c.words !== 1) return false;
    const covered = phrases.some((p) => p.key.split(" ").includes(c.key) && p.count >= c.count);
    if (covered) return false;
    return c.count >= 2 || TECH.has(c.term);
  };

  const ranked = [...phrases, ...all.filter(keepWord)].sort(
    (a, b) => b.count + b.words * 0.5 - (a.count + a.words * 0.5) || a.first - b.first || a.term.localeCompare(b.term),
  );

  let chosen = ranked;
  if (chosen.length < 8) {
    // Short job posts repeat nothing, so fall back to the single words in order of appearance.
    const have = new Set(chosen.map((c) => c.key));
    const extra = all
      .filter((c) => c.words === 1 && !have.has(c.key))
      .sort((a, b) => a.first - b.first);
    chosen = [...chosen, ...extra];
  }
  return chosen.slice(0, limit).map((c) => c.term);
};

const stemmedTokens = (text: string): string[] => tokenize(text).map(stem);

const containsSequence = (haystack: string[], needle: string[]): boolean => {
  if (needle.length === 0) return false;
  for (let i = 0; i + needle.length <= haystack.length; i += 1) {
    if (needle.every((w, j) => haystack[i + j] === w)) return true;
  }
  return false;
};

/** True when the CV text contains the keyword (whole words, simple plural handling). */
export const cvHasKeyword = (cvText: string, keyword: string): boolean =>
  containsSequence(stemmedTokens(cvText), stemmedTokens(keyword));

/** Keyword coverage of a CV against a keyword list. Pure and deterministic. */
export const keywordCoverage = (cvText: string, keywords: string[]): Coverage => {
  const cvTokens = stemmedTokens(cvText);
  const matched: string[] = [];
  const missing: string[] = [];
  for (const k of keywords) {
    (containsSequence(cvTokens, stemmedTokens(k)) ? matched : missing).push(k);
  }
  const total = keywords.length;
  return { score: total === 0 ? undefined : Math.round((matched.length / total) * 100), matched, missing };
};

const UNSAFE_SUGGESTION = /\b(claim|pretend|fabricate|invent|lie about|make up|exaggerate)\b/i;

/** Parses the model's "KEYWORDS: ... SUGGESTIONS: - ..." reply. Tolerates extra spacing and bullet styles. */
export const parseTailorReply = (reply: string): TailorReply => {
  const lines = reply.split(/\r?\n/).map((l) => l.trim());
  let keywords: string[] = [];
  const suggestions: string[] = [];
  let inSuggestions = false;

  for (const line of lines) {
    const kw = /^\**keywords\**\s*:\s*(.*)$/i.exec(line);
    if (kw) {
      keywords = (kw[1] ?? "")
        .split(/[,;]/)
        .map((k) => k.replace(/^[-*•\s"']+|["'\s.]+$/g, "").trim())
        .filter((k) => k.length > 0 && k.length <= 40);
      inSuggestions = false;
      continue;
    }
    const sg = /^\**suggestions\**\s*:\s*(.*)$/i.exec(line);
    if (sg) {
      inSuggestions = true;
      const rest = (sg[1] ?? "").replace(/^\**\s*/, "").trim();
      if (rest) suggestions.push(rest.replace(/^[-*•]\s*/, ""));
      continue;
    }
    if (inSuggestions && /^[-*•]\s+/.test(line)) suggestions.push(line.replace(/^[-*•]\s+/, ""));
  }

  const dedupe = (items: string[]): string[] => [...new Map(items.map((i) => [i.toLowerCase(), i])).values()];
  return {
    keywords: dedupe(keywords).slice(0, 8),
    suggestions: dedupe(suggestions)
      .filter((s) => s.length > 0 && !UNSAFE_SUGGESTION.test(s))
      .slice(0, 5),
  };
};

/**
 * Cross-checks the model's "missing" keywords against the CV in plain code,
 * so a keyword the CV already contains is never reported as missing.
 */
export const reconcileKeywords = (cvText: string, modelKeywords: string[]): string[] =>
  modelKeywords.filter((k) => !cvHasKeyword(cvText, k));

/** Input for the tailor task: CV text and job description in one block. The server wraps it in its own prompt. */
export const buildTailorInput = (cvText: string, jobDescription: string): string =>
  `CV:
${cvText}

JOB DESCRIPTION:
${jobDescription}`;

/** Every experience / project / volunteering bullet, in CV order. */
export const collectBullets = (cv: CvData): string[] =>
  [...cv.experience, ...cv.projects, ...cv.volunteering]
    .flatMap((e) => e.bullets)
    .map((b) => b.trim())
    .filter(Boolean);

/**
 * Input for the per-keyword fit check: one missing keyword plus the CV's existing bullets.
 * The instruction is embedded here, in client code. The tailor task's server prompt already
 * handles rewrite suggestions, so this only asks it to quote the one bullet that could
 * honestly carry the keyword — or to answer NO FIT when none can.
 */
export const buildKeywordFitInput = (keyword: string, bullets: string[]): string => {
  const listed = bullets.map((b) => `- ${b}`).join("\n");
  return `KEYWORD: ${keyword.trim()}

EXISTING BULLETS:
${listed || "- (none)"}

Reply in exactly this format, using the KEYWORDS / SUGGESTIONS lines:
KEYWORDS: ${keyword.trim()}
SUGGESTIONS:
- SOURCE: <one bullet above, copied exactly>
- REWORDED: <the same bullet reworded so it honestly mentions the keyword>
Only reword a bullet that already shows the work behind the keyword. If no bullet honestly supports the keyword, reply with exactly this line and nothing else:
NO FIT`;
};

const normalizeBullet = (s: string): string =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().replace(/\s+/g, " ");

/** Longest run of words the two texts share in the same order. */
const longestWordRun = (a: string[], b: string[]): number => {
  let best = 0;
  const prev: number[] = new Array<number>(b.length + 1).fill(0);
  for (let i = 1; i <= a.length; i += 1) {
    let diag = 0;
    for (let j = 1; j <= b.length; j += 1) {
      const up = prev[j] ?? 0;
      prev[j] = a[i - 1] === b[j - 1] ? diag + 1 : 0;
      diag = up;
      best = Math.max(best, prev[j] ?? 0);
    }
  }
  return best;
};

/**
 * Finds the existing bullet a suggestion is talking about: a verbatim quote, or a
 * run of at least five shared words (a near-quote). Returns null when the suggestion
 * names no bullet from the CV.
 */
export const findSourceBullet = (suggestion: string, bullets: string[]): string | null => {
  const normS = normalizeBullet(suggestion);
  if (!normS) return null;
  for (const b of bullets) {
    const normB = normalizeBullet(b);
    if (!normB) continue;
    if (normS.includes(normB) || normB.includes(normS)) return b;
    if (longestWordRun(normS.split(" "), normB.split(" ")) >= 5) return b;
  }
  return null;
};

export type KeywordFit =
  | { fit: true; keyword: string; suggestion: string; sourceBullet: string }
  | { fit: false; keyword: string; reason: string };

const NO_FIT_LINE = /^\s*no fit\s*$/im;
const NO_FIT_REASON = "No honest fit in your current bullets. Don't add it";

/**
 * Reads a per-keyword fit reply honestly. A fit only counts when the reply quotes one
 * of the CV's existing bullets verbatim (SOURCE:) and rewords that same bullet so it
 * mentions the keyword (REWORDED:). Anything else — a NO FIT answer, a bullet that is
 * not in the CV, a rewording without the keyword — is a plain no-fit, never an invention.
 */
export const parseKeywordFit = (reply: string, keyword: string, bullets: string[]): KeywordFit => {
  const kw = keyword.trim();
  if (!kw) return { fit: false, keyword: kw, reason: "No keyword was given." };
  if (NO_FIT_LINE.test(reply)) return { fit: false, keyword: kw, reason: NO_FIT_REASON };
  const parsed = parseTailorReply(reply);
  const sourceLine = parsed.suggestions.find((s) => /^source\s*:/i.test(s));
  const rewordedLine = parsed.suggestions.find((s) => /^reworded\s*:/i.test(s));
  if (!sourceLine || !rewordedLine) return { fit: false, keyword: kw, reason: NO_FIT_REASON };
  const source = sourceLine.replace(/^source\s*:\s*/i, "").trim();
  const reworded = rewordedLine.replace(/^reworded\s*:\s*/i, "").trim();
  const match = bullets.find((b) => normalizeBullet(b) === normalizeBullet(source));
  if (!match) return { fit: false, keyword: kw, reason: NO_FIT_REASON };
  if (!cvHasKeyword(reworded, kw)) {
    return { fit: false, keyword: kw, reason: "The suggested rewording does not actually mention the keyword." };
  }
  if (normalizeBullet(reworded) === normalizeBullet(match)) {
    return { fit: false, keyword: kw, reason: "The suggestion is identical to the bullet you already have." };
  }
  return { fit: true, keyword: kw, suggestion: reworded, sourceBullet: match };
};

/** Replaces one bullet in place (experience, projects, volunteering). Returns false when the bullet is not found. */
export const replaceBulletInCv = (cv: CvData, oldBullet: string, newBullet: string): boolean => {
  const target = oldBullet.trim();
  for (const section of [cv.experience, cv.projects, cv.volunteering]) {
    for (const entry of section) {
      const at = entry.bullets.findIndex((b) => b.trim() === target);
      if (at >= 0) {
        entry.bullets[at] = newBullet.trim();
        return true;
      }
    }
  }
  return false;
};
