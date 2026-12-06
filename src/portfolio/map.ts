import { emptyPortfolio } from "./types";
import type { PortfolioData, PortfolioProject } from "./types";
import type { CvData } from "../cv/types";
import { newId } from "../cv/types";
import { extractContacts as extractCvContacts } from "../cv/import";

export type ExtractedContacts = { fullName: string; email: string; phone: string; links: string[]; address: string };

/**
 * Contact extraction reuses the CV import flow's extractor
 * (src/cv/import.ts): email, phone and links found in the browser, plus the
 * name/address candidates from the first lines. Nothing here sends anything
 * anywhere; the AI import task only ever receives the remaining text with
 * these lines removed (see prepareImportText in src/cv/import.ts).
 */
export const extractContacts = (text: string): ExtractedContacts => {
  const c = extractCvContacts(text);
  return { fullName: c.fullName, email: c.email, phone: c.phone, links: c.links, address: c.address };
};

/** Sorts an extracted link into a portfolio contact slot by its host. */
export const linkSlot = (url: string): "linkedin" | "github" | "x" | "contra" | "website" | null => {
  const lower = url.toLowerCase();
  if (lower.includes("linkedin.com")) return "linkedin";
  if (lower.includes("github.com")) return "github";
  if (lower.includes("x.com") || lower.includes("twitter.com")) return "x";
  if (lower.includes("contra.com")) return "contra";
  if (/^(https?:\/\/|www\.)/.test(lower)) return "website";
  return null;
};

/**
 * Maps an editor CV onto a portfolio. Skills become one group per CV skill
 * list entry is impossible to know, so skills land in a single "Skills" group
 * the user can split in the editor. Projects keep their bullets as the
 * summary source; experience bullets become achievements. Contact links are
 * sorted into their slots; phone and email stay hidden by default.
 */
export const cvToPortfolio = (cv: CvData): PortfolioData => {
  const p = emptyPortfolio();
  p.name = cv.profile.fullName;
  p.bio = cv.summary;
  p.contact.email = cv.profile.email;
  p.contact.phone = cv.profile.phone;
  p.contact.showEmail = false;
  p.contact.showPhone = false;
  for (const link of cv.profile.links) {
    const slot = linkSlot(link);
    if (slot === "linkedin" && !p.contact.linkedin) p.contact.linkedin = link;
    else if (slot === "github" && !p.contact.github) p.contact.github = link;
    else if (slot === "x" && !p.contact.x) p.contact.x = link;
    else if (slot === "contra" && !p.contact.contra) p.contact.contra = link;
    else if (slot === "website" && !p.contact.website) p.contact.website = link;
  }
  p.location = cv.profile.address;
  if (cv.skills.length > 0) p.skills = [{ id: newId(), name: "Skills", skills: [...cv.skills], level: "" }];
  p.experience = cv.experience.map((e) => ({
    id: newId(), role: e.role, company: e.company, location: e.location, start: e.start, end: e.end,
    achievements: [...e.bullets].filter((b) => b.trim()),
  }));
  p.projects = cv.projects.map((pr) => ({
    id: newId(), title: pr.name, summary: pr.bullets.join(" "), problem: "", built: pr.bullets.join(" "),
    stack: [], result: "", liveUrl: pr.link, repoUrl: "", coverKey: "", screenshotKeys: [],
  }));
  p.education = cv.education.map((e) => ({
    id: newId(), school: e.school, degree: e.degree, start: e.start, end: e.end, details: e.details,
  }));
  p.certificates = cv.certifications.map((c) => ({ id: newId(), name: c.name, issuer: c.issuer, year: c.year }));
  p.languages = cv.languages.map((l) => ({ name: l.name, level: l.level }));
  return p;
};

/**
 * The exact text sent to the AI for a portfolio task. Photos are storage keys
 * only and are never included: this function only ever sees text fields, so a
 * stored photo (a Blob in IndexedDB, or a data URL in memory) cannot leak
 * into an AI request body through it.
 */
export const portfolioAiText = (p: PortfolioData): string => {
  const lines: string[] = [];
  if (p.name) lines.push(`Name: ${p.name}`);
  if (p.headline) lines.push(`Headline: ${p.headline}`);
  if (p.location) lines.push(`Location: ${p.location}`);
  if (p.bio) lines.push(`Bio: ${p.bio}`);
  for (const g of p.skills) if (g.skills.length) lines.push(`Skills (${g.name}): ${g.skills.join(", ")}`);
  for (const e of p.experience) {
    lines.push(`Experience: ${e.role} at ${e.company} (${e.start} - ${e.end})`);
    for (const a of e.achievements) lines.push(`- ${a}`);
  }
  for (const pr of p.projects) {
    lines.push(`Project: ${pr.title} - ${pr.summary}`);
    if (pr.stack.length) lines.push(`Stack: ${pr.stack.join(", ")}`);
  }
  return lines.join("\n");
};

/** Input for the "Suggest project order" task: "- Title — summary" lines, then the job post. */
export const portfolioOrderInput = (projects: PortfolioProject[], jobPost: string): string => {
  const lines = projects.map((pr) => `- ${pr.title} — ${pr.summary || pr.problem || "No summary yet."}`);
  return [...lines, "--- JOB ---", jobPost.trim()].join("\n");
};

/** Input for the "Turn this project into a case study" task. */
export const portfolioCaseStudyInput = (pr: PortfolioProject): string =>
  [
    `Title: ${pr.title}`,
    pr.summary ? `Summary: ${pr.summary}` : "",
    pr.problem ? `Problem: ${pr.problem}` : "",
    pr.built ? `Built: ${pr.built}` : "",
    pr.stack.length ? `Stack: ${pr.stack.join(", ")}` : "",
    pr.result ? `Result: ${pr.result}` : "",
  ].filter(Boolean).join("\n");

/** Parses a case-study reply ("Problem / What I built / Result" headings) back into project fields. */
export const parseCaseStudy = (text: string): { problem: string; built: string; result: string } => {
  const out = { problem: "", built: "", result: "" };
  const sections: Array<[string, keyof typeof out]> = [
    ["Problem", "problem"],
    ["What I built", "built"],
    ["Result", "result"],
  ];
  const lines = text.split("\n");
  let current: keyof typeof out | null = null;
  const buf: Record<keyof typeof out, string[]> = { problem: [], built: [], result: [] };
  for (const line of lines) {
    const trimmed = line.trim();
    const hit = sections.find(([h]) => h === trimmed);
    if (hit) {
      current = hit[1];
      continue;
    }
    if (current && trimmed) buf[current].push(trimmed);
  }
  for (const key of Object.keys(out) as Array<keyof typeof out>) out[key] = buf[key].join(" ");
  return out;
};
