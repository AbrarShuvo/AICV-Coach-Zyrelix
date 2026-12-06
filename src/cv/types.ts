import type { Profile } from "../ai/types";

export type Experience = {
  id: string;
  role: string;
  company: string;
  location: string;
  start: string;
  end: string;
  bullets: string[];
};

export type Education = {
  id: string;
  school: string;
  degree: string;
  start: string;
  end: string;
  details: string;
};

export type Project = {
  id: string;
  name: string;
  link: string;
  bullets: string[];
};

export type Certification = {
  id: string;
  name: string;
  issuer: string;
  year: string;
};

export type LanguageItem = {
  id: string;
  name: string;
  level: string;
};

export type Volunteering = {
  id: string;
  role: string;
  org: string;
  start: string;
  end: string;
  bullets: string[];
};

export type Award = {
  id: string;
  title: string;
  issuer: string;
  year: string;
};

export type CustomSection = {
  id: string;
  title: string;
  lines: string[];
};

export type CvData = {
  profile: Profile;
  summary: string;
  experience: Experience[];
  education: Education[];
  projects: Project[];
  skills: string[];
  certifications: Certification[];
  languages: LanguageItem[];
  volunteering: Volunteering[];
  awards: Award[];
  customSections: CustomSection[];
  /** Section order below the pinned Profile, in display order. */
  order: SectionId[];
  /** Section ids the user hid. Hidden sections render nowhere and export nowhere. */
  hidden: SectionId[];
};

export type SectionKey =
  | "profile"
  | "summary"
  | "experience"
  | "education"
  | "projects"
  | "skills"
  | "certifications"
  | "languages"
  | "volunteering"
  | "awards";

/** A reorderable, hideable section: a built-in key, or `custom:<id>` for a user section. Profile is pinned and never appears here. */
export type SectionId = SectionKey | `custom:${string}`;

export const SECTION_LABELS: Record<SectionKey, string> = {
  profile: "Profile",
  summary: "Summary",
  experience: "Experience",
  education: "Education",
  projects: "Projects",
  skills: "Skills",
  certifications: "Certifications",
  languages: "Languages",
  volunteering: "Volunteering",
  awards: "Awards",
};

export const DEFAULT_ORDER: SectionId[] = [
  "summary",
  "experience",
  "education",
  "projects",
  "skills",
  "certifications",
  "languages",
  "volunteering",
  "awards",
];

/** Order with any missing sections appended (new custom sections land at the end) and unknown ids dropped. */
export const resolveOrder = (cv: CvData): SectionId[] => {
  const known = new Set<SectionId>([...DEFAULT_ORDER, ...cv.customSections.map((c) => `custom:${c.id}` as SectionId)]);
  const seen = new Set<SectionId>();
  const out: SectionId[] = [];
  for (const id of cv.order) {
    if (id === "profile" || !known.has(id) || seen.has(id)) continue;
    seen.add(id);
    out.push(id);
  }
  for (const id of known) if (!seen.has(id)) out.push(id);
  return out;
};

/** Sections to render, in order, minus the hidden ones. */
export const visibleSections = (cv: CvData): SectionId[] => {
  const hidden = new Set(cv.hidden);
  return resolveOrder(cv).filter((id) => !hidden.has(id));
};

export const newId = (): string => Math.random().toString(36).slice(2, 10);

export const emptyCv = (): CvData => ({
  profile: { fullName: "", email: "", phone: "", links: [], address: "" },
  summary: "",
  experience: [],
  education: [],
  projects: [],
  skills: [],
  certifications: [],
  languages: [],
  volunteering: [],
  awards: [],
  customSections: [],
  order: [...DEFAULT_ORDER],
  hidden: [],
});

export const emptyExperience = (): Experience => ({
  id: newId(), role: "", company: "", location: "", start: "", end: "", bullets: [""],
});
export const emptyEducation = (): Education => ({
  id: newId(), school: "", degree: "", start: "", end: "", details: "",
});
export const emptyProject = (): Project => ({ id: newId(), name: "", link: "", bullets: [""] });
export const emptyCertification = (): Certification => ({ id: newId(), name: "", issuer: "", year: "" });
export const emptyLanguage = (): LanguageItem => ({ id: newId(), name: "", level: "" });
export const emptyVolunteering = (): Volunteering => ({ id: newId(), role: "", org: "", start: "", end: "", bullets: [""] });
export const emptyAward = (): Award => ({ id: newId(), title: "", issuer: "", year: "" });
export const emptyCustomSection = (): CustomSection => ({ id: newId(), title: "", lines: [""] });

/** True when nothing has been entered yet (used for the first-run state). */
export const isCvEmpty = (cv: CvData): boolean =>
  !cv.profile.fullName.trim() &&
  !cv.profile.email.trim() &&
  !cv.profile.phone.trim() &&
  !cv.profile.address.trim() &&
  cv.profile.links.length === 0 &&
  !cv.summary.trim() &&
  cv.experience.length === 0 &&
  cv.education.length === 0 &&
  cv.projects.length === 0 &&
  cv.skills.length === 0 &&
  cv.certifications.length === 0 &&
  cv.languages.length === 0 &&
  cv.volunteering.length === 0 &&
  cv.awards.length === 0 &&
  cv.customSections.length === 0;
