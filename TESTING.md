# Manual test checklist

Tick each box. Note the browser and date at the top of any failure you want to fix. Items marked **(first look)** were never checked in a browser while this was built, so look at them closely.

Tests done by machine: `npm run typecheck`, `npm test`, `npm run build` (all must pass before you start).

## Redesign checks (added with the UI redesign; the screenshots below were taken in demo mode)

Verified in a headless browser at 1440, 1024 and 390 px in light and dark: no horizontal overflow, no text under 4.5:1 contrast (3:1 for large text), no interactive element under 44 px, and headings readable in dark mode. Run `node scripts/contrast.mjs` for the token pairs. Still worth a human look:

- [ ] Landing: the hero demo autoplays about six seconds, loops three times, pauses on hover, and **Replay** restarts it. With "reduce motion" on, it shows the finished state at once.
- [ ] Landing demo: type your own bullet and press **Improve**. The badge and receipt reflect what was really sent (demo: "Demo AI"; real mode: Sent to AI, with bytes sent and what was removed).
- [ ] The demo's rewrite ends in `[metric]` and never shows an invented number.
- [ ] Proof strip: the first stat reports the real result of the nine ATS checks on the sample CV, run in your browser (it shows "-/9" for a moment, then the count). Click it to list the nine checks.
- [ ] Ledger section: expanding the cloud rows shows the exact sample payload with `[NAME]` and `[EMAIL]` in violet. At 390 px the table becomes stacked rows.
- [ ] Editor: ledger icon shows a count badge; the ledger opens as a side sheet with a dimmed backdrop, traps focus, closes on Esc, and "See what was sent" on a suggestion opens it scrolled to that entry.
- [ ] Removing a bullet or an entry shows an **Undo** toast and Undo restores it.
- [ ] Set `localStorage["ai-cv-coach.pref.mockfail"]="1"` in demo mode, then press Improve: you get a friendly inline error with **Retry**. Remove the key to clear it.
- [ ] Download PDF shows a "PDF downloaded" toast and ticks the first-run checklist.

## 0. Setup

- [ ] `npm install` then `npm run dev`; page loads at http://localhost:5173 with no red errors in the browser console.
- [ ] Run each mode below with a fresh browser profile or after "Clear all my data" so first-run states appear.

---

## A. Demo mode (`VITE_USE_MOCK=1` in `.env`, restart the dev server)

### A1. Basics
- [ ] The editor top bar shows a **DEMO MODE** tag and the status pill reads **Demo mode**. AI badges read **Demo AI** (never "Ran on your device"), and receipts say a fake AI answered and nothing was sent.
- [ ] First run: the intro (headline, three promises, diagram) is shown; the Profile form shows the "New here?" note.
- [ ] On the landing page, **Start with a sample CV** loads the sample (no confirm prompt when the editor is empty) and opens the editor with a "Sample CV loaded" toast.
- [ ] Preview updates live while typing in any field. Reload the page: the CV is still there; the top bar shows "Saved on this device".
- [ ] A returning visitor with a saved CV opens straight into the editor. Menu (three dots) > **How it works** returns to the landing page; browser back returns to the editor.

### A2. AI coach (fake AI)
- [ ] Experience: **Improve** on a bullet shows a loading skeleton, then a before/after card with a green **On your device** badge.
- [ ] **Accept** replaces the bullet and updates the preview. **Reject** clears the card and leaves the bullet unchanged.
- [ ] **Improve** on an empty bullet shows the "write a rough bullet first" message, no error.
- [ ] Summary tab: **Write a summary for me** works with sample data; with an empty CV it asks you to add something first.
- [ ] Clicking the badge opens the privacy ledger.

### A3. Privacy ledger
- [ ] Lists each action with time, task, badge and reason; shows the exact redacted text sent, or "Demo mode: nothing was sent" in demo mode.
- [ ] **Clear ledger** empties it and shows the empty-state text. Escape closes the drawer and focus returns to the button that opened it.

### A4. Tailor to job
- [ ] Open **Tailor to job**. The note about never claiming experience you do not have is visible.
- [ ] Paste a real job description (a few paragraphs). After a moment a **keyword match %**, a progress bar, and **Matched** and **Missing** keyword chips appear. Chips have a tick or cross as well as colour.
- [ ] Add a missing keyword to your CV (for example in Skills), return to Tailor: the score goes up and the keyword moves to Matched.
- [ ] Paste fewer than about 40 characters: you get the "paste a job description" hint, no score.
- [ ] **Get AI suggestions** shows a skeleton, then keywords and suggestions (fake AI text) with a badge, plus the no-fabrication note. With an empty CV it asks you to add CV content first.

### A5. What an ATS reads **(first look)**
- [ ] Choose **ATS view** (segmented control) or the **ATS view** tab above the preview: the right panel shows the extracted PDF text with a checklist. There are two columns only, with no nested scroll areas.
- [ ] With the sample CV, the checklist mostly passes. Line order in the extracted text matches the page (name, contact line, headings, entries).
- [ ] Remove all Education and Skills content: the headings warning names the missing sections.
- [ ] Type an emoji or "★" into a bullet: an **odd characters** warning appears and the character is highlighted in the extracted text.
- [ ] With an empty CV it shows the empty-state message instead of an error. Switching back to **Preview** shows the CV paper again.

### A6. PDF
- [ ] **Download PDF** downloads `<Name>-CV.pdf`. Open it: text is selectable and searchable (Ctrl+F finds a word), one column, no images.
- [ ] Copy all text from the PDF and paste into a plain text editor: reading order is sensible.
- [ ] Browser print (Ctrl+P) prints only the CV paper, with no editor or top bar.

### A7. Your data
- [ ] **My data > Download backup** saves a `.json` named after the person and today's date. Open it: contains the CV, no ledger text.
- [ ] Change the CV, then **Restore** the backup file: you are asked to confirm replacing; after confirming the old CV is back.
- [ ] Restore a random JSON file, a non-JSON file and a very large file: each gives a friendly error and changes nothing.
- [ ] **Clear all my data** asks for confirmation; Cancel changes nothing; confirming empties the editor, the preview and the ledger. After a reload the CV stays empty and the first-run state shows again.

---

## B. Real mode (`OPENROUTER_API_KEY` and `OPENROUTER_MODEL` in `.env`, `VITE_USE_MOCK` empty)

- [ ] No "DEMO MODE" tag. The status pill reads **AI sends redacted text**; its popover says rewrites go to an AI model via OpenRouter and redaction is best-effort.
- [ ] **Improve** works and shows a violet **Sent to AI** badge with bytes sent and what was removed.
- [ ] Open the ledger: the entry shows the **exact text sent**. Your real name, email, phone and links appear as placeholders such as `[NAME]` and `[EMAIL]`.
- [ ] The accepted text has your real details restored where placeholders were.
- [ ] **Tailor to job > Get AI suggestions** returns suggestions; "missing" keywords the CV already contains are not listed.
- [ ] Errors read well and never show keys or raw error text: offline ("You are offline..."), and "AI is busy, try again in a moment." with a Retry button.
- [ ] Network tab: the only AI request is `POST /api/ai` with `{task, input}`; no key or prompt in the browser.

---

## D. Offline (production build only: `npm run build && npm run preview`, open the preview URL)

- [ ] Load the page once online, then reload once more (the service worker takes control).
- [ ] DevTools, Application, Service Workers: `sw.js` is activated. Cache storage has an `ai-cv-coach-shell-...` cache with the built files.
- [ ] Switch the network off (DevTools Network > Offline) and reload: the editor opens and your CV is intact. The **Offline** pill shows.
- [ ] Offline: edit, preview, PDF download and the ATS view all work (open the ATS view while online first if you want to be sure its code is cached).
- [ ] Offline: Tailor keyword score works; **Get AI suggestions** shows the offline message; nothing crashes.
- [ ] Back online: the pill disappears and AI works again.

## E. Look and feel **(first look)**

- [ ] **360 px wide** (DevTools device toolbar, 360 x 800): no horizontal scroll anywhere; top bar wraps; section tabs wrap; the diagram switches to the vertical timeline and its text is readable; drawers fit the screen.
- [ ] Also check 768 px and 1440 px. The editor stays two columns (editor left, Preview/ATS right) down to 1024 px and one column below.
- [ ] **Dark mode** (OS setting or DevTools Rendering > Emulate prefers-color-scheme): everything readable, badges keep their green and blue identities, the CV paper stays white.
- [ ] **Reduced motion** (DevTools Rendering > prefers-reduced-motion): skeleton shimmer and card or drawer animations stop.
- [ ] **Keyboard only:** Tab from the page start reaches **Skip to the editor** first; every control is reachable with a visible focus ring; Enter and Space work on buttons; the drawers close with Escape and give focus back.
- [ ] **Screen reader spot check:** save status, errors and loading skeletons are announced; the diagram has a text description; checklist items say passed or needs attention.
- [ ] Lighthouse (DevTools) accessibility score is high (aim 95+); note any contrast flags.

## F. Production site (after you deploy, see DEPLOY.md)

- [ ] The live URL loads over HTTPS and an AI action works.
- [ ] `/api/ai` rejects an unknown task (400), an input over 8 KB (413) and a request without a same-origin `Origin` (403).
- [ ] Offline test (section D) passes on the live site.
- [ ] No secrets in the built files: `grep -r AIza dist` finds nothing.
- [ ] `git log` shows only AbrarShuvo as author; `.env` is not tracked.
