/** Must match the allow-list in api/_lib/prompts.ts. The server owns the prompt templates. */
export type TaskKind = "improve" | "summary" | "tailor" | "import" | "cover_letter" | "portfolio_hero" | "portfolio_bio" | "portfolio_case_study" | "portfolio_order";

/** Personal fields the redactor removes before any AI call. */
export type Profile = {
  fullName: string;
  email: string;
  phone: string;
  links: string[];
  address: string;
};

export type AskResult = {
  text: string;
  /** Plain-language note shown in the "why" popover and the ledger. */
  reason: string;
  /** Exact text sent to the AI (redacted). Empty in demo mode, where nothing is sent. */
  sentToCloud: string;
  /** What was removed before sending, e.g. ["name", "email"]. */
  removed: string[];
  warnings: string[];
  /** True when the fake demo AI answered. Nothing was sent anywhere. */
  demo?: boolean;
};

export type LedgerEntry = {
  id: string;
  at: number;
  task: TaskKind;
  reason: string;
  sentToCloud: string;
  removed: string[];
  demo?: boolean;
};

/** The one backend call: send a task and its (already redacted) input, get text back. */
export type Backend = (task: TaskKind, input: string) => Promise<string>;
