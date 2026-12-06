import { emptyPortfolio, PORTFOLIO_SECTIONS, PORTFOLIO_TEMPLATES } from "./types";
import type { PortfolioData, PortfolioSectionId, PortfolioTemplateId, PortfolioTheme } from "./types";
import { newId } from "../cv/types";

const KEY = "ai-cv-coach.portfolio.v1";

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

const str = (v: unknown): string => (typeof v === "string" ? v.slice(0, MAX_FIELD) : "");
const strList = (v: unknown, max: number): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").map((x) => x.slice(0, MAX_FIELD)).slice(0, max) : [];
const objects = (v: unknown): Record<string, unknown>[] =>
  Array.isArray(v) ? v.filter((x): x is Record<string, unknown> => Boolean(x) && typeof x === "object" && !Array.isArray(x)).slice(0, MAX_ENTRIES) : [];
const idOf = (v: unknown): string => (typeof v === "string" && v ? v.slice(0, 40) : newId());
const bool = (v: unknown, fallback: boolean): boolean => (typeof v === "boolean" ? v : fallback);

/** Turns anything (saved data, an imported JSON file) into a valid PortfolioData. Never throws. */
export const sanitizePortfolio = (raw: unknown): PortfolioData => {
  const base = emptyPortfolio();
  if (!raw || typeof raw !== "object") return base;
  const r = raw as Record<string, unknown>;
  const c = (r.contact && typeof r.contact === "object" ? r.contact : {}) as Record<string, unknown>;
  const t = (r.theme && typeof r.theme === "object" ? r.theme : {}) as Record<string, unknown>;
  const orderRaw = Array.isArray(r.order) ? r.order.filter((x): x is PortfolioSectionId => typeof x === "string" && (PORTFOLIO_SECTIONS as readonly string[]).includes(x)) : [];
  const hiddenRaw = Array.isArray(r.hidden) ? r.hidden.filter((x): x is PortfolioSectionId => typeof x === "string" && (PORTFOLIO_SECTIONS as readonly string[]).includes(x)) : [];
  const theme: PortfolioTheme = {
    accent: typeof t.accent === "string" && /^#[0-9a-fA-F]{6}$/.test(t.accent) ? t.accent : base.theme.accent,
    mode: t.mode === "dark" ? "dark" : "light",
    fonts: t.fonts === "coach" || t.fonts === "mono" || t.fonts === "elias" ? t.fonts : "blog",
  };
  // Old saves have no template: they are Template 1. Templates 2 and 3 force
  // the "elias" font set; Template 4 forces "blog".
  const template: PortfolioTemplateId = (PORTFOLIO_TEMPLATES as readonly { id: string }[]).some((x) => x.id === r.template)
    ? (r.template as PortfolioTemplateId)
    : "abrar-blog-light";
  if (template === "elias-editorial" || template === "dark-studio") theme.fonts = "elias";
  if (template === "bento-glass") theme.fonts = "blog";
  return {
    name: str(r.name),
    headline: str(r.headline),
    location: str(r.location),
    bio: str(r.bio),
    photoKey: str(r.photoKey),
    contact: {
      email: str(c.email),
      phone: str(c.phone),
      linkedin: str(c.linkedin),
      github: str(c.github),
      x: str(c.x),
      contra: str(c.contra),
      website: str(c.website),
      resumeUrl: str(c.resumeUrl),
      showEmail: bool(c.showEmail, false),
      showPhone: bool(c.showPhone, false),
    },
    skills: objects(r.skills).map((g) => ({ id: idOf(g.id), name: str(g.name), skills: strList(g.skills, MAX_ENTRIES), level: str(g.level) })),
    experience: objects(r.experience).map((e) => ({
      id: idOf(e.id), role: str(e.role), company: str(e.company), location: str(e.location), start: str(e.start), end: str(e.end),
      achievements: strList(e.achievements, 100),
    })),
    projects: objects(r.projects).map((p) => ({
      id: idOf(p.id), title: str(p.title), summary: str(p.summary), problem: str(p.problem), built: str(p.built),
      stack: strList(p.stack, MAX_ENTRIES), result: str(p.result), liveUrl: str(p.liveUrl), repoUrl: str(p.repoUrl),
      coverKey: str(p.coverKey), screenshotKeys: strList(p.screenshotKeys, 4),
    })),
    education: objects(r.education).map((e) => ({
      id: idOf(e.id), school: str(e.school), degree: str(e.degree), start: str(e.start), end: str(e.end), details: str(e.details),
    })),
    certificates: objects(r.certificates).map((e) => ({ id: idOf(e.id), name: str(e.name), issuer: str(e.issuer), year: str(e.year) })),
    services: strList(r.services, MAX_ENTRIES),
    testimonials: objects(r.testimonials).map((e) => ({ id: idOf(e.id), quote: str(e.quote), name: str(e.name), role: str(e.role) })),
    languages: objects(r.languages).map((e) => ({ name: str(e.name), level: str(e.level) })),
    availability: str(r.availability),
    ctaText: str(r.ctaText) || base.ctaText,
    order: orderRaw.length ? orderRaw : [...PORTFOLIO_SECTIONS],
    hidden: hiddenRaw,
    theme,
    template,
  };
};

export const loadPortfolio = (store: Store | undefined = defaultStore()): PortfolioData | undefined => {
  try {
    const raw = store?.getItem(KEY);
    return raw ? sanitizePortfolio(JSON.parse(raw)) : undefined;
  } catch {
    return undefined;
  }
};

export const savePortfolio = (p: PortfolioData, store: Store | undefined = defaultStore()): boolean => {
  try {
    store?.setItem(KEY, JSON.stringify(p));
    return Boolean(store);
  } catch {
    return false;
  }
};

export const portfolioStorageKey = (): string => KEY;
