import { redact, restore } from "./redactor";
import { verify } from "./verifier";
import { createApiBackend } from "./client";
import { isMock, mockBackend } from "./mock";
import type { AskResult, Backend, Profile, TaskKind } from "./types";

/**
 * The only function the rest of the app calls for AI.
 *
 * Protect: personal details are replaced with placeholders in the browser before anything is sent.
 * Send: the redacted text goes to /api/ai, which calls an AI model via OpenRouter.
 * Verify: the reply is checked in plain code (no new numbers, tools or names) and the checks are shown.
 */
export const createAsk = (backend: Backend) => async (task: TaskKind, input: string, profile: Profile): Promise<AskResult> => {
  const { text: safeInput, map, removed } = redact(input, profile);
  const reply = await backend(task, safeInput);
  const text = restore(reply, map).trim();
  const verdict = verify(task, input, text);
  return {
    text,
    reason: "Sent to an AI model via OpenRouter with your name and contact details removed.",
    sentToCloud: safeInput,
    removed,
    warnings: verdict.ok ? [] : verdict.reasons,
  };
};

export type Ask = ReturnType<typeof createAsk>;

let cached: Ask | undefined;

/** Real backend, or the fake one when VITE_USE_MOCK=1. */
export const getAsk = (): Ask => {
  cached ??= createAsk(isMock() ? mockBackend : createApiBackend());
  return cached;
};
