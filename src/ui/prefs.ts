const PREFIX = "ai-cv-coach.pref.";

/** Per-device UI preferences. Storage can be blocked, so every access is guarded. */
export const getPref = (key: string): string | undefined => {
  try {
    return localStorage.getItem(PREFIX + key) ?? undefined;
  } catch {
    return undefined;
  }
};

export const setPref = (key: string, value: string): void => {
  try {
    localStorage.setItem(PREFIX + key, value);
  } catch {
    // Not critical: the preference just will not stick.
  }
};
