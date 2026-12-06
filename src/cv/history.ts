import type { CvData } from "./types";

const clone = (cv: CvData): CvData => {
  if (typeof structuredClone === "function") return structuredClone(cv);
  return JSON.parse(JSON.stringify(cv)) as CvData;
};

const same = (a: CvData, b: CvData): boolean => JSON.stringify(a) === JSON.stringify(b);

/**
 * Undo/redo over whole-CV snapshots. Every entry is a deep copy, so later
 * mutations of the live CV can never rewrite history.
 *
 * INTEGRATION NOTE — the coordinator must push after EVERY mutation,
 * including accepted AI rewrites, not just typing. Typing fires on every
 * keystroke, so debounce those pushes (about 800ms after the last keystroke);
 * discrete actions (add/remove/reorder, accept AI suggestion, load sample,
 * import, wipe, switch version) push immediately. Snippet for the
 * coordinator (in app.ts, next to `onChanged`):
 *
 *   const history = new HistoryStack();
 *   history.push(cv); // once, after the CV is first loaded
 *   let historyTimer: number | undefined;
 *   const pushHistory = (): void => {
 *     window.clearTimeout(historyTimer);
 *     historyTimer = window.setTimeout(() => history.push(cv), 800);
 *   };
 *   // in onChanged(): pushHistory();
 *   // after every discrete mutation (accept AI, add/remove, import, ...):
 *   //   history.push(cv);
 *   bindHistoryShortcuts(history, {
 *     getState: () => cv,
 *     applyState: (next) => replaceCv(next),
 *   });
 */
export class HistoryStack {
  private past: CvData[] = [];
  private future: CvData[] = [];
  private present: CvData | null = null;
  private readonly cap: number;

  constructor(cap = 50) {
    this.cap = Math.max(1, cap);
  }

  /** Records a new state. Consecutive identical states are coalesced, and any redoable states are dropped. */
  push(state: CvData): void {
    const next = clone(state);
    if (this.present !== null && same(this.present, next)) return;
    if (this.present !== null) {
      this.past.push(this.present);
      while (this.past.length > this.cap) this.past.shift();
    }
    this.present = next;
    this.future = [];
  }

  /** Steps back one state, or null when there is nothing to undo. */
  undo(): CvData | null {
    if (this.present === null || this.past.length === 0) return null;
    this.future.push(this.present);
    this.present = this.past.pop() ?? null;
    return this.present === null ? null : clone(this.present);
  }

  /** Steps forward one state, or null when there is nothing to redo. */
  redo(): CvData | null {
    if (this.present === null || this.future.length === 0) return null;
    this.past.push(this.present);
    this.present = this.future.pop() ?? null;
    return this.present === null ? null : clone(this.present);
  }

  canUndo(): boolean {
    return this.past.length > 0;
  }

  canRedo(): boolean {
    return this.future.length > 0;
  }

  /** Number of undoable states (the current state itself is not counted). */
  get size(): number {
    return this.past.length;
  }

  clear(): void {
    this.past = [];
    this.future = [];
    this.present = null;
  }
}

export type HistoryShortcutsOpts = {
  /** The live CV (used only to keep the stack honest; undo/redo apply their own snapshots). */
  getState: () => CvData;
  /** Replace the whole CV with an undo/redo snapshot (the editor's replaceCv). */
  applyState: (cv: CvData) => void;
  /** Optional extra work after an undo/redo lands (autosave already happens via replaceCv). */
  onChange?: () => void;
};

/**
 * Registers Ctrl/Cmd+Z for undo and Ctrl/Cmd+Shift+Z (or Ctrl/Cmd+Y) for
 * redo. Does NOT auto-register on import — the coordinator calls this once.
 * The shortcut is global on purpose: the editor mutates CvData on every
 * keystroke, so native textarea undo would desync the text from the saved CV.
 * Returns a cleanup that removes the listener.
 */
export const bindHistoryShortcuts = (history: HistoryStack, opts: HistoryShortcutsOpts): (() => void) => {
  const onKeyDown = (e: KeyboardEvent): void => {
    if (!e.ctrlKey && !e.metaKey) return;
    const key = e.key.toLowerCase();
    if (key === "z" && !e.shiftKey) {
      e.preventDefault();
      const prev = history.undo();
      if (prev !== null) {
        opts.applyState(prev);
        opts.onChange?.();
      }
    } else if ((key === "z" && e.shiftKey) || key === "y") {
      e.preventDefault();
      const next = history.redo();
      if (next !== null) {
        opts.applyState(next);
        opts.onChange?.();
      }
    }
  };
  window.addEventListener("keydown", onKeyDown);
  return () => window.removeEventListener("keydown", onKeyDown);
};
