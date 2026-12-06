import { cvToPortfolio } from "./map";
import type { PortfolioData } from "./types";
import { sampleCv } from "../cv/sample";

/**
 * Sample portfolio, built from the sample CV (fictional person Jordan
 * Rivera). Used for the editor's "Load sample" path and for screenshots.
 * Projects get case-study fields so the template renders fully.
 */
export const samplePortfolio = (): PortfolioData => {
  const p = cvToPortfolio(sampleCv());
  p.headline = "Data analyst who turns messy data into clear decisions.";
  p.bio = "I'm Jordan Rivera, a data analyst who turns messy spreadsheets into reports people actually read. I build small Python tools that take repetitive work off a team's plate — one real problem at a time.";
  p.location = "Springfield";
  p.availability = "Available for freelance data work from January 2027.";
  p.ctaText = "Let's build something useful";
  if (p.projects[0]) {
    p.projects[0].problem = "The sales team spent every Monday rebuilding the same weekly report by hand in spreadsheets.";
    p.projects[0].built = "Built a Python script that pulls the sales data, cleans it, and emails a one-page summary every Monday morning.";
    p.projects[0].result = "The Monday report now takes minutes instead of a morning, with fewer copy-paste errors.";
    p.projects[0].stack = ["Python", "Pandas", "Excel"];
  }
  if (p.projects[1]) {
    p.projects[1].problem = "Customer questions arrived on three channels and answers depended on who was on shift.";
    p.projects[1].built = "Built a shared helpdesk inbox with canned replies and a small FAQ drawn from past tickets.";
    p.projects[1].result = "First replies got faster and repeat questions dropped.";
    p.projects[1].stack = ["Python", "SQL"];
  } else {
    p.projects.push({
      id: "proj-2", title: "Helpdesk Inbox Cleanup", summary: "A shared inbox with canned replies and an FAQ from past tickets.",
      problem: "Customer questions arrived on three channels and answers depended on who was on shift.",
      built: "Built a shared helpdesk inbox with canned replies and a small FAQ drawn from past tickets.",
      stack: ["Python", "SQL"], result: "First replies got faster and repeat questions dropped.",
      liveUrl: "", repoUrl: "", coverKey: "", screenshotKeys: [],
    });
  }
  if (p.experience[0]) {
    p.experience[0].achievements = [
      "Delivered weekly sales reports for the sales team, improving results by [metric]",
      "Answered customer questions on the helpdesk",
    ];
  }
  p.services = ["Data cleaning & dashboards", "Python automation", "Weekly reporting"];
  p.testimonials = [
    { id: "t1", quote: "Jordan turned our messy spreadsheets into a report we actually read every Monday.", name: "Sam Carter", role: "Sales Lead, Example Co" },
  ];
  return p;
};

/** Minimal profile: no photo, one project — the template must still render cleanly. */
export const minimalPortfolio = (): PortfolioData => {
  const p = samplePortfolio();
  p.photoKey = "";
  p.name = "Alex Doe";
  p.headline = "Junior web developer.";
  p.bio = "I build small, fast websites.";
  p.projects = p.projects.slice(0, 1);
  p.experience = [];
  p.skills = [{ id: "s1", name: "Skills", skills: ["HTML", "CSS"], level: "" }];
  p.testimonials = [];
  p.services = [];
  p.certificates = [];
  p.languages = [];
  return p;
};
