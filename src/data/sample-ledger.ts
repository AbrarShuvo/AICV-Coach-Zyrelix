export type SampleLedgerRow = {
  id: string;
  kind: "cloud";
  task: string;
  time: string;
  removed: string[];
  /** The exact text that would be sent (the server adds its own instructions around it). */
  payload?: string;
};

/** Sample entries for the landing page. They are labelled as samples wherever they are shown. */
export const SAMPLE_LEDGER: SampleLedgerRow[] = [
  {
    id: "s2",
    kind: "cloud",
    task: "Tailor to job",
    time: "10:43:52",
    removed: ["name", "email", "phone"],
    payload: "CV:\n[NAME]\n[EMAIL] | [PHONE]\n- Produced weekly sales reports for the team, improving results by [metric]\n\nJOB DESCRIPTION:\nData analyst. SQL, dashboards, stakeholder reporting.",
  },
  {
    id: "s3",
    kind: "cloud",
    task: "Improve bullet",
    time: "10:46:15",
    removed: ["name", "email"],
    payload: "helped [NAME_PART] with customer questions, reply to [EMAIL]",
  },
];
