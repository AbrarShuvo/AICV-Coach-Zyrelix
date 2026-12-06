# AI CV Coach: working rules

## Efficiency (follow every session)
- Be concise. No preamble, no restating the task, no long summaries after edits.
- Edit in place with small targeted changes. Show diffs, not full files.
- Don't explain code unless asked. No unasked extras, refactors or comments.
- 3+ files or unclear scope: short plan (max 5 bullets), wait for OK.
- Don't scan the repo. Never read node_modules, dist, lockfiles, logs.
- Stuck after 2 attempts: stop and say what was tried.
- Simple, mechanical UI work can go to Cursor (free tier) to save tokens.
- Attribution is AbrarShuvo only. No Claude credit in commits, PRs or README.

## Project
Personal project. Free, ATS-friendly CV maker with an AI coach, hosted on Vercel. Browser redacts personal details, `/api/ai` (Vercel function) calls OpenRouter with a server-only `OPENROUTER_API_KEY` and `OPENROUTER_MODEL`, the browser verifies the reply and records it in the privacy ledger.

## Stack and commands
Vite + TypeScript (no framework), vitest, Vercel Functions.
- `npm run dev` (serves /api/ai too), `npm run build`, `npm run typecheck`, `npm test`
- Config: copy `.env.example` to `.env`. Never commit `.env`.

## Layout
- `api/ai.ts` + `api/_lib/`: the serverless function (handler, server-side prompts, tests).
- `src/ai/`: `ask.ts` is the only entry point the UI calls; `client.ts` calls /api/ai; `redactor.ts`, `verifier.ts`, `ledger.ts`, `tailor.ts`, `errors.ts`, `mock.ts`.
- `src/data/sample-cv.ts` fictional sample person (never use real data).

## Hard rules
- The key is server-only (no VITE_ prefix). The client sends only {task, input}; prompts live on the server.
- Redaction runs in the browser before every call and is best-effort; the UI never claims otherwise and the ledger shows what was sent.
- The coach never invents achievements: use the `[metric]` placeholder.
- Service worker must never cache /api.
