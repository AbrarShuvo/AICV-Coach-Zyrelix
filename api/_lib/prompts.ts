/** Server-side prompt templates. The client only sends {task, input}, never a prompt. */
export const TASKS = ["improve", "summary", "tailor", "import", "cover_letter", "portfolio_hero", "portfolio_bio", "portfolio_case_study", "portfolio_order"] as const;
export type AiTask = (typeof TASKS)[number];

export const isTask = (v: unknown): v is AiTask => typeof v === "string" && (TASKS as readonly string[]).includes(v);

const SHARED_RULES = [
  "Never invent facts, numbers, tools, employers or achievements that are not in the text.",
  "Keep any token in square brackets, such as [NAME] or [EMAIL], exactly as written.",
  "Use plain text only: no markdown, no quotes, no preamble.",
].join(" ");

/**
 * Exact JSON shape the `import` task must return. Only these fields; the client
 * maps them onto CvData and drops anything else. All fields are optional except
 * that the top level must be an object; arrays default to empty, strings to "".
 *
 * {
 *   "profile": { "fullName": string, "email": string, "phone": string,
 *                "links": string[], "address": string },
 *   "summary": string,
 *   "experience": [{ "role": string, "company": string, "location": string,
 *                    "start": string, "end": string, "bullets": string[] }],
 *   "education": [{ "school": string, "degree": string, "start": string,
 *                   "end": string, "details": string }],
 *   "projects": [{ "name": string, "link": string, "bullets": string[] }],
 *   "skills": string[],
 *   "certifications": [{ "name": string, "issuer": string, "year": string }],
 *   "languages": [{ "name": string, "level": string }],
 *   "volunteering": [{ "role": string, "org": string, "start": string,
 *                      "end": string, "bullets": string[] }],
 *   "awards": [{ "title": string, "issuer": string, "year": string }]
 * }
 *
 * Dates are plain strings copied from the CV (e.g. "Jun 2024", "2022", "Present").
 * The client validates the reply parses as JSON in this shape before using it;
 * the server also rejects a non-JSON reply (see handler.ts).
 */
export const IMPORT_JSON_SHAPE = `{
  "profile": { "fullName": string, "email": string, "phone": string, "links": string[], "address": string },
  "summary": string,
  "experience": [{ "role": string, "company": string, "location": string, "start": string, "end": string, "bullets": string[] }],
  "education": [{ "school": string, "degree": string, "start": string, "end": string, "details": string }],
  "projects": [{ "name": string, "link": string, "bullets": string[] }],
  "skills": string[],
  "certifications": [{ "name": string, "issuer": string, "year": string }],
  "languages": [{ "name": string, "level": string }],
  "volunteering": [{ "role": string, "org": string, "start": string, "end": string, "bullets": string[] }],
  "awards": [{ "title": string, "issuer": string, "year": string }]
}`;

export type CoverLetterTone = "plain" | "warm" | "formal";
export type CoverLetterLength = "short" | "standard";

export type CoverLetterInput = {
  tone: CoverLetterTone;
  length: CoverLetterLength;
  cv: string;
  job: string;
};

/**
 * Parses the `cover_letter` input contract. The client sends ONE plain-text string:
 *
 *   TONE: plain|warm|formal
 *   LENGTH: short|standard
 *   --- CV ---
 *   <redacted CV text>
 *   --- JOB ---
 *   <job post text>
 *
 * Bad or missing TONE/LENGTH values default safely to plain/standard. The CV and
 * job text are treated as data only: they are pasted into fixed slots of the
 * server-built prompt and can never change the instructions.
 */
export const parseCoverLetterInput = (input: string): CoverLetterInput => {
  const toneMatch = input.match(/^TONE:\s*(\S+)\s*$/m);
  const lengthMatch = input.match(/^LENGTH:\s*(\S+)\s*$/m);
  const toneRaw = toneMatch?.[1]?.toLowerCase() ?? "";
  const lengthRaw = lengthMatch?.[1]?.toLowerCase() ?? "";
  const tone: CoverLetterTone = toneRaw === "warm" || toneRaw === "formal" ? toneRaw : "plain";
  const length: CoverLetterLength = lengthRaw === "short" ? "short" : "standard";
  const cvSplit = input.split("--- CV ---");
  const afterCv = cvSplit.length > 1 ? cvSplit.slice(1).join("--- CV ---") : "";
  const jobSplit = afterCv.split("--- JOB ---");
  const cv = (jobSplit[0] ?? "").trim();
  const job = jobSplit.length > 1 ? jobSplit.slice(1).join("--- JOB ---").trim() : "";
  return { tone, length, cv, job };
};

const COVER_LETTER_TONE: Record<CoverLetterTone, string> = {
  plain: "Use a plain, direct tone.",
  warm: "Use a warm, friendly tone.",
  formal: "Use a formal, professional tone.",
};

const COVER_LETTER_LENGTH: Record<CoverLetterLength, string> = {
  short: "Keep it short: 2 short paragraphs, under 150 words.",
  standard: "Keep it to 3 to 4 short paragraphs, under 300 words.",
};

export const buildPrompt = (task: AiTask, input: string): string => {
  switch (task) {
    case "improve":
      return [
        "Rewrite the single CV bullet below.",
        "Start with a strong past-tense action verb, keep it to one line, and keep every fact.",
        "If the result is not quantified, put the literal placeholder [metric] where the outcome belongs instead of making one up.",
        SHARED_RULES,
        "Output only the rewritten bullet.",
        "",
        `Bullet: ${input}`,
      ].join("\n");
    case "summary":
      return [
        "Write a professional CV summary of 2 to 3 sentences from the details below.",
        "Use only what is stated. Do not add years of experience, employers or numbers that are not given.",
        SHARED_RULES,
        "Output only the summary.",
        "",
        `Details: ${input}`,
      ].join("\n");
    case "tailor":
      return [
        "Compare the CV with the job description below.",
        "First line: KEYWORDS: followed by up to 8 important keywords from the job description that are missing from the CV, separated by commas.",
        "Then SUGGESTIONS: followed by up to 5 short bullet suggestions (each starting with '- ') for how to adjust existing CV content. Never suggest claiming experience the CV does not show.",
        SHARED_RULES.replace("Use plain text only: no markdown, no quotes, no preamble.", "Use plain text only."),
        "",
        input,
      ].join("\n");
    case "import":
      return [
        "Structure the CV text below into JSON matching this exact shape, and nothing else:",
        IMPORT_JSON_SHAPE,
        "Rules: use only facts stated in the CV text; leave a field empty (\"\" or []) when the CV does not state it.",
        "Copy dates exactly as written. Put each experience, project and volunteering bullet as one string in its bullets array.",
        "Contact details were removed before sending, so profile fields will usually be empty; do not guess them.",
        "Output only the JSON object. No markdown, no code fences, no preamble, no trailing text.",
        "",
        `CV text: ${input}`,
      ].join("\n");
    case "cover_letter": {
      const parsed = parseCoverLetterInput(input);
      return [
        "Write a cover letter for the job below, based only on the CV below.",
        COVER_LETTER_TONE[parsed.tone],
        COVER_LETTER_LENGTH[parsed.length],
        "Never invent employers, numbers, tools, or achievements that are not in the CV.",
        "Write plain text only: no markdown, no placeholders such as [Company], no greeting with a name you were not given. Start with \"Dear Hiring Manager,\" unless the job post names a person.",
        "Output only the letter.",
        "",
        "--- CV ---",
        parsed.cv,
        "",
        "--- JOB ---",
        parsed.job,
      ].join("\n");
    }
    case "portfolio_hero":
      return [
        "Write one short hero line for a personal portfolio website from the details below.",
        "One line, under 90 characters, plain text only, no markdown, no quotes, no preamble.",
        "Use only what is stated. Do not add employers, numbers, tools or claims that are not given.",
        SHARED_RULES,
        "Output only the hero line.",
        "",
        `Details: ${input}`,
      ].join("\n");
    case "portfolio_bio":
      return [
        "Shorten the portfolio bio below to 2 to 3 sentences.",
        "Keep every fact and drop only filler. Do not add employers, numbers, tools or claims that are not given.",
        "If a result is stated without a number, keep the sentence as-is; never invent one.",
        SHARED_RULES,
        "Output only the shortened bio.",
        "",
        `Bio: ${input}`,
      ].join("\n");
    case "portfolio_case_study":
      return [
        "Turn the project notes below into a short case study for a portfolio website.",
        "Use exactly these headings, each on its own line, in this order: Problem, What I built, Result.",
        "Under each heading write 1 to 3 short sentences using only facts from the notes.",
        "If the notes state no measurable result, write the literal placeholder [metric] in the Result section instead of inventing one.",
        SHARED_RULES,
        "Output only the case study.",
        "",
        `Project notes: ${input}`,
      ].join("\n");
    case "portfolio_order":
      return [
        "Suggest an order for the portfolio projects below, best first, for the job post below.",
        "The input lists projects as lines starting with \"- \" followed by the project title and a short summary, then a line \"--- JOB ---\", then the job post.",
        "Output only the project titles, one per line, in the suggested order, copying each title exactly as written. Do not add, rename or drop any project, and do not add any other text.",
        SHARED_RULES,
        "Output only the ordered titles.",
        "",
        input,
      ].join("\n");
  }
};
