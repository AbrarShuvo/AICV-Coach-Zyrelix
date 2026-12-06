import { describe, expect, it, vi } from "vitest";
import { AiError, createApiBackend } from "./client";
import { classifyError, describeError } from "./errors";

const reply = (status: number, body: unknown) => vi.fn(async (_url: string, _init?: RequestInit) => new Response(JSON.stringify(body), { status }));
const asFetch = (f: ReturnType<typeof reply>): typeof fetch => f as unknown as typeof fetch;

describe("api client", () => {
  it("posts only task and input and returns the text", async () => {
    const f = reply(200, { text: "Hello" });
    expect(await createApiBackend(asFetch(f))("improve", "x")).toBe("Hello");
    const [url, init] = f.mock.calls[0] ?? [];
    expect(url).toBe("/api/ai");
    expect(JSON.parse(String(init?.body))).toEqual({ task: "improve", input: "x" });
  });

  it("maps server error codes", async () => {
    for (const code of ["busy", "rate_limited", "too_large", "not_configured"] as const) {
      await expect(createApiBackend(asFetch(reply(503, { error: code })))("improve", "x")).rejects.toMatchObject({ code });
    }
  });

  it("treats unknown or empty replies as server_error", async () => {
    await expect(createApiBackend(asFetch(reply(500, { error: "weird" })))("improve", "x")).rejects.toMatchObject({ code: "server_error" });
    await expect(createApiBackend(asFetch(reply(200, { text: "  " })))("improve", "x")).rejects.toBeInstanceOf(AiError);
  });
});

describe("friendly errors", () => {
  it("explains busy and rate limited, offline and network", () => {
    expect(describeError(new AiError("busy"), true)).toBe("AI is busy, try again in a moment.");
    expect(describeError(new AiError("rate_limited"), true)).toMatch(/Wait a bit/);
    expect(classifyError(new AiError("busy"), false)).toBe("offline");
    expect(classifyError(new TypeError("Failed to fetch"), true)).toBe("network");
  });

  it("never leaks raw error text", () => {
    expect(describeError(new Error("key=AIzaSECRET"), true)).not.toMatch(/AIza/);
  });
});
