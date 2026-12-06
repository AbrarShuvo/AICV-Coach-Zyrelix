import { AiError } from "./client";

export type ErrorKind = "offline" | "network" | "busy" | "rate_limited" | "too_large" | "blocked" | "not_configured" | "unknown";

const isOnline = (): boolean => (typeof navigator === "undefined" ? true : navigator.onLine !== false);

/** Sorts a failure into a small set of kinds we can explain to a person. */
export const classifyError = (e: unknown, online: boolean = isOnline()): ErrorKind => {
  if (!online) return "offline";
  if (e instanceof AiError) {
    switch (e.code) {
      case "busy":
      case "rate_limited":
      case "too_large":
      case "blocked":
      case "not_configured":
        return e.code;
      default:
        return "unknown";
    }
  }
  if (e instanceof TypeError || /failed to fetch|network|load failed/i.test(String((e as Error)?.message ?? e))) return "network";
  return "unknown";
};

const MESSAGES: Record<ErrorKind, string> = {
  offline: "You are offline, so the AI is not available. Your CV still works and is saved on this device. Try again when you are back online.",
  network: "Could not reach the AI service. Check your connection and try again in a moment.",
  busy: "AI is busy, try again in a moment.",
  rate_limited: "You have used the AI a lot in the last few minutes. Wait a bit and try again. Your CV is not affected.",
  too_large: "That text is too long to send. Shorten it and try again.",
  blocked: "The AI declined to answer that text. Try rewording it and run it again.",
  not_configured: "AI is not set up on this site yet. Everything else still works.",
  unknown: "Something went wrong with the AI request. Please try again.",
};

/** Friendly, specific message for any AI failure. Never includes keys or raw error text. */
export const describeError = (e: unknown, online: boolean = isOnline()): string => MESSAGES[classifyError(e, online)];
