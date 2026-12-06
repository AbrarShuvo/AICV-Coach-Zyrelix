# Threat model

A short, honest description of what AI CV Coach protects, from whom, and where the limits are.

## What is stored, and where

- Your CV, the privacy ledger and a few UI preferences live in this browser's `localStorage`. There is no account and no database. The site is static files.
- "My data" exports a CV as JSON, restores one, and clears everything the app stored (keys starting with `ai-cv-coach.`).

## What can leave your browser

Only the text of an AI action (Improve, Summary, Tailor), sent to this site's `/api/ai` function and on to an AI model through OpenRouter. Nothing else is sent: the CV itself, keyword scores, the ATS check and PDF export stay in the browser.

Before sending, `src/ai/redactor.ts` replaces your name, email, phone, links and address with placeholders (`[NAME]`, `[EMAIL]`, and so on) and restores them in the reply. The exact text sent is recorded in the privacy ledger. The server adds its own instructions around it; the client cannot send a prompt.

## What we do not claim

- Redaction is **best-effort**. It removes the details you entered in Profile plus common patterns (email, phone, links). It will not catch a name, employer or address you typed into a bullet that is not in Profile. Read the ledger.
- Once text reaches OpenRouter and the model provider it is processed under their terms and privacy policies. We do not control that. The function does not log the input or the key, but Vercel keeps normal request metadata.
- The reply is checked for new numbers, tools and names, but a model can still produce awkward or wrong wording. Review every suggestion.
- The ATS view and keyword score are guides, not promises about any particular ATS.
- Demo mode (`VITE_USE_MOCK=1`) uses a fake AI. Nothing is sent anywhere, and the UI says so.

## Threats considered

| Threat | Mitigation |
| --- | --- |
| API key theft | The key is a server-only env var (`OPENROUTER_API_KEY`, no `VITE_` prefix), sent to OpenRouter in a header, never logged, never in the bundle. `dist` is checked for it. |
| Personal details sent by accident | Redaction in the browser before every call; the ledger shows the exact payload |
| Arbitrary prompts / free LLM proxy | `/api/ai` accepts only `{task, input}` with `task` in a fixed allow-list; prompts are server-side templates; 8 KB input cap |
| Cross-site use of the endpoint | Same-origin check on the `Origin` header (localhost allowed only outside production) |
| Quota abuse | In-memory rate limit of 20 requests per 10 minutes per IP. Best-effort only: instances do not share memory and IPs can be rotated. Set a credit limit on the OpenRouter key and use Vercel Firewall for a hard limit. |
| The UI claiming something stayed local when it was sent | Receipts are computed from what was actually sent |
| Invented achievements in a CV | `[metric]` placeholder; verifier rejects new numbers, tools and names; tailoring never suggests claiming experience |
| Cross-site scripting | The UI is built with DOM APIs and `textContent` only (no `innerHTML`); imported JSON is sanitised and size-capped |
| Secrets in the repository | `.env` is ignored; history was scanned before the first push |
| Third-party tracking | No analytics, no external scripts or fonts |

## Out of scope

A compromised browser, malicious extensions, or someone with access to your unlocked device can read what is in local storage. Use "Clear all my data" on shared machines.

## Reporting a problem

Open an issue on the repository.
