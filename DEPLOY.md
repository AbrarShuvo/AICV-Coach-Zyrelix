# Deploying to Vercel

The site is static files plus one serverless function, `api/ai.ts`. `vercel.json` sets the Vite build, the SPA fallback (not for `/api/*`), and cache headers (`sw.js` is `no-cache`). Clickjacking protection is `Content-Security-Policy: frame-ancestors 'self'`, the modern replacement for `X-Frame-Options: DENY` — DENY forbids all framing, including same-origin, and the portfolio preview iframe relies on same-origin framing.

## 1. Get an OpenRouter API key and pick a model

Create a key at https://openrouter.ai/keys and choose a model id at https://openrouter.ai/models. Add credits if the model is not free. Keep the key out of the repo.

## 2. Link and connect GitHub

```bash
npx vercel login
npx vercel link            # create or pick the project "ai-cv-coach"
npx vercel git connect     # so every push to main redeploys
```

## 3. Add environment variables (Vercel dashboard)

Project, Settings, Environment Variables:

- `OPENROUTER_API_KEY` for Production and Preview (required).
- `OPENROUTER_MODEL` for Production and Preview (required, an OpenRouter model id).

Do not prefix them with `VITE_`; that would put them in the browser bundle.

## 4. Deploy

```bash
npx vercel --prod
```

## 5. Check

- Landing and editor load in both themes; PDF exports.
- Improve returns a rewrite and the ledger shows the redacted text.
- `grep -rE "sk-or|OPENROUTER" dist` finds nothing.
- A POST to `/api/ai` with an unknown task, or over 8 KB, is rejected (400 / 413). Requests without a same-origin `Origin` header get 403.

## Notes

- The rate limit (20 requests per 10 minutes per IP) is in memory per function instance. On serverless it is best-effort, not a guarantee. For a hard limit use Vercel Firewall rate limiting.
- Set a credit limit on the OpenRouter key in the OpenRouter dashboard. A 401/402 from OpenRouter (bad key, no credits) shows as "AI is not set up" in the app.
- Rollback: Vercel dashboard, Deployments, promote an earlier one.
