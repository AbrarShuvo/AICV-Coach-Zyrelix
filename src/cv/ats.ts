import type { PdfLine } from "./pdf-text";

export type AtsStatus = "pass" | "warn";

export type AtsCheck = {
  id: string;
  label: string;
  status: AtsStatus;
  detail: string;
};

export type AtsReport = {
  checks: AtsCheck[];
  passed: number;
  total: number;
};

export type AtsInput = {
  text: string;
  lines: PdfLine[];
  pages: number;
};

const HEADINGS: Record<"summary" | "experience" | "education" | "skills" | "projects", RegExp> = {
  summary: /^(professional |career )?(summary|profile)$|^objective$/i,
  experience: /^(work |professional )?experience$|^employment( history)?$/i,
  education: /^education( and training)?$/i,
  skills: /^(technical |key |core )?skills$/i,
  projects: /^(personal |selected )?projects$/i,
};

/** Characters that often turn into garbage in an ATS: replacement marks, private-use glyphs, ligatures, zero-width and symbol blocks, emoji. */
const ODD_RANGES: Array<[number, number]> = [
  [0xfffd, 0xfffd], [0x00, 0x08], [0x0b, 0x0c], [0x0e, 0x1f], [0x7f, 0x9f], [0xe000, 0xf8ff],
  [0xfb00, 0xfb06], [0x200b, 0x200f], [0x2028, 0x2029], [0x2060, 0x2060], [0xfeff, 0xfeff], [0x2190, 0x2bff],
];
const BS = String.fromCharCode(92);
const hex = (n: number): string => `${BS}u{${n.toString(16)}}`;
const ODD_CHAR = new RegExp(`[${ODD_RANGES.map(([a, b]) => (a === b ? hex(a) : `${hex(a)}-${hex(b)}`)).join("")}]|${BS}p{Extended_Pictographic}`, "gu");

const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;
const PHONE = /(?:\+?\d[\d\s().-]{7,}\d)/;
const YEAR = /\b(?:19|20)\d{2}\b/;

/** A gap wider than this inside one line (in PDF points) means two blocks sit side by side. */
const COLUMN_GAP = 30;

export const findHeadings = (lines: PdfLine[]): Set<keyof typeof HEADINGS> => {
  const found = new Set<keyof typeof HEADINGS>();
  for (const { text } of lines) {
    const t = text.trim().replace(/:$/, "");
    for (const [key, re] of Object.entries(HEADINGS) as Array<[keyof typeof HEADINGS, RegExp]>) {
      if (re.test(t)) found.add(key);
    }
  }
  return found;
};

export const findOddChars = (text: string): string[] => [...new Set(text.match(ODD_CHAR) ?? [])];

const codePoint = (ch: string): string => `U+${(ch.codePointAt(0) ?? 0).toString(16).toUpperCase().padStart(4, "0")}`;

export type Segment = { text: string; odd: boolean };

/** Splits text into plain and odd-character segments, so the view can mark the odd ones. */
export const markOddChars = (text: string): Segment[] => {
  const out: Segment[] = [];
  let last = 0;
  for (const m of text.matchAll(ODD_CHAR)) {
    const at = m.index ?? 0;
    if (at > last) out.push({ text: text.slice(last, at), odd: false });
    out.push({ text: m[0], odd: true });
    last = at + m[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last), odd: false });
  return out;
};

const looksLikeName = (line: string): boolean => {
  const t = line.trim();
  const words = t.split(/\s+/);
  return words.length >= 2 && words.length <= 5 && !/[@\d|]/.test(t) && /^[\p{L}][\p{L} .'-]+$/u.test(t);
};

export const hasColumnSigns = (lines: PdfLine[], text: string): boolean =>
  lines.some((l) => l.maxGap > COLUMN_GAP) || /\S\t+\S|\S {5,}\S/.test(text);

/** Runs the readability checklist on the text an ATS would extract from the PDF. */
export const analyzeAts = ({ text, lines, pages }: AtsInput): AtsReport => {
  const checks: AtsCheck[] = [];
  const add = (id: string, label: string, ok: boolean, passText: string, warnText: string): void => {
    checks.push({ id, label, status: ok ? "pass" : "warn", detail: ok ? passText : warnText });
  };

  const textual = text.replace(/\s/g, "").length;
  add("text", "Text can be selected", textual >= 40, "The PDF has a real text layer.", "Almost no text could be read. A scanned or image-only PDF is invisible to an ATS.");

  const headings = findHeadings(lines);
  const missing: string[] = [];
  if (!headings.has("experience") && !headings.has("projects")) missing.push("Experience (or Projects)");
  if (!headings.has("education")) missing.push("Education");
  if (!headings.has("skills")) missing.push("Skills");
  add(
    "headings",
    "Standard section headings",
    missing.length === 0,
    "Found the headings an ATS looks for.",
    `Missing: ${missing.join(", ")}. Add content to those sections so their headings appear.`,
  );

  const first = lines[0]?.text ?? "";
  add("name", "Name at the top", looksLikeName(first), "Your name is the first line.", "Put your full name alone on the first line.");
  add("email", "Email address found", EMAIL.test(text), "Email found.", "No email address was found.");
  add("phone", "Phone number found", PHONE.test(text), "Phone number found.", "No phone number was found.");
  add("dates", "Dates found", YEAR.test(text), "Dates found, so roles can be put in order.", "No years were found. Add start and end dates to your roles.");

  const odd = findOddChars(text);
  add(
    "chars",
    "No odd characters",
    odd.length === 0,
    "Only plain characters.",
    `Found ${odd.length} odd character${odd.length === 1 ? "" : "s"} (${odd.slice(0, 5).map(codePoint).join(", ")}). Replace emoji, symbols and special glyphs with plain text.`,
  );

  add("columns", "Single column", !hasColumnSigns(lines, text), "Reads straight down the page.", "Signs of columns or tables (wide gaps inside a line). Many ATS read columns in the wrong order.");
  add("length", "Reasonable length", pages <= 2, `${pages} page${pages === 1 ? "" : "s"}.`, `${pages} pages. Most recruiters want one or two.`);

  const passed = checks.filter((c) => c.status === "pass").length;
  return { checks, passed, total: checks.length };
};
