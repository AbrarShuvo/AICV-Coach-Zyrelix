import { newId } from "../cv/types";

/** One portfolio section id, in display order. */
export type PortfolioSectionId =
  | "about"
  | "skills"
  | "experience"
  | "projects"
  | "education"
  | "services"
  | "testimonials"
  | "contact";

export const PORTFOLIO_SECTIONS: PortfolioSectionId[] = [
  "about",
  "skills",
  "experience",
  "projects",
  "education",
  "services",
  "testimonials",
  "contact",
];

export const PORTFOLIO_SECTION_LABELS: Record<PortfolioSectionId, string> = {
  about: "About",
  skills: "Skills",
  experience: "Experience",
  projects: "Projects",
  education: "Education",
  services: "Services",
  testimonials: "Testimonials",
  contact: "Contact & links",
};

export type SkillGroup = { id: string; name: string; skills: string[]; level?: string };

export type PortfolioExperience = {
  id: string;
  role: string;
  company: string;
  location: string;
  start: string;
  end: string;
  achievements: string[];
};

export type PortfolioProject = {
  id: string;
  title: string;
  summary: string;
  problem: string;
  built: string;
  stack: string[];
  result: string;
  liveUrl: string;
  repoUrl: string;
  /** Storage keys (IndexedDB) for the cover image and screenshots, never URLs. */
  coverKey: string;
  screenshotKeys: string[];
};

export type PortfolioEducation = {
  id: string;
  school: string;
  degree: string;
  start: string;
  end: string;
  details: string;
};

export type PortfolioCertificate = { id: string; name: string; issuer: string; year: string };

export type PortfolioTestimonial = { id: string; quote: string; name: string; role: string };

export type PortfolioLink = { label: string; url: string };

export type PortfolioContact = {
  email: string;
  phone: string;
  linkedin: string;
  github: string;
  x: string;
  contra: string;
  website: string;
  resumeUrl: string;
  /** Per-field visibility: phone and email are hidden by default. */
  showEmail: boolean;
  showPhone: boolean;
};

export type PortfolioTheme = {
  /** One of the six accent presets (same hues as the CV design panel). */
  accent: string;
  /** Portfolio light/dark — Template 1 ships light; dark is a preview/export option. */
  mode: "light" | "dark";
  /** Font pairs: "blog" (Plus Jakarta Sans), "coach" (Instrument Sans + Fraunces), "mono" (JetBrains Mono headings), "elias" (Inter 900 + Figtree + IBM Plex Mono — forced by Templates 2 and 3; "blog" is forced by Template 4). */
  fonts: "blog" | "coach" | "mono" | "elias";
};

/** Portfolio templates. Templates 2, 3 and 4 force their own fixed palette and fonts. */
export type PortfolioTemplateId = "abrar-blog-light" | "elias-editorial" | "dark-studio" | "bento-glass";

export const PORTFOLIO_TEMPLATES: { id: PortfolioTemplateId; name: string; description: string }[] = [
  { id: "abrar-blog-light", name: "Blog, light", description: "Bento grid, lemon CTA, dark footer with a giant wordmark." },
  { id: "elias-editorial", name: "Editorial", description: "Paper editorial hero: giant two-line name, hardcover projects, a letter to tomorrow." },
  { id: "dark-studio", name: "Dark Studio", description: "Black canvas, giant left-aligned name, large project tiles, green accents." },
  { id: "bento-glass", name: "Bento", description: "Glass bento grid: white canvas, glass tiles, soft solid tints, violet accent." },
];

export const ACCENT_PRESETS: { id: string; label: string; value: string; deep: string }[] = [
  { id: "violet", label: "Violet", value: "#5b29fe", deep: "#4a23cc" },
  { id: "green", label: "Green", value: "#0f5132", deep: "#0b3d26" },
  { id: "orange", label: "Orange", value: "#c2410c", deep: "#9a3412" },
  { id: "blue", label: "Blue", value: "#1d4ed8", deep: "#1e40af" },
  { id: "rose", label: "Rose", value: "#be123c", deep: "#9f1239" },
  { id: "teal", label: "Teal", value: "#0f766e", deep: "#115e59" },
];

export type PortfolioData = {
  name: string;
  headline: string;
  location: string;
  bio: string;
  /** IndexedDB key for the profile photo. Never a data URL, never sent to AI. */
  photoKey: string;
  contact: PortfolioContact;
  skills: SkillGroup[];
  experience: PortfolioExperience[];
  projects: PortfolioProject[];
  education: PortfolioEducation[];
  certificates: PortfolioCertificate[];
  services: string[];
  testimonials: PortfolioTestimonial[];
  languages: { name: string; level: string }[];
  availability: string;
  ctaText: string;
  order: PortfolioSectionId[];
  hidden: PortfolioSectionId[];
  theme: PortfolioTheme;
  template: PortfolioTemplateId;
};

export const emptyPortfolioContact = (): PortfolioContact => ({
  email: "",
  phone: "",
  linkedin: "",
  github: "",
  x: "",
  contra: "",
  website: "",
  resumeUrl: "",
  showEmail: false,
  showPhone: false,
});

export const emptyPortfolio = (): PortfolioData => ({
  name: "",
  headline: "",
  location: "",
  bio: "",
  photoKey: "",
  contact: emptyPortfolioContact(),
  skills: [],
  experience: [],
  projects: [],
  education: [],
  certificates: [],
  services: [],
  testimonials: [],
  languages: [],
  availability: "",
  ctaText: "Get in touch",
  order: [...PORTFOLIO_SECTIONS],
  hidden: [],
  theme: { accent: "#5b29fe", mode: "light", fonts: "blog" },
  template: "abrar-blog-light",
});

export const emptySkillGroup = (): SkillGroup => ({ id: newId(), name: "", skills: [], level: "" });
export const emptyPortfolioExperience = (): PortfolioExperience => ({
  id: newId(), role: "", company: "", location: "", start: "", end: "", achievements: [""],
});
export const emptyPortfolioProject = (): PortfolioProject => ({
  id: newId(), title: "", summary: "", problem: "", built: "", stack: [], result: "", liveUrl: "", repoUrl: "", coverKey: "", screenshotKeys: [],
});
export const emptyPortfolioEducation = (): PortfolioEducation => ({
  id: newId(), school: "", degree: "", start: "", end: "", details: "",
});
export const emptyPortfolioCertificate = (): PortfolioCertificate => ({ id: newId(), name: "", issuer: "", year: "" });
export const emptyPortfolioTestimonial = (): PortfolioTestimonial => ({ id: newId(), quote: "", name: "", role: "" });

export const isPortfolioEmpty = (p: PortfolioData): boolean =>
  !p.name.trim() && !p.headline.trim() && !p.bio.trim() && p.projects.length === 0 && p.experience.length === 0 && p.skills.length === 0;

/** Whether a portfolio section has content, for the rail completion dot. Pure. */
export const portfolioSectionComplete = (p: PortfolioData, id: PortfolioSectionId): boolean => {
  switch (id) {
    case "about":
      return p.name.trim() !== "" && p.bio.trim() !== "";
    case "skills":
      return p.skills.some((g) => g.skills.length > 0);
    case "experience":
      return p.experience.length > 0;
    case "projects":
      return p.projects.length > 0;
    case "education":
      return p.education.length > 0 || p.certificates.length > 0;
    case "services":
      return p.services.length > 0;
    case "testimonials":
      return p.testimonials.length > 0;
    case "contact":
      return p.contact.email.trim() !== "" || p.contact.linkedin.trim() !== "" || p.contact.github.trim() !== "";
  }
};

/** Section order with unknown ids dropped and missing sections appended. */
export const resolvePortfolioOrder = (p: PortfolioData): PortfolioSectionId[] => {
  const known = new Set<PortfolioSectionId>(PORTFOLIO_SECTIONS);
  const seen = new Set<PortfolioSectionId>();
  const out: PortfolioSectionId[] = [];
  for (const id of p.order) {
    if (!known.has(id) || seen.has(id)) continue;
    seen.add(id);
    out.push(id);
  }
  for (const id of PORTFOLIO_SECTIONS) if (!seen.has(id)) out.push(id);
  return out;
};

export const visiblePortfolioSections = (p: PortfolioData): PortfolioSectionId[] => {
  const hidden = new Set(p.hidden);
  return resolvePortfolioOrder(p).filter((id) => !hidden.has(id));
};

export type PortfolioValidationIssue = { field: string; message: string };

/**
 * Form validation for the guided wizard and the editor. A portfolio needs a
 * name and at least one project or one experience entry to be worth exporting.
 */
export const validatePortfolio = (p: PortfolioData): PortfolioValidationIssue[] => {
  const issues: PortfolioValidationIssue[] = [];
  if (!p.name.trim()) issues.push({ field: "name", message: "Add your name." });
  if (!p.headline.trim()) issues.push({ field: "headline", message: "Add a headline." });
  if (p.projects.length === 0 && p.experience.length === 0) {
    issues.push({ field: "projects", message: "Add at least one project or one experience entry." });
  }
  for (const pr of p.projects) {
    if (pr.title.trim() && !pr.summary.trim()) issues.push({ field: `project:${pr.id}`, message: `“${pr.title}” needs a short summary.` });
    for (const url of [pr.liveUrl, pr.repoUrl]) {
      if (url.trim() && !/^https?:\/\//i.test(url.trim()) && !/^[a-z0-9-]+(\.[a-z0-9-]+)+(\/\S*)?$/i.test(url.trim())) {
        issues.push({ field: `project:${pr.id}`, message: `“${pr.title}” has a link that does not look like a URL.` });
      }
    }
  }
  for (const t of p.testimonials) {
    if (t.quote.trim() && (!t.name.trim() || !t.role.trim())) {
      issues.push({ field: `testimonial:${t.id}`, message: "A testimonial needs the person's name and role — real testimonials only." });
    }
  }
  const email = p.contact.email.trim();
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) issues.push({ field: "email", message: "That email address does not look right." });
  return issues;
};
