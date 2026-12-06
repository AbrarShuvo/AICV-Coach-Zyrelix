import { DEFAULT_ORDER, emptyCv, newId } from "./types";
import type { CvData } from "./types";
import type { Profile } from "../ai/types";

/**
 * Browser-only import helpers. Nothing here sends anything anywhere: contact
 * extraction and JSON Resume mapping run locally, and only the remaining text
 * (with contact lines removed) is ever sent to the AI import task.
 */

export type ExtractedContacts = {
  fullName: string;
  email: string;
  phone: string;
  links: string[];
  address: string;
};

const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;
const URL_RE = /\b(?:https?:\/\/|www\.)[^\s)>\],;]+/gi;
const BARE_DOMAIN_RE = /\b(?:linkedin\.com|github\.com|gitlab\.com|bitbucket\.org|stackoverflow\.com|medium\.com|dev\.to)\/[^\s)>\],;]+/gi;
/** A phone number: optional +, 9-15 digits, separators allowed. Date ranges have too few digits to match. */
const PHONE_RE = /\+?\(?\d[\d\s().-]{7,}\d/g;
/** Same pattern without the global flag: `.test` on a /g regex keeps state and gives flaky answers. */
const PHONE_TEST = /\+?\(?\d[\d\s().-]{7,}\d/;

const SECTION_HEADS = /^(summary|experience|education|projects|skills|certifications|languages|volunteering|awards|work history|employment|profile|contact|about)\b/i;

const cleanLink = (raw: string): string => raw.replace(/[.,;:!?]+$/, "");

/** The first line, when it looks like a person's name: 2-4 words, letters only, no digits, not a section heading. */
const nameCandidate = (lines: string[]): string => {
  const t = (lines[0] ?? "").trim();
  if (!t || t.length > 60) return "";
  if (EMAIL_RE.test(t) || PHONE_TEST.test(t) || /[@|/\\]/.test(t) || SECTION_HEADS.test(t)) return "";
  const words = t.split(/\s+/);
  if (words.length < 2 || words.length > 4) return "";
  if (words.every((w) => /^[A-Za-zÀ-ÿ'’.-]+$/.test(w) && /[A-Za-zÀ-ÿ]/.test(w))) return t;
  return "";
};

/** A "City, Country" or "City, ST 12345" ending on a line among the first lines (a tagline may precede it, e.g. "Data Analyst · Berlin, Germany"). */
const addressCandidate = (lines: string[], name: string): string => {
  for (const line of lines.slice(0, 6)) {
    const t = line.trim();
    if (!t || t === name || EMAIL_RE.test(t) || PHONE_TEST.test(t) || /https?:|www\.|linkedin\.com|github\.com/i.test(t)) continue;
    const m = t.match(/([A-Z][A-Za-zÀ-ÿ .'-]{1,40},\s*[A-Z][A-Za-zÀ-ÿ .'-]{1,40}(?:\s+\d{4,5})?)$/);
    if (m?.[1] && m[1].length <= 80) return m[1];
  }
  return "";
};

export const extractContacts = (text: string): ExtractedContacts => {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const email = text.match(EMAIL_RE)?.[0] ?? "";
  const phones = [...text.matchAll(PHONE_RE)]
    .map((m) => m[0].trim())
    .filter((p) => p.replace(/\D/g, "").length >= 9 && p.replace(/\D/g, "").length <= 15);
  const phone = phones[0] ?? "";
  const links: string[] = [];
  for (const m of text.matchAll(URL_RE)) {
    const l = cleanLink(m[0]);
    if (l && !links.includes(l)) links.push(l);
  }
  for (const m of text.matchAll(BARE_DOMAIN_RE)) {
    const l = cleanLink(m[0]);
    if (l && !links.some((x) => x.endsWith(l))) links.push(l);
  }
  const fullName = nameCandidate(lines);
  const address = addressCandidate(lines, fullName);
  return { fullName, email, phone, links, address };
};

/**
 * Returns the CV text with every line that carries an extracted contact value
 * removed. This remaining text is the ONLY thing sent to the AI `import` task,
 * so names, emails, phones and links never leave the browser in that call.
 * Lines are dropped when they contain the email, the phone digits, a link, or
 * exactly match the extracted name/address.
 */
export const prepareImportText = (text: string, contacts: ExtractedContacts): string => {
  // Compare on the last 9 digits: the same number may be written with a
  // different country code or separators ("+1 415 555 0132" vs "415-555-0132").
  // Date ranges have fewer than 9 digits, so they never match.
  const phoneTail = contacts.phone.replace(/\D/g, "").slice(-9);
  const out: string[] = [];
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    if (contacts.email && line.toLowerCase().includes(contacts.email.toLowerCase())) continue;
    if (phoneTail.length >= 9 && line.replace(/\D/g, "").includes(phoneTail)) continue;
    if (contacts.links.some((l) => line.toLowerCase().includes(l.toLowerCase()))) continue;
    if (contacts.fullName && line === contacts.fullName) continue;
    // A tagline line may end with the address ("Data Analyst · Berlin, Germany"); drop the whole line.
    if (contacts.address && (line === contacts.address || line.endsWith(contacts.address))) continue;
    out.push(rawLine);
  }
  return out.join("\n").trim();
};

/** Helpers for mapping loosely-typed JSON onto CvData. Unknown or wrong-typed fields are dropped, never guessed. */
const asString = (v: unknown): string => (typeof v === "string" ? v.trim() : "");
const asStringArray = (v: unknown): string[] =>
  Array.isArray(v) ? v.map(asString).filter(Boolean) : typeof v === "string" ? [v.trim()].filter(Boolean) : [];
const asObject = (v: unknown): Record<string, unknown> => (v !== null && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const asArray = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const yearOf = (v: unknown): string => {
  const s = asString(v);
  const m = s.match(/\d{4}/);
  return m?.[0] ?? "";
};

const profileFrom = (p: Record<string, unknown>, fallback: ExtractedContacts | undefined): Profile => {
  const loc = asObject(p.location);
  const locParts = [loc.address, loc.city, loc.region, loc.postalCode, loc.countryCode].map(asString).filter(Boolean);
  const profiles = asArray(p.profiles).map((x) => asString(asObject(x).url)).filter(Boolean);
  const links = [...asStringArray(p.url), ...profiles].filter((l, i, a) => a.indexOf(l) === i);
  return {
    fullName: asString(p.name) || fallback?.fullName || "",
    email: asString(p.email) || fallback?.email || "",
    phone: asString(p.phone) || fallback?.phone || "",
    links: links.length ? links : (fallback?.links ?? []),
    address: locParts.join(", ") || fallback?.address || "",
  };
};

/**
 * Maps a JSON Resume object (jsonresume.org schema: basics, work, volunteer,
 * education, awards, certificates, publications, skills, languages, interests,
 * references, projects) onto CvData. Fields with no CvData equivalent
 * (publications, interests, references) are dropped. Returns null when the
 * value is not an object.
 */
export const parseJsonResume = (json: unknown, contacts?: ExtractedContacts): CvData | null => {
  if (json === null || typeof json !== "object" || Array.isArray(json)) return null;
  const root = json as Record<string, unknown>;
  const basics = asObject(root.basics);
  const cv = emptyCv();
  cv.profile = profileFrom(basics, contacts);
  cv.summary = asString(basics.summary);
  cv.experience = asArray(root.work).map((w) => {
    const o = asObject(w);
    return {
      id: newId(),
      role: asString(o.position),
      company: asString(o.name),
      location: asString(o.location),
      start: asString(o.startDate),
      end: asString(o.endDate) || (asString(o.startDate) ? "Present" : ""),
      bullets: [...asStringArray(o.highlights), asString(o.summary)].filter(Boolean),
    };
  });
  cv.volunteering = asArray(root.volunteer).map((w) => {
    const o = asObject(w);
    return {
      id: newId(),
      role: asString(o.position),
      org: asString(o.organization),
      start: asString(o.startDate),
      end: asString(o.endDate) || (asString(o.startDate) ? "Present" : ""),
      bullets: [...asStringArray(o.highlights), asString(o.summary)].filter(Boolean),
    };
  });
  cv.education = asArray(root.education).map((e) => {
    const o = asObject(e);
    const degree = [asString(o.studyType), asString(o.area)].filter(Boolean).join(" ");
    return {
      id: newId(),
      school: asString(o.institution),
      degree,
      start: asString(o.startDate),
      end: asString(o.endDate),
      details: [...asStringArray(o.courses), asString(o.score)].filter(Boolean).join("; "),
    };
  });
  cv.awards = asArray(root.awards).map((a) => {
    const o = asObject(a);
    return { id: newId(), title: asString(o.title), issuer: asString(o.awarder), year: yearOf(o.date) };
  });
  cv.certifications = asArray(root.certificates).map((c) => {
    const o = asObject(c);
    return { id: newId(), name: asString(o.name), issuer: asString(o.issuer), year: yearOf(o.date) };
  });
  cv.skills = asArray(root.skills).flatMap((s) => {
    const o = asObject(s);
    return [asString(o.name), ...asStringArray(o.keywords)];
  }).filter(Boolean);
  cv.languages = asArray(root.languages).map((l) => {
    const o = asObject(l);
    return { id: newId(), name: asString(o.language), level: asString(o.fluency) };
  });
  cv.projects = asArray(root.projects).map((p) => {
    const o = asObject(p);
    return {
      id: newId(),
      name: asString(o.name),
      link: asString(o.url),
      bullets: [...asStringArray(o.highlights), asString(o.description)].filter(Boolean),
    };
  });
  cv.order = [...DEFAULT_ORDER];
  return cv;
};

/** The JSON shape the server `import` task returns (documented in api/_lib/prompts.ts). */
export type ImportJson = {
  profile?: { fullName?: unknown; email?: unknown; phone?: unknown; links?: unknown; address?: unknown };
  summary?: unknown;
  experience?: unknown;
  education?: unknown;
  projects?: unknown;
  skills?: unknown;
  certifications?: unknown;
  languages?: unknown;
  volunteering?: unknown;
  awards?: unknown;
};

/**
 * Validates the AI import reply and maps it onto CvData. Returns null when the
 * text is not JSON, or not a JSON object. Contact fields in the reply are
 * ignored in favour of the locally extracted contacts, which are more reliable
 * (the server prompt tells the model contact details were removed).
 */
export const importJsonToCv = (text: string, contacts?: ExtractedContacts): CvData | null => {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text) as unknown;
  } catch {
    return null;
  }
  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) return null;
  const root = parsed as ImportJson;
  const cv = emptyCv();
  const p = root.profile ?? {};
  cv.profile = {
    fullName: contacts?.fullName || asString(p.fullName),
    email: contacts?.email || asString(p.email),
    phone: contacts?.phone || asString(p.phone),
    links: contacts?.links?.length ? contacts.links : asStringArray(p.links),
    address: contacts?.address || asString(p.address),
  };
  cv.summary = asString(root.summary);
  cv.experience = asArray(root.experience).map((w) => {
    const o = asObject(w);
    return { id: newId(), role: asString(o.role), company: asString(o.company), location: asString(o.location), start: asString(o.start), end: asString(o.end), bullets: asStringArray(o.bullets) };
  });
  cv.education = asArray(root.education).map((e) => {
    const o = asObject(e);
    return { id: newId(), school: asString(o.school), degree: asString(o.degree), start: asString(o.start), end: asString(o.end), details: asString(o.details) };
  });
  cv.projects = asArray(root.projects).map((p) => {
    const o = asObject(p);
    return { id: newId(), name: asString(o.name), link: asString(o.link), bullets: asStringArray(o.bullets) };
  });
  cv.skills = asStringArray(root.skills);
  cv.certifications = asArray(root.certifications).map((c) => {
    const o = asObject(c);
    return { id: newId(), name: asString(o.name), issuer: asString(o.issuer), year: yearOf(o.year) };
  });
  cv.languages = asArray(root.languages).map((l) => {
    const o = asObject(l);
    return { id: newId(), name: asString(o.name), level: asString(o.level) };
  });
  cv.volunteering = asArray(root.volunteering).map((v) => {
    const o = asObject(v);
    return { id: newId(), role: asString(o.role), org: asString(o.org), start: asString(o.start), end: asString(o.end), bullets: asStringArray(o.bullets) };
  });
  cv.awards = asArray(root.awards).map((a) => {
    const o = asObject(a);
    return { id: newId(), title: asString(o.title), issuer: asString(o.issuer), year: yearOf(o.year) };
  });
  cv.order = [...DEFAULT_ORDER];
  return cv;
};

/** One row of the review screen: what was found, how much, and a short preview. Pure, so the review flow is testable. */
export type ReviewRow = { section: string; count: number; preview: string };

export const summarizeImport = (cv: CvData): ReviewRow[] => {
  const rows: ReviewRow[] = [];
  if (cv.profile.fullName || cv.profile.email || cv.profile.phone) {
    rows.push({ section: "Profile", count: 1, preview: [cv.profile.fullName, cv.profile.email, cv.profile.phone].filter(Boolean).join(" · ") });
  }
  if (cv.summary) rows.push({ section: "Summary", count: 1, preview: cv.summary.slice(0, 120) });
  if (cv.experience.length) rows.push({ section: "Experience", count: cv.experience.length, preview: cv.experience.map((e) => [e.role, e.company].filter(Boolean).join(" at ")).filter(Boolean).join("; ").slice(0, 120) });
  if (cv.education.length) rows.push({ section: "Education", count: cv.education.length, preview: cv.education.map((e) => [e.degree, e.school].filter(Boolean).join(", ")).filter(Boolean).join("; ").slice(0, 120) });
  if (cv.projects.length) rows.push({ section: "Projects", count: cv.projects.length, preview: cv.projects.map((p) => p.name).filter(Boolean).join(", ").slice(0, 120) });
  if (cv.skills.length) rows.push({ section: "Skills", count: cv.skills.length, preview: cv.skills.slice(0, 6).join(", ") });
  if (cv.certifications.length) rows.push({ section: "Certifications", count: cv.certifications.length, preview: cv.certifications.map((c) => c.name).filter(Boolean).join(", ").slice(0, 120) });
  if (cv.languages.length) rows.push({ section: "Languages", count: cv.languages.length, preview: cv.languages.map((l) => [l.name, l.level].filter(Boolean).join(" ")).filter(Boolean).join(", ").slice(0, 120) });
  if (cv.volunteering.length) rows.push({ section: "Volunteering", count: cv.volunteering.length, preview: cv.volunteering.map((v) => [v.role, v.org].filter(Boolean).join(" at ")).filter(Boolean).join("; ").slice(0, 120) });
  if (cv.awards.length) rows.push({ section: "Awards", count: cv.awards.length, preview: cv.awards.map((a) => a.title).filter(Boolean).join(", ").slice(0, 120) });
  return rows;
};
