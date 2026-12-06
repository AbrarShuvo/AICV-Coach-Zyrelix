import { buildPrompt, isTask } from "./prompts.js";

export const MAX_INPUT_BYTES = 8 * 1024;
export const RATE_LIMIT = { max: 20, windowMs: 10 * 60 * 1000 };
export const RETRY_DELAYS_MS = [1000, 2000, 4000];
const SYSTEM = "You are a careful CV writing assistant. Follow the instructions exactly and output only what is asked.";

export type AiErrorCode = "bad_request" | "forbidden" | "too_large" | "rate_limited" | "busy" | "blocked" | "not_configured" | "server_error";

const STATUS: Record<AiErrorCode, number> = {
  bad_request: 400,
  forbidden: 403,
  too_large: 413,
  rate_limited: 429,
  busy: 503,
  blocked: 422,
  not_configured: 503,
  server_error: 500,
};

const json = (status: number, body: unknown, extra: Record<string, string> = {}): Response =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store", ...extra } });

const fail = (code: AiErrorCode, extra: Record<string, string> = {}): Response => json(STATUS[code], { error: code }, extra);

/** Thrown by the upstream call. `busy` means worth retrying (429/503/overloaded). */
export class UpstreamError extends Error {
  constructor(readonly kind: "busy" | "blocked" | "not_configured" | "failed") {
    super(kind);
  }
}

/** Retries only busy errors, waiting 1s, 2s, 4s. Other errors and the final busy error are thrown. */
export const withRetry = async <T>(
  fn: () => Promise<T>,
  sleep: (ms: number) => Promise<void> = (ms) => new Promise((r) => setTimeout(r, ms)),
  delays: number[] = RETRY_DELAYS_MS,
): Promise<T> => {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await fn();
    } catch (e) {
      const delay = delays[attempt];
      if (!(e instanceof UpstreamError) || e.kind !== "busy" || delay === undefined) throw e;
      await sleep(delay);
    }
  }
};

/** Best-effort per-instance limiter. Serverless instances do not share memory, so this is a soft guard only. */
export const createRateLimiter = (opts = RATE_LIMIT, now: () => number = Date.now) => {
  const hits = new Map<string, number[]>();
  return (key: string): boolean => {
    const t = now();
    const recent = (hits.get(key) ?? []).filter((x) => t - x < opts.windowMs);
    if (recent.length >= opts.max) {
      hits.set(key, recent);
      return false;
    }
    recent.push(t);
    hits.set(key, recent);
    if (hits.size > 5000) for (const [k, v] of hits) if (v.every((x) => t - x >= opts.windowMs)) hits.delete(k);
    return true;
  };
};

const LOCAL_HOST = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/;

/** Same-origin only: Origin must match the host serving this request. localhost is allowed outside production. */
export const originAllowed = (origin: string | null, host: string | null, production: boolean): boolean => {
  if (!origin || !host) return false;
  let originHost: string;
  try {
    originHost = new URL(origin).host;
  } catch {
    return false;
  }
  if (originHost === host) return true;
  return !production && LOCAL_HOST.test(originHost) && LOCAL_HOST.test(host);
};

export const clientIp = (headers: Headers): string =>
  headers.get("x-real-ip") ?? headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";

type ChatBody = { choices?: { message?: { content?: unknown } }[]; error?: { code?: unknown; message?: unknown } };

/** Maps an HTTP status or provider error code to our error kinds. 429/502/503/529 are worth retrying. */
export const kindForStatus = (status: number): UpstreamError["kind"] => {
  if (status === 429 || status === 502 || status === 503 || status === 529) return "busy";
  if (status === 401 || status === 402 || status === 403) return "not_configured";
  return "failed";
};

/** One call to OpenRouter's chat completions API. The key goes in a header, never in a URL or a log line. */
export const callOpenRouter = async (prompt: string, apiKey: string, model: string, fetchFn: typeof fetch = fetch, siteUrl = "", maxTokens = 800): Promise<string> => {
  let res: Response;
  try {
    res = await fetchFn("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${apiKey}`, ...(siteUrl ? { "http-referer": siteUrl } : {}), "x-title": "AI CV Coach" },
      body: JSON.stringify({ model, temperature: 0.3, max_tokens: maxTokens, messages: [{ role: "system", content: SYSTEM }, { role: "user", content: prompt }] }),
    });
  } catch {
    throw new UpstreamError("failed");
  }
  if (!res.ok) throw new UpstreamError(kindForStatus(res.status));
  const data = (await res.json().catch(() => ({}))) as ChatBody;
  if (data.error) {
    const code = Number(data.error.code);
    const kind = kindForStatus(code);
    if (kind !== "failed") throw new UpstreamError(kind);
    if (/overloaded|rate.?limit|capacity/i.test(String(data.error.message ?? ""))) throw new UpstreamError("busy");
    throw new UpstreamError("failed");
  }
  const content = data.choices?.[0]?.message?.content;
  const text = typeof content === "string" ? content.trim() : "";
  if (!text) throw new UpstreamError("blocked");
  return text;
};

export type Deps = {
  apiKey: string | undefined;
  model?: string | undefined;
  production: boolean;
  allow: (key: string) => boolean;
  generate?: (prompt: string, apiKey: string, model: string) => Promise<string>;
  sleep?: (ms: number) => Promise<void>;
};

/** The whole /api/ai request flow. Never logs the input or the key. */
export const handleAi = async (request: Request, deps: Deps): Promise<Response> => {
  if (request.method !== "POST") return json(405, { error: "bad_request" }, { allow: "POST" });
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (!originAllowed(request.headers.get("origin"), host, deps.production)) return fail("forbidden");
  if (!deps.allow(clientIp(request.headers))) return fail("rate_limited", { "retry-after": "60" });

  const raw = await request.text();
  if (new TextEncoder().encode(raw).length > MAX_INPUT_BYTES + 256) return fail("too_large");
  let body: { task?: unknown; input?: unknown };
  try {
    body = JSON.parse(raw) as typeof body;
  } catch {
    return fail("bad_request");
  }
  if (!isTask(body.task) || typeof body.input !== "string" || body.input.trim() === "") return fail("bad_request");
  if (new TextEncoder().encode(body.input).length > MAX_INPUT_BYTES) return fail("too_large");

  if (!deps.apiKey || !deps.model?.trim()) return fail("not_configured");
  const prompt = buildPrompt(body.task, body.input);
  const model = deps.model.trim();
  // The import reply is a whole structured CV in JSON, so it needs more room than a bullet or a letter.
  const maxTokens = body.task === "import" ? 2000 : 800;
  const generate = deps.generate ?? ((p, k, m) => callOpenRouter(p, k, m, fetch, host ? `https://${host}` : "", maxTokens));
  const apiKey = deps.apiKey;
  try {
    const text = await withRetry(() => generate(prompt, apiKey, model), deps.sleep);
    // The import task must return JSON in the shape prompts.ts documents. A
    // non-JSON reply is useless to the client, so reject it here; the client
    // validates the shape of a reply that does parse.
    if (body.task === "import") {
      try {
        JSON.parse(text);
      } catch {
        return fail("blocked");
      }
    }
    return json(200, { text });
  } catch (e) {
    if (e instanceof UpstreamError && e.kind === "busy") return fail("busy");
    if (e instanceof UpstreamError && e.kind === "blocked") return fail("blocked");
    if (e instanceof UpstreamError && e.kind === "not_configured") return fail("not_configured");
    return fail("server_error");
  }
};
