# AI CV Coach

A free, ATS-friendly CV maker with an AI coach. Your CV stays in your browser. AI rewrites go to an AI model via OpenRouter with your name and contact details removed first.

Live: https://ai-cv-coach-wine.vercel.app

![Landing page](docs/screenshots/landing.png)

## What it does

- **Nine templates in two families.** Four ATS-safe templates (Classic, Modern, Compact, Academic) are the default: single column, real text, and every one passes the ATS read-back 9/9. Five Creative templates (Mono Poster, Portrait Bold, Warm Editorial, Noir Accent, Pop Block) are for emailing a CV directly or for design, marketing and media roles. Each Creative template is labelled in the gallery and the editor — "Creative: looks great to people, may not parse well in job portals" — and the ATS view always shows the honest score for the template you are using, never a faked pass. A one-click "Make an ATS-safe copy" switches the same content to the closest ATS-safe template.
- **Design panel.** A properties panel: docked as a fourth grid column at ≥1680px, a slide-over drawer below that, and a bottom sheet on mobile (Escape or the X closes it). Accent colour (6 presets, all AA on white), font pair (3), font size S/M/L, spacing tight/normal/roomy, page size A4/Letter, and a live "Fits on 1 page / Runs to N pages" note measured from the paper. Dark Creative templates have a print-friendly toggle that swaps the dark page for a light one.
- **Editor with live preview.** One app shell for the CV and portfolio editors, built from the same top bar (`src/ui/shell.ts`): brand, editable document name, CV | Portfolio switch, save status, undo/redo, theme toggle, privacy ledger with count, one ⋯ menu, one primary button — identical in both modes. A 240px left rail (section list with completion dots, drag to reorder, eye to hide, "+ Add section" at the bottom, slim dismissible getting-started checklist), a centre column (max 560px, one section's form at a time; Tailor to job, Cover letter, ATS view and Import sit in one non-wrapping segmented row), and a sticky right preview that never scrolls away (zoom 75% / 100% / Fit, Preview/ATS tabs). Reorder buttons live next to the form title — the rail is too narrow for label + up + down + eye. Under 900px the rail becomes a section dropdown and a bottom tab bar (Edit / Preview / Design) switches panels; the design drawer becomes a bottom sheet. Profile, summary, experience, education, projects and skills, saved automatically in your browser. No account. Sections can be reordered by drag-and-drop (keyboard accessible via the form-title buttons), hidden or shown, and Profile stays pinned at the top. Optional sections: Certifications, Languages, Volunteering, Awards, Custom.
- **Real-text PDF.** One column, standard headings, selectable text, no tables or icons, so applicant tracking systems can read it. The PDF matches the on-screen template, and Creative PDFs keep the same single-column text layer. The profile photo is never put in a PDF.
- **AI coach.** Improve a bullet or write a summary. Every suggestion is a before/after card with Accept and Reject. The coach never invents achievements: where a result is not quantified it inserts a `[metric]` placeholder for you to fill in.
- **Tailor to a job.** Paste a job description. A deterministic local check (no AI) shows which keywords your CV covers. Per missing keyword, "Where could this honestly go?" asks the AI which existing bullet could honestly mention it — or says the CV does not support it. Accepting a change shows the before/after score.
- **Cover letter.** A separate tab: redacted CV plus job post, tone plain/warm/formal, length short/standard, editable result, PDF export in the same template style. The verifier rejects invented employers, numbers and tools.
- **Import.** Drop a PDF (read in the browser with pdf.js), paste plain text, or import a JSON Resume file. Name, email, phone, links and location are extracted in the browser by regex; only the remaining text goes to the AI, and a review screen shows everything before it replaces your current CV.
- **Bullet strength meter.** Browser-only: action verb, result or `[metric]`, and length give each bullet a Weak / OK / Strong rating with a one-line tip.
- **Command menu.** Ctrl/Cmd+K: jump to a section, switch template, export, toggle theme. The shortcut is shown inside the menu's footer (Ctrl+K on Windows, ⌘K on Mac), not as a chip in the top bar.
- **Versions and undo.** Multiple CV versions in localStorage with duplicate and export/import-all-as-JSON; undo/redo (Ctrl+Z / Ctrl+Shift+Z) for edits and accepted AI changes, capped at 50 steps.
- **What an ATS reads.** The PDF is read back with pdf.js and shown with a pass/warn checklist.
- **Privacy ledger.** Every AI action is listed with the exact (redacted) text that was sent.
- **Profile photo (Creative templates only).** Uploaded and stored only in the browser (localStorage, downscaled to 512px), never sent to the AI or any server, removable with one click. The ledger notes "Profile photo: stays in your browser — never sent to the AI."
- **Portfolio (Template 1: Abrar Blog — Light).** Turn your CV into a complete personal portfolio website: start from the editor CV (contacts extracted in the browser, review screen first), paste CV text / JSON Resume, or a 7-step guided form. Same shell as the CV editor (rail, centre form, sticky preview, Design drawer, bottom tabs under 900px). Top bar (shared with the CV editor): save status, undo/redo, theme toggle, ledger, ⋯ menu, Preview in new tab, Download site (primary). The ⋯ menu holds Load sample, Minimal example, Copy JSON, Import JSON, Clear, Start over. Projects are compact cards (cover thumbnail, title, stack) that open into the form, drag to reorder. Photos use a drop zone with thumbnail preview and a crop dialog (square crop, in a native dialog). The preview header has a device toggle (Desktop 1200px / Tablet 768px / Mobile 390px — the iframe renders at the real device width, scaled to fit the column, so each size shows the site's true layout), a page picker (home or any case study), and open-in-new-tab. New portfolios default to the brand green accent, not violet. AI help (hero line, shorten bio, case study, project order) as before/after cards — the verifier never invents employers, clients, numbers or awards, and missing results stay as a highlighted `[metric]`. Photos live in IndexedDB (WebP, max 1600px, square crop tool) and never reach the AI — a test proves it. Download a static-site ZIP (index + per-project case-study pages, self-hosted fonts, no external requests, semantic HTML, alt text, meta + Open Graph, Person + WebSite JSON-LD, initials favicon, sitemap.xml, robots.txt, README.txt with 3-step deploy instructions for GitHub Pages, Vercel and Netlify). Copy as JSON / Import JSON included. No public hosting yet.
- **Works offline** for editing, preview and PDF. AI needs a connection.
- **Your data stays yours.** Export or restore a JSON backup, or clear everything with one button.

![Template gallery: four ATS-safe templates and five Creative templates](docs/screenshots/gallery.png)

![Mono Poster, one of the Creative templates](docs/screenshots/mono-poster.png)

## Privacy model

- **Green = runs in your browser:** keyword score, ATS check, PDF export, the CV itself (saved in `localStorage`), bullet meter, import parsing.
- **Violet = sent to AI:** Improve, Summary, Tailor, Import and Cover letter send text to `/api/ai`, a serverless function that calls an AI model through OpenRouter. Portfolio AI (hero line, bio, case study, project order) sends the same way, as the new `portfolio_hero`, `portfolio_bio`, `portfolio_case_study` and `portfolio_order` tasks.
- Before sending, the browser replaces your name, email, phone, links and address with placeholders (`src/ai/redactor.ts`) and restores them in the reply. This is **best-effort**: a name you typed into a bullet that is not in Profile is not caught. The ledger shows exactly what was sent.
- The reply is checked in plain code (`src/ai/verifier.ts`): no new numbers, tools or names, length and format rules.
- The profile photo is never part of any AI request. A test proves a stored photo never appears in an AI request body.
- The OpenRouter API key lives only in a server environment variable. The browser never sees it or the prompt templates. The server does not log your text. OpenRouter and the model provider you choose process it under their own terms.

Details: `THREAT_MODEL.md`.

## How a request flows

```
browser: redact -> POST /api/ai {task, input} -> api/ai.ts: origin check, size cap, rate limit,
         build prompt from server template -> OpenRouter chat completions (retry on busy) -> {text}
browser: restore placeholders -> verify -> suggestion card + ledger entry
```

`task` is one of `improve`, `summary`, `tailor`, `import`, `cover_letter`, `portfolio_hero`, `portfolio_bio`, `portfolio_case_study`, `portfolio_order`. Anything else is rejected. Prompts are built on the server; the client never sends a prompt. `src/ai/ask.ts` is the only entry point the UI calls.

## Run locally

Requires Node 20+.

```bash
npm install
cp .env.example .env     # set OPENROUTER_API_KEY and OPENROUTER_MODEL (key from https://openrouter.ai/keys)
npm run dev
```

`npm run dev` serves the app and `/api/ai` together: a small Vite plugin runs the same handler the Vercel function uses and reads `OPENROUTER_API_KEY` and `OPENROUTER_MODEL` from `.env` on the server side only. To run exactly as Vercel does, use `npx vercel dev` instead.

**Demo mode (no key):** set `VITE_USE_MOCK=1` in `.env` and restart. A fake AI answers and the top bar says DEMO MODE.

Other commands: `npm test`, `npm run typecheck`, `npm run build`, `node scripts/contrast.mjs`.

## Deploy

Vercel. See `DEPLOY.md`.

## Configuration

| Name | Where | Notes |
| --- | --- | --- |
| `OPENROUTER_API_KEY` | server only | Required for real AI. No `VITE_` prefix, so it is never bundled. |
| `OPENROUTER_MODEL` | server only | Required. An OpenRouter model id. Recommended: `anthropic/claude-haiku-5.5`. Without it the app reports "AI not set up". |
| `VITE_USE_MOCK` | build time | `1` = fake AI, no key needed. |

## Layout

```
api/ai.ts        the one serverless function; api/_lib has the handler, prompt templates and tests
src/ai/          ask (entry), client, redactor, verifier, ledger, tailor, errors, mock
src/cv/          CV data, text, PDF builder, PDF reader, ATS checks, storage, backup,
                 templates, design settings, sections, import, meter, history, versions, photo
src/ui/          DOM-only UI (no framework): app, editor, forms, tailor, ATS view, cover letter,
                 import view, design panel, section list, command menu, template gallery,
                 shell (mode switch, zoom, shortcuts), landing/, sheets
src/styles/      tokens, base, components (one button/segmented/select/input set),
                 editor, portfolio, landing, motion, command menu, sections
src/offline/     service worker generator (never caches /api)
docs/            screenshots used by this README
```

Stack: Vite, TypeScript (no UI framework), jsPDF, pdf.js, Vitest, Vercel Functions. Fonts are self-hosted from `@fontsource` packages and bundled by Vite; no runtime network font requests.

## Docs

`DEPLOY.md`, `THREAT_MODEL.md`, `DECISIONS.md`, `DESIGN.md`, `TESTING.md`, `CHANGELOG.md`.

## License

Apache 2.0. See `LICENSE`. Author: AbrarShuvo.
