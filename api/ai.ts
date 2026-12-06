import { createRateLimiter, handleAi } from "./_lib/handler.js";

const allow = createRateLimiter();

export default {
  fetch: (request: Request): Promise<Response> =>
    handleAi(request, {
      apiKey: process.env.OPENROUTER_API_KEY,
      model: process.env.OPENROUTER_MODEL,
      production: process.env.VERCEL_ENV === "production",
      allow,
    }),
};
