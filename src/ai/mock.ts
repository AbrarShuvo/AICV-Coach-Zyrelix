import type { Backend, TaskKind } from "./types";

/** Fake AI for trying the app without an API key. Never used unless VITE_USE_MOCK=1. */
export const isMock = (): boolean => import.meta.env.VITE_USE_MOCK === "1";

const WEAK_OPENERS = /^(was responsible for|responsible for|helped with|helped|worked on|did|made)\s+/i;

const fakeReply = (task: TaskKind, input: string): string => {
  if (task === "tailor") {
    // Demo reply for a per-keyword fit check ("Where could this honestly go?").
    // Quotes the first existing bullet and names the keyword inside that same
    // bullet, so the Accept path can be exercised in demo mode. No new
    // achievement is invented; the rewording keeps the bullet's own words.
    if (/^KEYWORD:/i.test(input)) {
      const lines = input.split("\n");
      const keyword = (lines[0] ?? "").replace(/^KEYWORD:\s*/i, "").trim();
      const bullets: string[] = [];
      const start = lines.findIndex((l) => l.trim() === "EXISTING BULLETS:");
      if (start >= 0) {
        for (const l of lines.slice(start + 1)) {
          if (!l.startsWith("- ")) break;
          const b = l.slice(2).trim();
          if (b && b !== "(none)") bullets.push(b);
        }
      }
      const first = bullets[0] ?? "";
      if (!keyword || !first || first.toLowerCase().includes(keyword.toLowerCase())) return "NO FIT";
      const reworded = `${first.replace(/\.$/, "")} using ${keyword}`;
      return `KEYWORDS: ${keyword}\nSUGGESTIONS:\n- SOURCE: ${first}\n- REWORDED: ${reworded}`;
    }
    return "KEYWORDS: stakeholder reporting, dashboards, SQL\nSUGGESTIONS:\n- Mention reporting tools you already use in your experience bullets.\n- Move your most relevant project higher up.";
  }
  if (task === "summary") return "Motivated candidate with a track record shown in the details provided. Focused on clear results and steady growth.";
  if (task === "import") {
    // Demo reply in the exact JSON shape the server asks for. No employers,
    // numbers or contact details are invented: only what the input states.
    const firstLine = input.split("\n").map((l) => l.trim()).find(Boolean) ?? "";
    const summary = firstLine ? `CV imported from text starting with ${firstLine.slice(0, 80)}.` : "Imported CV.";
    return JSON.stringify({
      profile: { fullName: "", email: "", phone: "", links: [], address: "" },
      summary,
      experience: [],
      education: [],
      projects: [],
      skills: [],
      certifications: [],
      languages: [],
      volunteering: [],
      awards: [],
    });
  }
  if (task === "portfolio_hero") {
    // Demo hero line from the values in the input, not the labels: "Name:
    // Jordan Rivera" becomes "Jordan Rivera", never "Name:".
    const lines = input.split("\n").map((l) => l.trim());
    const name = lines.find((l) => /^Name:/i.test(l))?.replace(/^Name:\s*/i, "") ?? "";
    const skills = lines.find((l) => /^Skills/i.test(l))?.replace(/^Skills[^:]*:\s*/i, "") ?? "";
    const who = name || skills.split(",")[0]?.trim() || "builder";
    return `I build useful things with ${who}`.slice(0, 90);
  }
  if (task === "portfolio_bio") {
    const sentences = input.split(/(?<=[.!?])\s+/).filter(Boolean);
    return sentences.slice(0, 2).join(" ").slice(0, 400) || "Portfolio bio.";
  }
  if (task === "portfolio_case_study") {
    const titleLine = input.split("\n").find((l) => /^Title:/i.test(l.trim()));
    const title = titleLine?.replace(/^Title:\s*/i, "").trim() ?? input.split("\n").map((l) => l.trim()).find(Boolean) ?? "this project";
    return [
      "Problem",
      `The project ${title} needed a clear solution.`,
      "What I built",
      "Built from the notes provided, keeping the scope small and useful.",
      "Result",
      "The outcome improved results by [metric].",
    ].join("\n");
  }
  if (task === "portfolio_order") {
    const titles = input
      .split("\n")
      .filter((l) => l.startsWith("- "))
      .map((l) => l.slice(2).split(" — ")[0]?.split(" - ")[0]?.trim() ?? "")
      .filter(Boolean);
    return titles.join("\n") || "NO FIT";
  }
  if (task === "cover_letter") {
    return [
      "Dear Hiring Manager,",
      "",
      "I am applying for the role described in the job post. My CV shows experience relevant to the work, and I would welcome the chance to contribute to your team.",
      "",
      "Thank you for considering my application. I look forward to hearing from you.",
      "",
      "Kind regards",
    ].join("\n");
  }
  const rest = input.trim().replace(WEAK_OPENERS, "").replace(/\.$/, "");
  return `Delivered ${rest.charAt(0).toLowerCase()}${rest.slice(1)}, improving results by [metric]`;
};

/** Test hook for demo mode only: set the preference "mockfail" to 1 to see the error and Retry states. */
const shouldFail = (): boolean => {
  try {
    return localStorage.getItem("ai-cv-coach.pref.mockfail") === "1";
  } catch {
    return false;
  }
};

export const mockBackend: Backend = async (task, input) => {
  await new Promise((resolve) => setTimeout(resolve, 700));
  if (shouldFail()) throw new Error("Failed to fetch");
  return fakeReply(task, input);
};
