import type { CvData } from "./types";

/** Bullet strength meter: pure scoring, no DOM except the tiny badge helper. */

export type MeterLevel = "Weak" | "OK" | "Strong";

export type BulletScore = {
  level: MeterLevel;
  /** The single most useful fix, or a confirmation when the bullet is already strong. */
  tip: string;
};

/**
 * Strong opening verbs, past and present tense. A bullet that starts with one
 * of these reads as something the candidate actually did.
 */
export const ACTION_VERBS: ReadonlySet<string> = new Set([
  "accelerated", "achieved", "analyzed", "automated", "boosted", "built", "closed",
  "coached", "coordinated", "created", "cut", "delivered", "designed", "developed",
  "doubled", "drove", "earned", "founded", "grew", "hired", "implemented",
  "improved", "increased", "integrated", "launched", "led", "managed", "mentored",
  "migrated", "negotiated", "optimized", "organized", "owned", "pioneered",
  "presented", "published", "raised", "ran", "rebuilt", "reduced", "revamped",
  "saved", "scaled", "shipped", "streamlined", "tested", "transformed", "tripled",
  "won",
]);

/** A result is a number, a percent, or the literal [metric] placeholder. */
const HAS_RESULT = /(\d|%|\[metric\])/i;

/** First word of the bullet, lowercased, leading bullet markers and punctuation stripped. */
const firstWord = (text: string): string => {
  const cleaned = text.trim().replace(/^[•\-*–—\s]+/, "");
  const word = cleaned.split(/\s+/, 1)[0] ?? "";
  return word.toLowerCase().replace(/^[^a-z]+|[^a-z]+$/g, "");
};

const wordCount = (text: string): number => {
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
};

/**
 * Scores one bullet on three signals: starts with an action verb, shows a
 * result or [metric], and is a sane length (5–35 words). Weak = 0–1 signals,
 * OK = 2, Strong = 3. The tip names the single most useful fix, in priority
 * order: verb, then result, then length.
 */
export const scoreBullet = (text: string): BulletScore => {
  const hasVerb = ACTION_VERBS.has(firstWord(text));
  const hasResult = HAS_RESULT.test(text);
  const words = wordCount(text);
  const saneLength = words >= 5 && words <= 35;
  const signals = (hasVerb ? 1 : 0) + (hasResult ? 1 : 0) + (saneLength ? 1 : 0);

  if (signals === 3) return { level: "Strong", tip: "Strong bullet. Clear action and result." };
  if (!hasVerb) return { level: signals === 2 ? "OK" : "Weak", tip: "Start with an action verb" };
  if (!hasResult) return { level: signals === 2 ? "OK" : "Weak", tip: "Add a result or [metric]" };
  if (words > 35) return { level: "OK", tip: "Shorten this bullet" };
  return { level: "OK", tip: "Add a bit more detail" };
};

export type MeterSection = "experience" | "projects" | "volunteering" | "custom";

export type MeterEntry = BulletScore & {
  section: MeterSection;
  /** Index of the experience / project / volunteering item, or of the custom section. */
  itemIndex: number;
  /** Index of the bullet (or line, for custom sections) within the item. */
  bulletIndex: number;
  text: string;
};

/** Key format: `experience:0:2` — section, item index, bullet index. */
export const meterKey = (section: MeterSection, itemIndex: number, bulletIndex: number): string =>
  `${section}:${itemIndex}:${bulletIndex}`;

/**
 * Scores every bullet in the CV (experience, projects, volunteering, and the
 * lines of custom sections), keyed by section/item/bullet index.
 */
export const meterForCv = (cv: CvData): Record<string, MeterEntry> => {
  const out: Record<string, MeterEntry> = {};
  const add = (section: MeterSection, itemIndex: number, bullets: string[]): void => {
    bullets.forEach((text, bulletIndex) => {
      out[meterKey(section, itemIndex, bulletIndex)] = { ...scoreBullet(text), section, itemIndex, bulletIndex, text };
    });
  };
  cv.experience.forEach((item, i) => add("experience", i, item.bullets));
  cv.projects.forEach((item, i) => add("projects", i, item.bullets));
  cv.volunteering.forEach((item, i) => add("volunteering", i, item.bullets));
  cv.customSections.forEach((item, i) => add("custom", i, item.lines));
  return out;
};

const LEVEL_CLASS: Record<MeterLevel, string> = {
  Weak: "meter-weak",
  OK: "meter-ok",
  Strong: "meter-strong",
};

/**
 * Small coloured badge for one bullet's score. Colours come from the existing
 * tokens (green = Strong, clay = Weak); the tip is the accessible label.
 * Built with textContent only, never innerHTML.
 */
export const meterBadge = (result: BulletScore): HTMLElement => {
  const el = document.createElement("span");
  el.className = `meter-badge ${LEVEL_CLASS[result.level]}`;
  el.textContent = result.level;
  el.title = result.tip;
  el.setAttribute("aria-label", `Bullet strength: ${result.level}. ${result.tip}`);
  // Inline token colours so the badge works with no extra stylesheet.
  if (result.level === "Strong") {
    el.style.color = "var(--brand)";
    el.style.background = "var(--local-bg)";
  } else if (result.level === "Weak") {
    el.style.color = "var(--warn-ink)";
    el.style.background = "var(--warn-bg)";
  } else {
    el.style.color = "var(--muted)";
    el.style.background = "var(--sunk)";
  }
  return el;
};
