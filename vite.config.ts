import { defineConfig } from "vitest/config";
import { loadEnv } from "vite";
import type { Plugin } from "vitest/config";
import { createRateLimiter, handleAi } from "./api/_lib/handler";
import { buildServiceWorker, swVersion } from "./src/offline/sw-source";

/** Emits sw.js next to the build output, with the exact list of built files to cache for offline use. */
const offlineShell = (): Plugin => ({
  name: "offline-shell",
  apply: "build",
  generateBundle(_options, bundle) {
    // public/ files are copied as-is and are not in the bundle, so list the ones the page needs offline.
    const names = [...Object.keys(bundle).filter((n) => !n.endsWith(".map")), "theme-init.js"];
    const html = names.map((n) => bundle[n]).flatMap((o) => (o && o.type === "asset" && String(o.fileName).endsWith(".html") ? [String(o.source)] : []));
    this.emitFile({ type: "asset", fileName: "sw.js", source: buildServiceWorker(names, swVersion([...names, ...html])) });
  },
});

/** Serves /api/ai while running `npm run dev`, with the same handler the Vercel function uses. Reads OPENROUTER_API_KEY from .env (server side only). */
const devApi = (): Plugin => {
  const allow = createRateLimiter();
  return {
    name: "dev-api",
    apply: "serve",
    configureServer(server) {
      const env = loadEnv("development", process.cwd(), "");
      server.middlewares.use("/api/ai", (req, res) => {
        const chunks: Buffer[] = [];
        req.on("data", (c: Buffer) => chunks.push(c));
        req.on("end", () => {
          const headers = new Headers();
          for (const [k, v] of Object.entries(req.headers)) if (typeof v === "string") headers.set(k, v);
          const init: RequestInit = { method: req.method ?? "GET", headers };
          if (req.method === "POST") init.body = Buffer.concat(chunks);
          void handleAi(new Request(`http://${req.headers.host ?? "localhost"}/api/ai`, init), { apiKey: env.OPENROUTER_API_KEY, model: env.OPENROUTER_MODEL, production: false, allow })
            .then(async (r) => {
              res.statusCode = r.status;
              r.headers.forEach((v, k) => res.setHeader(k, v));
              res.end(await r.text());
            })
            .catch(() => {
              res.statusCode = 500;
              res.end(JSON.stringify({ error: "server_error" }));
            });
        });
      });
    },
  };
};

export default defineConfig({
  plugins: [devApi(), offlineShell()],
  test: {
    environment: "node",
    include: ["src/**/*.test.ts", "api/**/*.test.ts"],
  },
});
