import { SAMPLE_PROFILE } from "../data/sample-cv";
import { DEFAULT_ORDER } from "./types";
import type { CvData } from "./types";

/** Entirely fictional person and employers. A deliberately weak CV, so the coach has something to improve. */
export const sampleCv = (): CvData => ({
  profile: { ...SAMPLE_PROFILE, links: [...SAMPLE_PROFILE.links] },
  summary:
    "Sales Support Assistant at Northwind Demo Co., with a BSc in Data Science from Example State University. Experienced in weekly sales reporting, helpdesk support and cleaning data in Excel, with skills in SQL, Python and data cleaning; made a Campus Bike Share Dashboard showing bike usage by day.",
  experience: [
    {
      id: "exp-1",
      role: "Sales Support Assistant",
      company: "Northwind Demo Co.",
      location: "Springfield",
      start: "Jun 2024",
      end: "Present",
      bullets: [
        "was responsible for making reports for the sales team every week",
        "helped with customer questions on the helpdesk",
        "worked on a project to clean data using Excel",
      ],
    },
    {
      id: "exp-2",
      role: "Intern",
      company: "Contoso Sample Ltd.",
      location: "Remote",
      start: "Jan 2024",
      end: "May 2024",
      bullets: ["did research for the marketing team and wrote some summaries"],
    },
  ],
  education: [
    {
      id: "edu-1",
      school: "Example State University",
      degree: "BSc Data Science",
      start: "2022",
      end: "2026",
      details: "Relevant coursework: Statistics, Databases, Machine Learning",
    },
  ],
  projects: [
    {
      id: "proj-1",
      name: "Campus Bike Share Dashboard",
      link: "",
      bullets: ["made a dashboard to show bike usage by day"],
    },
  ],
  skills: ["Excel", "SQL", "Python", "Data cleaning", "Communication"],
  certifications: [],
  languages: [],
  volunteering: [],
  awards: [],
  customSections: [],
  order: [...DEFAULT_ORDER],
  hidden: [],
});
