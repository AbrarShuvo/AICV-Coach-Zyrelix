import { describe, expect, it, vi } from "vitest";
import { MAX_INPUT_BYTES, UpstreamError, callOpenRouter, createRateLimiter, handleAi, originAllowed, withRetry } from "./handler";
import type { Deps } from "./handler";

const make = (over: Partial<Deps> = {}): Deps => ({ apiKey: "test-key", model: "vendor/model", production: true, allow: () => true, generate: async () => "ok text", sleep: async () => undefined, ...over });
const req = (body: unknown, headers: Record<string, string> = {}, method = "POST"): Request =>
  new Request("https://cv.example/api/ai", {
    method,
    headers: { host: "cv.example", origin: "https://cv.example", "content-type": "application/json", ...headers },
    ...(method === "POST" ? { body: typeof body === "string" ? body : JSON.stringify(body) } : {}),
  });
const code = async (r: Response): Promise<string | undefined> => ((await r.json()) as { error?: string }).error;
const busy = async (): Promise<string> => {
  throw new UpstreamError("busy");
};

describe("handleAi validation", () => {
  it("accepts a valid request", async () => {
    const r = await handleAi(req({ task: "improve", input: "did a thing" }), make());
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ text: "ok text" });
  });

  it("builds the prompt on the server from the task allow-list", async () => {
    const generate = vi.fn(async (_p: string, _k: string, _m: string) => "x");
    await handleAi(req({ task: "summary", input: "details here" }), make({ generate }));
    expect(generate.mock.calls[0]?.[0]).toContain("Write a professional CV summary");
  });

  it("rejects unknown tasks, a client-sent prompt, bad JSON and bad input types", async () => {
    for (const body of [{ task: "hack", input: "x" }, { prompt: "say hi", input: "x" }, { task: "improve" }, { task: "improve", input: 5 }, { task: "improve", input: "  " }, "{nope"]) {
      const r = await handleAi(req(body), make());
      expect(r.status).toBe(400);
      expect(await code(r)).toBe("bad_request");
    }
  });

  it("rejects oversized input", async () => {
    const r = await handleAi(req({ task: "improve", input: "a".repeat(MAX_INPUT_BYTES + 1) }), make());
    expect(r.status).toBe(413);
    expect(await code(r)).toBe("too_large");
  });

  it("rejects non-POST, cross-origin and missing-origin requests", async () => {
    expect((await handleAi(req({}, {}, "GET"), make())).status).toBe(405);
    expect((await handleAi(req({ task: "improve", input: "x" }, { origin: "https://evil.example" }), make())).status).toBe(403);
    const noOrigin = new Request("https://cv.example/api/ai", { method: "POST", headers: { host: "cv.example" }, body: "{}" });
    expect((await handleAi(noOrigin, make())).status).toBe(403);
  });

  it("rate limits and returns rate_limited", async () => {
    const r = await handleAi(req({ task: "improve", input: "x" }), make({ allow: () => false }));
    expect(r.status).toBe(429);
    expect(await code(r)).toBe("rate_limited");
  });

  it("maps a not_configured upstream error (bad key or no credits)", async () => {
    const r = await handleAi(req({ task: "improve", input: "x" }), make({ generate: async () => { throw new UpstreamError("not_configured"); } }));
    expect([r.status, await code(r)]).toEqual([503, "not_configured"]);
  });

  it("returns clean errors for busy and failures without leaking details", async () => {
    const b = await handleAi(req({ task: "improve", input: "x" }), make({ generate: busy }));
    expect([b.status, await code(b)]).toEqual([503, "busy"]);
    const bad = await handleAi(
      req({ task: "improve", input: "x" }),
      make({
        generate: async () => {
          throw new Error("secret detail test-key");
        },
      }),
    );
    const body = JSON.stringify(await bad.json());
    expect([bad.status, body]).toEqual([500, '{"error":"server_error"}']);
    expect((await handleAi(req({ task: "improve", input: "x" }), make({ apiKey: undefined }))).status).toBe(503);
    const noModel = await handleAi(req({ task: "improve", input: "x" }), make({ model: "" }));
    expect([noModel.status, await code(noModel)]).toEqual([503, "not_configured"]);
  });
});

describe("withRetry", () => {
  it("retries busy errors with 1s, 2s, 4s backoff then succeeds", async () => {
    const sleeps: number[] = [];
    let n = 0;
    const out = await withRetry(
      async () => {
        if (++n < 4) throw new UpstreamError("busy");
        return "done";
      },
      async (ms) => {
        sleeps.push(ms);
      },
    );
    expect(out).toBe("done");
    expect(sleeps).toEqual([1000, 2000, 4000]);
  });

  it("gives up after 3 retries", async () => {
    const fn = vi.fn(busy);
    await expect(withRetry(fn, async () => undefined)).rejects.toBeInstanceOf(UpstreamError);
    expect(fn).toHaveBeenCalledTimes(4);
  });

  it("does not retry other errors", async () => {
    const fn = vi.fn(async (): Promise<string> => {
      throw new UpstreamError("failed");
    });
    await expect(withRetry(fn, async () => undefined)).rejects.toBeInstanceOf(UpstreamError);
    expect(fn).toHaveBeenCalledTimes(1);
  });
});

describe("rate limiter and origin", () => {
  it("allows 20 per window per key, then blocks, then recovers", () => {
    let t = 0;
    const allow = createRateLimiter({ max: 20, windowMs: 600000 }, () => t);
    for (let i = 0; i < 20; i += 1) expect(allow("a")).toBe(true);
    expect(allow("a")).toBe(false);
    expect(allow("b")).toBe(true);
    t = 600001;
    expect(allow("a")).toBe(true);
  });

  it("allows localhost only outside production", () => {
    expect(originAllowed("http://localhost:5173", "localhost:5173", false)).toBe(true);
    expect(originAllowed("http://localhost:3000", "localhost:5173", false)).toBe(true);
    expect(originAllowed("http://localhost:5173", "cv.example", false)).toBe(false);
    expect(originAllowed("http://localhost:3000", "localhost:5173", true)).toBe(false);
  });
});

describe("callOpenRouter", () => {
  const ok = (body: unknown, status = 200) => vi.fn(async (_url: string | URL | Request, _init?: RequestInit) => new Response(JSON.stringify(body), { status }));
  const asF = (f: ReturnType<typeof ok>): typeof fetch => f as unknown as typeof fetch;

  it("sends an OpenAI-style chat request with the key in a header and reads choices[0].message.content", async () => {
    const f = ok({ choices: [{ message: { content: " hi " } }] });
    expect(await callOpenRouter("the prompt", "KEY", "vendor/model", asF(f), "https://cv.example")).toBe("hi");
    const [url, init] = f.mock.calls[0] ?? [];
    expect(String(url)).toBe("https://openrouter.ai/api/v1/chat/completions");
    expect(String(url)).not.toContain("KEY");
    const h = init?.headers as Record<string, string>;
    expect(h.authorization).toBe("Bearer KEY");
    expect(h["http-referer"]).toBe("https://cv.example");
    expect(h["x-title"]).toBe("AI CV Coach");
    const body = JSON.parse(String(init?.body)) as { model: string; temperature: number; messages: { role: string; content: string }[] };
    expect(body.model).toBe("vendor/model");
    expect(body.temperature).toBeLessThanOrEqual(0.5);
    expect(body.messages.map((m) => m.role)).toEqual(["system", "user"]);
    expect(body.messages[1]?.content).toBe("the prompt");
  });

  it("maps 429, 502 and 503 to busy; 401 and 402 to not_configured; other failures to failed", async () => {
    for (const s of [429, 502, 503]) await expect(callOpenRouter("p", "k", "m", asF(ok({}, s)))).rejects.toMatchObject({ kind: "busy" });
    for (const s of [401, 402]) await expect(callOpenRouter("p", "k", "m", asF(ok({}, s)))).rejects.toMatchObject({ kind: "not_configured" });
    await expect(callOpenRouter("p", "k", "m", asF(ok({}, 400)))).rejects.toMatchObject({ kind: "failed" });
  });

  it("handles provider errors returned inside a 200 response", async () => {
    await expect(callOpenRouter("p", "k", "m", asF(ok({ error: { code: 503, message: "x" } })))).rejects.toMatchObject({ kind: "busy" });
    await expect(callOpenRouter("p", "k", "m", asF(ok({ error: { code: 402, message: "x" } })))).rejects.toMatchObject({ kind: "not_configured" });
    await expect(callOpenRouter("p", "k", "m", asF(ok({ error: { code: 500, message: "Provider overloaded" } })))).rejects.toMatchObject({ kind: "busy" });
  });

  it("treats an empty reply as blocked and a thrown fetch as failed", async () => {
    await expect(callOpenRouter("p", "k", "m", asF(ok({ choices: [] })))).rejects.toMatchObject({ kind: "blocked" });
    const boom = (async () => { throw new Error("net"); }) as unknown as typeof fetch;
    await expect(callOpenRouter("p", "k", "m", boom)).rejects.toMatchObject({ kind: "failed" });
  });
});
