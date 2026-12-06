import { DEFAULT_ORDER, emptyCv, newId } from "./types";
import type { CvData, SectionId } from "./types";

const KEY = "ai-cv-coach.cv.v1";

type Store = Pick<Storage, "getItem" | "setItem">;

const defaultStore = (): Store | undefined => {
  try {
    return typeof localStorage === "undefined" ? undefined : localStorage;
  } catch {
    return undefined;
  }
};

const MAX_FIELD = 20000;
const MAX_ENTRIES = 50;
const MAX_BULLETS = 100;
const MAX_SKILLS = 200;

const str = (v: unknown): string => (typeof v === "string" ? v.slice(0, MAX_FIELD) : "");
const strList = (v: unknown, max: number): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").map((x) => x.slice(0, MAX_FIELD)).slice(0, max) : [];
const objects = (v: unknown): Record<string, unknown>[] =>
  Array.isArray(v) ? v.filter((x): x is Record<string, unknown> => Boolean(x) && typeof x === "object" && !Array.isArray(x)).slice(0, MAX_ENTRIES) : [];
const idOf = (v: unknown): string => (typeof v === "string" && v ? v.slice(0, 40) : newId());

const BUILTIN_ORDER: ReadonlySet<string> = new Set(DEFAULT_ORDER);
const sectionIds = (v: unknown, fallback: SectionId[]): SectionId[] => {
  if (!Array.isArray(v)) return [...fallback];
  const out: SectionId[] = [];
  const seen = new Set<string>();
  for (const x of v) {
    if (typeof x !== "string" || seen.has(x)) continue;
    if (BUILTIN_ORDER.has(x) || x.startsWith("custom:")) {
      seen.add(x);
      out.push(x as SectionId);
    }
  }
  return out;
};

/**
 * Turns anything (saved data, an imported file) into a valid CvData: unknown keys are dropped,
 * every field is a string or list of strings, and sizes are capped. Never throws.
 */
export const sanitizeCv = (raw: unknown): CvData => {
  const base = emptyCv();
  if (!raw || typeof raw !== "object") return base;
  const r = raw as Record<string, unknown>;
  const p = (r.profile && typeof r.profile === "object" ? r.profile : {}) as Record<string, unknown>;
  return {
    profile: {
      fullName: str(p.fullName),
      email: str(p.email),
      phone: str(p.phone),
      address: str(p.address),
      links: strList(p.links, MAX_ENTRIES),
    },
    summary: str(r.summary),
    experience: objects(r.experience).map((e) => ({
      id: idOf(e.id), role: str(e.role), company: str(e.company), location: str(e.location), start: str(e.start), end: str(e.end), bullets: strList(e.bullets, MAX_BULLETS),
    })),
    education: objects(r.education).map((e) => ({
      id: idOf(e.id), school: str(e.school), degree: str(e.degree), start: str(e.start), end: str(e.end), details: str(e.details),
    })),
    projects: objects(r.projects).map((e) => ({ id: idOf(e.id), name: str(e.name), link: str(e.link), bullets: strList(e.bullets, MAX_BULLETS) })),
    skills: strList(r.skills, MAX_SKILLS),
    certifications: objects(r.certifications).map((e) => ({ id: idOf(e.id), name: str(e.name), issuer: str(e.issuer), year: str(e.year) })),
    languages: objects(r.languages).map((e) => ({ id: idOf(e.id), name: str(e.name), level: str(e.level) })),
    volunteering: objects(r.volunteering).map((e) => ({
      id: idOf(e.id), role: str(e.role), org: str(e.org), start: str(e.start), end: str(e.end), bullets: strList(e.bullets, MAX_BULLETS),
    })),
    awards: objects(r.awards).map((e) => ({ id: idOf(e.id), title: str(e.title), issuer: str(e.issuer), year: str(e.year) })),
    customSections: objects(r.customSections).map((e) => ({ id: idOf(e.id), title: str(e.title), lines: strList(e.lines, MAX_BULLETS) })),
    order: sectionIds(r.order, DEFAULT_ORDER),
    hidden: sectionIds(r.hidden, []),
  };
};

export const loadCv = (store: Store | undefined = defaultStore()): CvData | undefined => {
  try {
    const raw = store?.getItem(KEY);
    return raw ? sanitizeCv(JSON.parse(raw)) : undefined;
  } catch {
    return undefined;
  }
};

/** Returns false if the browser refused to store it (private mode, quota). The editor still works in memory. */
export const saveCv = (cv: CvData, store: Store | undefined = defaultStore()): boolean => {
  try {
    store?.setItem(KEY, JSON.stringify(cv));
    return Boolean(store);
  } catch {
    return false;
  }
};
