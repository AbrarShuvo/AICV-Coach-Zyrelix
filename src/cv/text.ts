import { visibleSections } from "./types";
import type { CvData, SectionId } from "./types";

const dates = (start: string, end: string): string => [start, end].filter(Boolean).join(" - ");

const line = (parts: string[]): string => parts.filter((p) => p.trim()).join(" | ");

/** Plain-text rendering of one section, in reading order. */
const sectionText = (cv: CvData, id: SectionId): string[] => {
  switch (id) {
    case "summary":
      return cv.summary.trim() ? ["SUMMARY", cv.summary.trim()] : [];
    case "experience": {
      if (!cv.experience.length) return [];
      const out = ["EXPERIENCE"];
      for (const e of cv.experience) {
        const head = line([e.role, e.company, e.location, dates(e.start, e.end)]);
        if (head) out.push(head);
        e.bullets.filter((b) => b.trim()).forEach((b) => out.push(`- ${b.trim()}`));
      }
      return out;
    }
    case "education": {
      if (!cv.education.length) return [];
      const out = ["EDUCATION"];
      for (const e of cv.education) {
        const head = line([e.degree, e.school, dates(e.start, e.end)]);
        if (head) out.push(head);
        if (e.details.trim()) out.push(e.details.trim());
      }
      return out;
    }
    case "projects": {
      if (!cv.projects.length) return [];
      const out = ["PROJECTS"];
      for (const pr of cv.projects) {
        const head = line([pr.name, pr.link]);
        if (head) out.push(head);
        pr.bullets.filter((b) => b.trim()).forEach((b) => out.push(`- ${b.trim()}`));
      }
      return out;
    }
    case "skills": {
      const skills = cv.skills.map((s) => s.trim()).filter(Boolean);
      return skills.length ? ["SKILLS", skills.join(", ")] : [];
    }
    case "certifications": {
      if (!cv.certifications.length) return [];
      const out = ["CERTIFICATIONS"];
      for (const c of cv.certifications) {
        const head = line([c.name, c.issuer, c.year]);
        if (head) out.push(head);
      }
      return out;
    }
    case "languages": {
      if (!cv.languages.length) return [];
      return ["LANGUAGES", cv.languages.map((l) => line([l.name, l.level])).filter(Boolean).join(", ")];
    }
    case "volunteering": {
      if (!cv.volunteering.length) return [];
      const out = ["VOLUNTEERING"];
      for (const v of cv.volunteering) {
        const head = line([v.role, v.org, dates(v.start, v.end)]);
        if (head) out.push(head);
        v.bullets.filter((b) => b.trim()).forEach((b) => out.push(`- ${b.trim()}`));
      }
      return out;
    }
    case "awards": {
      if (!cv.awards.length) return [];
      const out = ["AWARDS"];
      for (const a of cv.awards) {
        const head = line([a.title, a.issuer, a.year]);
        if (head) out.push(head);
      }
      return out;
    }
    default: {
      // Custom section: `custom:<id>`.
      const custom = cv.customSections.find((c) => `custom:${c.id}` === id);
      if (!custom) return [];
      const lines = custom.lines.map((l) => l.trim()).filter(Boolean);
      if (!custom.title.trim() && lines.length === 0) return [];
      return [custom.title.trim().toUpperCase() || "SECTION", ...lines.map((l) => `- ${l}`)];
    }
  }
};

/** Plain-text rendering of the CV, in reading order. Used for tailoring input and the "what an ATS reads" view. */
export const cvToPlainText = (cv: CvData): string => {
  const out: string[] = [];
  const p = cv.profile;
  if (p.fullName.trim()) out.push(p.fullName.trim());
  const contact = line([p.email, p.phone, p.address, ...p.links]);
  if (contact) out.push(contact);

  for (const id of visibleSections(cv)) {
    const lines = sectionText(cv, id);
    if (lines.length) out.push("", ...lines);
  }

  return out.join("\n").trim();
};

/** Facts only (no name or contact details) for the summary task, so nothing personal is needed to write one. */
export const summaryFacts = (cv: CvData): string => {
  const parts: string[] = [];
  const roles = cv.experience
    .filter((e) => e.role.trim() || e.company.trim())
    .map((e) => [e.role.trim(), e.company.trim() && `at ${e.company.trim()}`].filter(Boolean).join(" "));
  if (roles.length) parts.push(`Roles: ${roles.join("; ")}.`);
  const edu = cv.education
    .filter((e) => e.degree.trim() || e.school.trim())
    .map((e) => [e.degree.trim(), e.school.trim()].filter(Boolean).join(", "));
  if (edu.length) parts.push(`Education: ${edu.join("; ")}.`);
  const projects = cv.projects.map((p) => p.name.trim()).filter(Boolean);
  if (projects.length) parts.push(`Projects: ${projects.join("; ")}.`);
  const skills = cv.skills.map((s) => s.trim()).filter(Boolean);
  if (skills.length) parts.push(`Skills: ${skills.join(", ")}.`);
  return parts.join(" ");
};
