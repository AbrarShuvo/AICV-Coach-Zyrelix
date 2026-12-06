import { verify } from "./verifier";
import type { AskResult } from "./types";

export type Tone = "cloud" | "neutral";

/** What the UI says about a result, computed from what actually happened. */
export type Receipt = { tone: Tone; text: string; label: string };

const bytes = (s: string): number => new TextEncoder().encode(s).length;

const listOf = (items: string[]): string => {
  if (items.length <= 1) return items[0] ?? "";
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
};

export const receiptFor = (r: Pick<AskResult, "sentToCloud" | "removed"> & { demo?: boolean }): Receipt => {
  if (r.demo) {
    return { tone: "neutral", label: "Demo AI", text: "Demo mode: a fake AI answered. Nothing was sent anywhere." };
  }
  const removedText = r.removed.length ? `${listOf(r.removed)} removed first` : "no personal details found to remove (best effort)";
  return { tone: "cloud", label: "Sent to AI", text: `Sent to AI · ${bytes(r.sentToCloud)} bytes · ${removedText}` };
};

export type Chip = { label: string; tone: "local" | "warn" };

const WEAK_OPENER = /^(was responsible for|responsible for|helped with|helped|worked on|did|made|assisted with|duties included)\b/i;
const STRONG_VERB = /^[A-Z][a-z]+(?:ed|d)\b/;

/** Small facts about what changed, computed in plain code. "+ metric placeholder" needs the user's attention. */
export const diffChips = (before: string, after: string): Chip[] => {
  const chips: Chip[] = [];
  const b = before.trim();
  const a = after.trim();
  if (!a) return chips;
  if (WEAK_OPENER.test(b) && !WEAK_OPENER.test(a)) chips.push({ label: "- weak opener", tone: "local" });
  if (STRONG_VERB.test(a) && !STRONG_VERB.test(b)) chips.push({ label: "+ action verb", tone: "local" });
  if (/\[metric\]/i.test(a) && !/\[metric\]/i.test(b)) chips.push({ label: "+ metric placeholder", tone: "warn" });
  if (verify("improve", b, a).ok && chips.length < 3) chips.push({ label: "no new facts", tone: "local" });
  return chips.slice(0, 3);
};

/** Placeholders the redactor inserts, such as [NAME], [EMAIL] or [NAME_PART_2]. */
const PLACEHOLDER = /\[(?:NAME|NAME_PART|EMAIL|PHONE|ADDRESS|LINK)(?:_\d+)?\]/g;

export type Segment = { text: string; placeholder: boolean };

export const highlightPlaceholders = (text: string): Segment[] => {
  const out: Segment[] = [];
  let last = 0;
  for (const m of text.matchAll(PLACEHOLDER)) {
    const at = m.index ?? 0;
    if (at > last) out.push({ text: text.slice(last, at), placeholder: false });
    out.push({ text: m[0], placeholder: true });
    last = at + m[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last), placeholder: false });
  return out;
};
