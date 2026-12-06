import type { Backend, TaskKind } from "./types";

export type AiErrorCode = "busy" | "rate_limited" | "too_large" | "blocked" | "not_configured" | "bad_request" | "forbidden" | "server_error";

/** A failure from /api/ai with a stable code the UI can explain. */
export class AiError extends Error {
  constructor(readonly code: AiErrorCode) {
    super(code);
    this.name = "AiError";
  }
}

const CODES: readonly string[] = ["busy", "rate_limited", "too_large", "blocked", "not_configured", "bad_request", "forbidden", "server_error"];

/** Calls the same-origin serverless function. The browser never sees an API key or a prompt template. */
export const createApiBackend = (fetchFn: typeof fetch = (...a) => fetch(...a), url = "/api/ai"): Backend => async (task: TaskKind, input: string) => {
  const res = await fetchFn(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ task, input }) });
  const data = (await res.json().catch(() => ({}))) as { text?: unknown; error?: unknown };
  if (res.ok && typeof data.text === "string" && data.text.trim()) return data.text;
  const code = typeof data.error === "string" && CODES.includes(data.error) ? (data.error as AiErrorCode) : "server_error";
  throw new AiError(code);
};
