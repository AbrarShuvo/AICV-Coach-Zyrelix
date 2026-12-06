import type { AskResult, LedgerEntry, TaskKind } from "./types";

const STORAGE_KEY = "ai-cv-coach.ledger.v2";
const MAX_ENTRIES = 200;

export type Ledger = {
  add: (task: TaskKind, result: AskResult) => LedgerEntry;
  list: () => LedgerEntry[];
  subscribe: (fn: (entries: LedgerEntry[]) => void) => () => void;
  clear: () => void;
};

type Store = Pick<Storage, "getItem" | "setItem">;

const safeStore = (): Store | undefined => {
  try {
    return typeof localStorage === "undefined" ? undefined : localStorage;
  } catch {
    return undefined;
  }
};

/** Records every AI action: when, which task, why, and the exact redacted text sent to the AI. */
export const createLedger = (store: Store | undefined = safeStore()): Ledger => {
  let entries: LedgerEntry[] = [];
  const listeners = new Set<(e: LedgerEntry[]) => void>();

  try {
    const raw = store?.getItem(STORAGE_KEY);
    if (raw) entries = JSON.parse(raw) as LedgerEntry[];
  } catch {
    entries = [];
  }

  const persist = (): void => {
    try {
      store?.setItem(STORAGE_KEY, JSON.stringify(entries));
    } catch {
      // Storage can be unavailable or full; the in-memory ledger still works.
    }
  };

  return {
    add: (task, result) => {
      const entry: LedgerEntry = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        at: Date.now(),
        task,
        reason: result.reason,
        sentToCloud: result.sentToCloud,
        removed: result.removed,
        demo: result.demo,
      };
      entries = [entry, ...entries].slice(0, MAX_ENTRIES);
      persist();
      listeners.forEach((fn) => fn(entries));
      return entry;
    },
    list: () => entries,
    subscribe: (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    clear: () => {
      entries = [];
      persist();
      listeners.forEach((fn) => fn(entries));
    },
  };
};
