import type { CvData, SectionKey } from "./types";

/** A section counts as done when it has the minimum a reader needs. Used for completion dots and the checklist. */
export const sectionComplete = (cv: CvData, key: SectionKey): boolean => {
  switch (key) {
    case "profile":
      return Boolean(cv.profile.fullName.trim() && cv.profile.email.trim());
    case "summary":
      return cv.summary.trim().length > 0;
    case "experience":
      return cv.experience.some((e) => (e.role.trim() || e.company.trim()) && e.bullets.some((b) => b.trim()));
    case "education":
      return cv.education.some((e) => e.school.trim() || e.degree.trim());
    case "projects":
      return cv.projects.some((p) => p.name.trim());
    case "skills":
      return cv.skills.length > 0;
    case "certifications":
      return cv.certifications.some((c) => c.name.trim());
    case "languages":
      return cv.languages.some((l) => l.name.trim());
    case "volunteering":
      return cv.volunteering.some((v) => v.role.trim() || v.org.trim());
    case "awards":
      return cv.awards.some((a) => a.title.trim());
  }
};

/** A custom section counts as done when it has a title and at least one line. */
export const customSectionComplete = (cv: CvData, id: string): boolean => {
  const c = cv.customSections.find((x) => x.id === id);
  return Boolean(c && c.title.trim() && c.lines.some((l) => l.trim()));
};

/** One-line label for a collapsed entry card: "Role at Company, dates". */
export const entryTitle = (parts: { role?: string; company?: string; start?: string; end?: string }, fallback: string): string => {
  const role = (parts.role ?? "").trim();
  const company = (parts.company ?? "").trim();
  const dates = [parts.start, parts.end].map((d) => (d ?? "").trim()).filter(Boolean).join(" - ");
  const who = role && company ? `${role} at ${company}` : role || company;
  const text = [who, dates].filter(Boolean).join(", ");
  return text || fallback;
};
