import { describe, expect, it, vi } from "vitest";
import { createAsk } from "./ask";
import { createApiBackend } from "./client";
import { PHOTO_KEY, loadPhoto } from "../cv/photo";
import { SAMPLE_PROFILE } from "../data/sample-cv";

const bullet = "was responsible for making reports for the sales team every week";

describe("ask", () => {
  it("redacts before sending, restores in the reply and records exactly what was sent", async () => {
    const backend = vi.fn(async (_task: string, _input: string) => "Contact [EMAIL] for details");
    const ask = createAsk(backend);
    const r = await ask("summary", "Jordan Rivera, jordan.rivera@example.com, contact me for detials", SAMPLE_PROFILE);
    const sent = backend.mock.calls[0]?.[1] ?? "";
    expect(sent).not.toMatch(/Jordan|Rivera|example\.com/);
    expect(r.sentToCloud).toBe(sent);
    expect(r.text).toContain("jordan.rivera@example.com");
    expect(r.removed).toEqual(expect.arrayContaining(["name", "email"]));
  });

  it("warns when the rewrite adds a number that was not in the input", async () => {
    const ask = createAsk(async () => "Produced reports, saving 40% of time");
    const r = await ask("improve", bullet, SAMPLE_PROFILE);
    expect(r.warnings.join(" ")).toMatch(/number/);
  });

  it("passes a clean rewrite with no warnings", async () => {
    const ask = createAsk(async () => "Produced weekly sales reports for the team");
    expect((await ask("improve", bullet, SAMPLE_PROFILE)).warnings).toEqual([]);
  });

  it("propagates backend errors so the UI can offer Retry", async () => {
    const ask = createAsk(async () => {
      throw new Error("boom");
    });
    await expect(ask("improve", bullet, SAMPLE_PROFILE)).rejects.toThrow("boom");
  });

  it("never sends a stored profile photo to the AI", async () => {
    const photo = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
    const store = new Map<string, string>();
    store.set(PHOTO_KEY, photo);
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
    });
    try {
      // The photo is present in the browser while the AI call runs.
      expect(loadPhoto()).toBe(photo);
      const bodies: string[] = [];
      const fetchFn = (async (_url: string, init?: RequestInit) => {
        bodies.push(String(init?.body ?? ""));
        return new Response(JSON.stringify({ text: "Improved bullet" }), { status: 200 });
      }) as unknown as typeof fetch;
      const ask = createAsk(createApiBackend(fetchFn));
      await ask("improve", bullet, SAMPLE_PROFILE);
      expect(bodies).toHaveLength(1);
      expect(bodies[0]).not.toContain("data:image");
      expect(bodies[0]).not.toContain(photo);
      expect(bodies[0]).not.toContain("ai-cv-coach.photo");
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
