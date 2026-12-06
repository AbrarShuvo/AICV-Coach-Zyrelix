import type { Profile } from "../ai/types";

/** Entirely fictional person, employers and contact details. Safe to ship in the repo and the demo. */
export const SAMPLE_PROFILE: Profile = {
  fullName: "Jordan Rivera",
  email: "jordan.rivera@example.com",
  phone: "+1 555 010 4477",
  links: ["linkedin.com/in/jordan-rivera-demo", "github.com/jordan-rivera-demo"],
  address: "12 Example Street, Springfield",
};

export const SAMPLE_BULLETS: string[] = [
  "was responsible for making reports for the sales team every week",
  "helped with customer questions on the helpdesk",
  "worked on a project to clean data using Excel",
];
