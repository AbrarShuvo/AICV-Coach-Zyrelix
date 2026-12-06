import type { Profile } from "./types";

export type RedactionMap = Map<string, string>;

export type RedactionResult = {
  text: string;
  /** placeholder -> original value, used to restore the model's reply. */
  map: RedactionMap;
  /** Human-readable kinds that were removed, e.g. ["name", "email"]. */
  removed: string[];
};

const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const URL_RE = /\b(?:https?:\/\/|www\.)[^\s)>\]]+|\b(?:linkedin\.com|github\.com)\/[^\s)>\]]+/gi;
const PHONE = /(?<![\w])\+?\d[\d\s().-]{7,}\d(?![\w])/g;

const escapeRegExp = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Best-effort removal: exact profile values first, then simple patterns.
 * It is not perfect, which is why the UI shows the exact text that is sent.
 */
export const redact = (input: string, profile: Profile): RedactionResult => {
  const map: RedactionMap = new Map();
  const removed = new Set<string>();
  const counters: Record<string, number> = {};
  let text = input;

  const placeholderFor = (kind: string, original: string): string => {
    for (const [ph, value] of map) {
      if (value === original && ph.startsWith(`[${kind}`)) return ph;
    }
    counters[kind] = (counters[kind] ?? 0) + 1;
    const ph = counters[kind] === 1 ? `[${kind}]` : `[${kind}_${counters[kind]}]`;
    map.set(ph, original);
    return ph;
  };

  const replaceExact = (value: string, kind: string, label: string): void => {
    const v = value.trim();
    if (v.length < 3) return;
    const re = new RegExp(escapeRegExp(v), "gi");
    text = text.replace(re, (m) => {
      removed.add(label);
      return placeholderFor(kind, m);
    });
  };

  // Exact matches from the fields the app already has (longest first so substrings don't pre-empt).
  const exact: Array<[string, string, string]> = [
    [profile.email, "EMAIL", "email"],
    [profile.phone, "PHONE", "phone"],
    [profile.address, "ADDRESS", "address"],
    [profile.fullName, "NAME", "name"],
    ...profile.links.map((l): [string, string, string] => [l, "LINK", "link"]),
  ];
  exact.sort((a, b) => b[0].length - a[0].length).forEach(([v, k, l]) => replaceExact(v, k, l));

  // Individual name parts (first / last) as whole words.
  for (const part of profile.fullName.split(/\s+/)) {
    if (part.length < 3) continue;
    const re = new RegExp(`\\b${escapeRegExp(part)}\\b`, "gi");
    text = text.replace(re, (m) => {
      removed.add("name");
      return placeholderFor("NAME_PART", m);
    });
  }

  // Generic patterns for anything the profile fields missed.
  text = text.replace(EMAIL, (m) => {
    removed.add("email");
    return placeholderFor("EMAIL", m);
  });
  text = text.replace(URL_RE, (m) => {
    removed.add("link");
    return placeholderFor("LINK", m);
  });
  text = text.replace(PHONE, (m) => {
    // Date ranges like "2021 - 2023" must survive: real phone numbers have 9+ digits.
    if (m.replace(/\D/g, "").length < 9) return m;
    removed.add("phone");
    return placeholderFor("PHONE", m);
  });

  return { text, map, removed: [...removed] };
};

/** Put the original values back into the model's reply. */
export const restore = (text: string, map: RedactionMap): string => {
  let out = text;
  for (const [placeholder, original] of map) {
    out = out.split(placeholder).join(original);
  }
  return out;
};
