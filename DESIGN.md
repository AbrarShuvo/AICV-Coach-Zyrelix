# Design system

One token set shared by the landing page and the editor. Source of truth: `src/styles/tokens.css`. This file describes the system as built in the Framer redesign (Prompt 7, 2026-12-01); if it disagrees with the CSS, the CSS wins and this file is stale.

## Positioning in the UI

Outcome first (sharper bullets, a PDF that parses). Privacy is the proof under the claim, never the headline. Tone: calm, precise, slightly technical. No exclamation marks, no hype words. The design should feel like a calm, precise writing tool, not a generated landing page: no centered hero, no rows of three identical cards, no gradient glow buttons, no pill badges everywhere, no mono eyebrow labels, no vague copy, no purposeless motion. The visual language follows Framer's style (dark-first canvas, hairline borders, large radii, huge tight-tracked grotesk headlines, white pill primary on dark) with our own copy, logo and brand green — never Framer's brand, wording or assets.

## Colour tokens

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| `--bg` | `#FFFFFF` | `#000000` | page |
| `--surface` | `#FFFFFF` | `#141414` | cards, inputs |
| `--sunk` | `#F3F3F3` | `#1F1F1F` | wells, table headers, code |
| `--elevated` | `#FAFAFA` | `#242424` | raised panels |
| `--ink` | `#111111` | `#FFFFFF` | text |
| `--muted` | `#666666` | `#999999` | secondary text, mono labels |
| `--brand` | `#0F5132` | `#34D399` | primary actions, focus ring, links, "ran locally" text |
| `--on-brand` | `#FFFFFF` | `#000000` | text on a brand fill |
| `--accent` | `#1F2937` (fallback) | `#1F2937` (fallback) | user-chosen design accent on the CV paper (set inline by `preview.ts`); the fallback is the default Ink preset, not mint |
| `--cloud` | `#6B5CA5` | `#B7ABF0` | sent to AI |
| `--warn` | `#B4532A` | `#F0A483` | needs attention (dots, borders, icons) |
| `--warn-ink` | `#99401F` | `#F0A483` | warning text on tinted or sunk backgrounds |
| `--local-bg` / `--cloud-bg` / `--warn-bg` | `#E3F3E8` / `#ECE8F7` / `#FAE9DF` | `#16301F` / `#231F3A` / `#3A2118` | tinted fills |
| `--line` | `rgb(0 0 0 / .08)` | `rgb(255 255 255 / .06)` | 1px borders |
| `--line-strong` | `rgb(0 0 0 / .16)` | `rgb(255 255 255 / .12)` | stronger 1px borders |

### Semantic colour rule (strict, everywhere)

- **Green = runs in your browser** (local checks, passes, matched keywords).
- **Violet = sent to AI** (redacted text sent to the AI model, placeholders in payloads).
- **Clay = needs attention** (warnings, missing keywords, errors, destructive confirmations).

A colour is never used outside its meaning. Neutral UI (buttons, tabs, text) uses ink, muted, surface and the brand green only for primary actions and focus. Every coloured dot carries a text label.

**Mint (`#B9E3C6`) is reserved for success moments only** — a passed check, an accepted rewrite, an improved score. It is never used as decoration: not as a hero underline, not as a gauge zone band, not as a default accent. The mint highlight on an accepted rewrite fades out over ~1s.

Contrast: every text/background pair is checked by `scripts/contrast.mjs` (run `node scripts/contrast.mjs`); all must be at least 4.5:1 in both themes.

### Colour grading

- **Grain:** one `body::after` overlay, inline SVG `feTurbulence` data-URI, 4% opacity, `pointer-events: none`, fixed, over the cream background and dark sections in both themes. `mix-blend-mode: multiply` in light, `screen` in dark. Subtle on purpose — visible on close inspection, never dirty.
- **Hero wash:** `.hero-page::before`, one large static radial gradient, deep green (`#0F5132` at 38% in light, stronger in dark) fading into cream in light theme and into near-black in dark theme. Static only. No animated or glowing gradients anywhere.
- **Paper:** the CV preview looks like real paper — warm white `#FFFDF8`, an inset edge highlight plus two layered soft shadows. The CV content itself stays plain and ATS-safe; only the paper treatment around it is styled.

## Type

- **Fraunces** (self-hosted): display type — H1 and H2. Italic 400 for the emphasised phrase in the H1.
- **Instrument Sans** (self-hosted): all body and UI text. (Inter was used before v2 and is gone.)
- **Anton** (self-hosted): condensed display face for Creative templates only (giant names on Mono Poster, Portrait Bold, Noir Accent, Pop Block).
- **JetBrains Mono Variable** (self-hosted): numbers and ledger text only — microcopy, labels, payload text, every numeral in a stat. Tabular figures.
- Scale: **64 / 40 / 28 / 20 / 16 / 14 / 12 px** (`--fs-64` … `--fs-12`). The older 72 / 48 / 32 sizes are kept in `tokens.css` as aliases; use the scale above. H1 is `--fs-64` (`clamp(2.5rem, 5vw, 4rem)`), line-height 1.05, letter-spacing -0.02em. Body is 17px (`--fs-body`), max-width 62ch.
- Every heading and text element sets its colour explicitly (`color: var(--ink)` or a semantic token). Nothing inherits a colour from outside its component.

No runtime network requests: fonts come from `@fontsource` packages, bundled by Vite.

## Spacing, shape, elevation

- 4px grid: `--s-1` 4, `--s-2` 8, `--s-3` 12, `--s-4` 16, `--s-5` 24, `--s-6` 32, `--s-7` 48, `--s-8` 64, `--s-9` 96.
- Section rhythm: 96px desktop, 56px mobile.
- Radius: 12px cards, 8px inputs and buttons, 999px pills. Inner radius = outer radius minus padding.
- Shadow: one token, `0 1px 2px rgb(0 0 0 / .04), 0 8px 24px rgb(0 0 0 / .06)`. Prefer 1px borders.

## Buttons

Flat, solid fill, no gradients, glow or shine sweep:

- Primary: solid `--brand` fill, `background-image: none`, 1px inner border (`inset 0 0 0 1px rgb(255 255 255 / .16)`), subtle shadow, **8px radius**, weight 600.
- Hover: colour shift only (primary lightens slightly via `color-mix`). Active: `translateY(1px)`. Focus: 2px brand ring, 2px offset.
- Secondary and quiet: border and background shift, no lift. **Nav links:** hover colour shift only (no growing underline).

## Templates

Two families, one gallery. Thumbnails render from the user's own CV, never from reference images.

### ATS-safe (default)

| Template | Look | Notes |
| --- | --- | --- |
| Classic | Serif headings, ruled sections | The format recruiters expect |
| Modern | Sans, accent colour on headings, 3px accent header rule, tracked uppercase headings, no section rules | |
| Compact | Same structure, tighter leading and margins | Fits a full career on one page; the paper is visibly shorter |
| Academic | Centred serif header, education first | For research and teaching roles |

All four are single column, real text, and pass the ATS read-back 9/9 on the sample CV (one test per template). The PDF export matches the on-screen template, including the design-panel settings (accent, font pair, size, spacing, page size). Headings are template-owned; the font pair drives body text only, so a template never loses its character under a different pair.

### Creative

For emailing a CV directly, and for design, marketing and media roles. Each carries the label "Creative: looks great to people, may not parse well in job portals." in the gallery and in the editor, and the ATS view shows the real score for that template — never a faked pass.

| Template | Look | ATS-safe copy |
| --- | --- | --- |
| Mono Poster | Charcoal page, huge condensed name, outlined pill section labels, outlined skill pills | Compact |
| Portrait Bold | Full-bleed black-and-white photo background with dark overlay, oversized condensed uppercase name, semi-transparent dark panels, one light contact card, thin accent bars | Modern |
| Warm Editorial | Cream page, warm-brown serif name, square photo top-left, serif headings with thin underline rules, two balanced columns, thin outlined skill pills | Classic |
| Noir Accent | Black page, vertical contact strip down the left edge, condensed uppercase headings, one strong red accent (script-style surname, small line doodles), photo in a soft rounded blob, red outlined skill pills | Compact |
| Pop Block | White page, very large name in vivid purple, lime tilted job-title label, photo and contact in a solid purple card, filled pill section headings, playful shapes at the page edges | Modern |

Creative PDFs keep a real single-column text layer (colour and heading style only); the photo is an on-screen feature and never goes into a PDF. Dark Creative templates have a print-friendly toggle that swaps the dark page for a light one, on screen and in the PDF. The optional profile photo is stored only in the browser (localStorage, downscaled to 512px JPEG), never sent to the AI or any server.

All templates are original designs inspired by style directions. No existing template's exact layout, artwork or placeholder text is reproduced.

### Portfolio (4 templates, Pass 3)

Rendered from the same portfolio data as a complete static site (index + case-study pages + sitemap + README in the ZIP). All four are original, no gradient text, no stock photos, no testimonials section.

| Template | Look | Fixed palette / fonts |
| --- | --- | --- |
| Abrar Blog — Light | Bento grid, lemon CTA, dark footer with a giant wordmark | Theme accent/mode/fonts apply |
| Elias — Editorial | Paper editorial hero: giant two-line name, hardcover projects, a letter to tomorrow | Fixed: paper `#f6f4f0`, accent `#ff4829`, Inter 900 + Figtree + IBM Plex Mono |
| Dark Studio | Black canvas, giant left-aligned name, projects as large media tiles, green accents | Fixed: bg `#050505`, accent `#34d399`, Inter 900 + Figtree + IBM Plex Mono |
| Bento | Glass bento grid: white canvas, frosted tiles, soft solid tints, violet accent | Fixed: page `#fdfdfc`, accent `#5b29fe`, Plus Jakarta Sans |

Templates 2–4 force their own palette and fonts: the Design drawer disables the accent, mode and fonts controls while one is active (note under the drawer says so), `sanitizePortfolio` forces the font set on load, and the ZIP export bundles the forced font set and the template's favicon accent. Each template renders from sample data and from minimal data (empty sections hide cleanly, no gaps); each has a `render-*.test.ts` with sample + minimal + case-study coverage.

## Component system

One set, defined once in `src/styles/components.css` and used by both editors (`src/ui/shell.ts` holds the shared helpers: mode switch, zoom math, shortcut label). See the CSS; this is the contract:

- **Controls:** one segmented control, one chip style, one button set (primary solid, secondary outline, ghost, icon), one select (`.ui-select`, custom, not native look), one checkbox/switch style (brand colour via `accent-color`, never browser purple), one text input. Heights 36px compact, 44px touch (`--hit`). Radius 8px controls, 12px panels, 999px pills.
- **Labels:** 13px sans, medium weight, sentence case. Mono only for numbers, the ledger and file names. No uppercase mono labels. Section title 20px, panel title 15px semibold. Big serif display type is landing-only.
- **Spacing:** 4/8/12/16/24/32 scale. Forms use a 2-column grid where fields are short (dates, city, phone) and full width only for long text.
- **Colours:** neutral surfaces; the brand green is the only primary action colour; semantic colours only for status. New portfolios default to the blog's real violet accent `#5b29fe` (Dec 2026 — was brand green before).
- **Icons:** one set (Lucide, 16/20px, 1.5 stroke, `currentColor`) — see below.
- **States:** hover, focus-visible ring, active, disabled and loading for every control. Empty states with one clear action.

## Motion

Only five moments. 150–250ms, one easing curve `cubic-bezier(.2,.8,.2,1)`, transform/opacity only. Nothing loops. No parallax, glow, shine, magnetic buttons, cursor effects or floating shapes.

1. **Landing hero:** the sample CV page assembles section by section as the user scrolls — native CSS scroll-driven animations (`animation-timeline: view()`), with an IntersectionObserver fallback.
2. **Template switch:** the View Transitions API (`document.startViewTransition`) morphs the CV page to the new layout; instant swap if unsupported.
3. **AI rewrite accepted:** the old bullet strikes through, the new text fades in, the changed line gets a brief mint highlight that fades out over ~1s.
4. **Match score improves:** the number counts up and the gauge arc fills to the new value (the arc is a registered `@property`, so the fill animates instead of jumping).
5. **Micro-interactions:** button press `translateY(1px)`, hover colour shift, sliding tab indicator, side panels slide in (`drawer-in` for the Design drawer, `section-in` for the section-switch cross-fade, both 200ms).

Everything is disabled under `prefers-reduced-motion` (content is shown in its end state immediately). `data-motion="off"` on the root forces this for testing.

**Pass 3 (landing only, supersedes the above for the landing page):** sections and product frames fade up 20px with slight scale 0.98→1 on enter, 600ms ease-out; nav dropdowns 150ms fade/scale; template cards lift 600ms on hover. The old scroll-assemble hero moment (1) is removed — the hero is now a 12s scripted editor demo loop and the spotlight cycles portfolio states every 4s; both loops are JS-driven (transform/opacity only), pause on hover, and show a static final frame under reduced motion. The editor keeps the 150–250ms interactions above.

## Icons

Inline SVG only: Lucide paths, 1.5 stroke, `currentColor`, sized to cap height (`1.1em`). No icon fonts, no emoji, no unicode glyphs. See `src/ui/icons.ts`. The shell uses `eye` / `eye-off` for hide/show, `tablet` / `smartphone` / `monitor` for the preview device toggle, `sliders-horizontal` for Design, `image` for the photo drop zone, `redo-2` for portfolio redo.

## Accessibility

WCAG AA text contrast, 2px brand focus ring with 2px offset, 44px minimum hit targets (`--hit: 2.75rem`), keyboard-operable editor with `aria-live` results, dialogs with focus trap and Escape, meaning never carried by colour alone. Skeletons appear only for real loading. Numbers use tabular figures.

## Layout

Mobile-first; one column under 768px. At 390px the editor uses Edit/Preview tabs and has no horizontal scroll.

- **Landing:** nav, asymmetric hero (left headline + one sentence, right a large HTML render of the editor with a real A4 page from the sample CV), one primary button + one text link, proof strip, how it works, job match, ledger, document, FAQ, footer. The nav is solid (surface at 92% + blur + hairline border) so text from sections underneath never shows through, including over the dark proof strip. The step cards show real mini UI — a job-post snippet with found/missing keywords highlighted — never fake grey skeleton lines. The hero sample CV is real paper (warm white, two soft shadows) with a tightened gap to the hero copy.
- **Editor (one shell for CV and Portfolio):** 56px top bar (brand, editable document name, CV | Portfolio mode switch, save status, theme toggle, one ⋯ menu, one primary button — Download PDF / Download site). Three zones on desktop: a 240px left rail (section list with completion dots, drag to reorder, eye icon to hide, "+ Add section" / "+ Add project" at the bottom, slim dismissible getting-started checklist), a centre column (max 560px, the form for the selected section only; Tailor to job, Cover letter, ATS view and Import in one non-wrapping segmented row; section reorder buttons sit next to the form title, because the rail is too narrow for label + up + down + eye), and a sticky right preview (never scrolls away; zoom 75% / 100% / Fit; Preview/ATS tabs). Design settings (template, accent, fonts, size, spacing, page size, page fit) live in a Design drawer that slides over the preview (z-index above the sticky top bar; a full-height viewport overlay under 900px), never in the main scroll. Under 900px the rail becomes a section dropdown and a bottom tab bar (Edit / Preview / Design) switches panels; tab taps never move focus (mousedown default prevented) and never drag the page. The portfolio preview renders at the real device width (Desktop 1200px / Tablet 768px / Mobile 390px, scaled to fit the column via `previewFrameSize` in `src/ui/portfolio.ts`), so each device size shows the site's true layout. The design panel sits in the drawer; the gallery is reached from the editor.

## Theme

Light and dark via a 44px toggle in the nav and the editor bar; default follows the OS; saved choice applied before first paint by `public/theme-init.js`; 150ms colour cross-fade. The CV paper stays a light page in both themes (paper is paper).

## Pass 3 — Framer-structured rebuild (2026-12-01, brief: "pass 3 — previous passes were not applied enough")

Study: framer.com homepage studied 2026-12-01 in the cloud browser (1919px viewport — same ≥1280px desktop breakpoint as 1440px, content column ~1200px centred; a true 390px view could NOT be observed there, so all 390 notes are inferred and must be verified in a real 390px viewport during the build). Full-page PDF + 10 rendered pages in `../framer-study/` (`framer-home-01..10.png`, 144dpi). Raw HTML in `../framer-study/home.html`, `templates.html`, `pricing.html`. /features redirects to the homepage, so the homepage is the reference. NOTHING of Framer's was copied: no logo, wordmark, text, images, videos, customer logos or source code — structure, layout, spacing, type scale and rhythm only, with our own product UI, templates, copy and brand green where Framer uses blue.

Global system observed on framer.com: pure black (#000) canvas top to bottom, white headings, mid-grey (#9a9a9a–#b0b0b0) body, bright blue accent (ours: brand green), white pill primary with black text, cards #111–#1a1a1a with 1px #262626–#333 borders, radii ~16–24px, H1 ~56–64px / H2 ~40–48px / H3 ~24–28px / body 15–17px, ~80–120px between major sections. Product visuals are always real UI in browser-like frames, never illustrations.

### Homepage section map (framer.com → our equivalent)

| # | framer.com homepage section | Our equivalent |
|---|---|---|
| 1 | Nav — sticky transparent black, wordmark left, Product/Solutions/Resources/Enterprise/Pricing, Log in + white pill Sign up; Platform hover opens a full-width 4-column mega-dropdown + Updates card | Nav — transparent black, logo left, Product / Templates / Resources with dropdown panels (icon + title + one line each), right: "Open editor" text link + white pill "Start free" |
| 2 | Hero — CENTRED H1 (2–3 lines), centred grey subline, wide dark prompt box, 4 pill chips, white pill CTA + dark outlined button. No hero image above the fold; the prompt IS the interaction | Hero — LEFT-ALIGNED 2-line headline, one muted subline, small white pill CTA + muted link, note on the right ("Free · No account · Nothing stored online"). Below: FULL-WIDTH framed product demo of our editor (left section panel, white CV page on dark canvas, right AI panel) with a 10–15s scripted loop (bullet selected → Improve → old line strikes through → new line types in → ledger shows "name and email removed" → match score ticks up). NOTE: the brief explicitly specifies the left-aligned hero + full-width demo (Framer's earlier hero pattern, also on /templates) — it overrides the current homepage's centred prompt-box hero, which does not fit our product (we have no agent prompt box; our hero interaction is the editor demo). |
| 3 | Hero demo video — full-width 16:9 rounded frame, autoplay screen recording, duration badge | (folded into our hero: the framed editor demo IS the product visual; no separate video section) |
| 4 | Proof / logo row — centred muted-grey scrolling marquee of customer logos, no headline, "Meet our customers →" link | Proof row — our honest stats styled like Framer's logo row (centred, muted, spacious). No fake logos. |
| 5 | Biggest product section — H2 left "The website builder for shipping standout sites" + right "Start building" link, very large canvas screenshot (~1200px), then 3-col how-it-works underneath (01/02/03) | SPOTLIGHT "Your CV, as a website" — huge headline, then a large framed browser window showing a real generated portfolio, auto-scrolling slowly, with a small floating control panel beside it (template, accent, dark/light) that visibly changes the site in the loop. CTA "Build your portfolio". |
| 6 | Agents section — H2 left + pill button top-right, then headline + large product shot repeated (Explorations strip, Design with agent, CMS with agent, Code with agent, MCP terminal) | Feature sections in Framer's rhythm (headline left, small button right, large dark framed product shot below): (a) Tailor to a job — job post left with highlighted keywords, CV right with matching lines highlighted, compact score in the panel header; (b) ATS view — PDF text read-back panel with the 9 checks as a clean list; (c) Privacy ledger — real ledger panel showing redacted text being sent; (d) Cover letter — editor with the letter being drafted. |
| 7 | Full-platform feature grid — H2 left + grey subline, dense 3-col grid of 9 dark cards, each with a small live UI visual on top + H3 + short body | (folded into §6: our four feature sections carry the platform proof; no separate 9-card grid — our product has four proof features, not nine) |
| 8 | Shipped gallery — H2 left + "See Framer sites →" right, horizontal scrolling masonry strip of ~10–12 site screenshots, mixed sizes, edge-to-edge | Templates gallery — grid of large, real thumbnails of every CV template and portfolio template (rendered from sample data, never grey boxes), each with name, category tag and hover state (lift + "Preview" / "Use template" buttons). Tabs: All / CV / Portfolio. (Gallery grid, not a scrolling strip — our templates are the content, not customer sites.) |
| 9 | Trusted by teams — H2 left + "Read stories →" right, 4×2 grid of 8 story cards (logo + site screenshot + "Read story") | (no equivalent — we have no customer stories; do NOT invent testimonials or logos. The proof row in §4 carries our honest stats instead.) |
| 10 | Template marketplace — H2 left "Explore the marketplace" + resource count + "Browse the marketplace →", panel with tabs Templates/Components/Plugins/Vectors, search field, category chips, sort controls, 4-col grid of template cards (preview, name, creator, price) | (same gallery as §8 — the marketplace panel pattern (tabs + search + chips + 4-col grid) is the model for our gallery's tabs and cards) |
| 11 | Closing CTA band — centred H2 "Your next idea starts here", the hero prompt box repeated, same 4 chips, "Start without AI →" below. Still black, separated only by ~100px padding | Closing CTA band + FAQ accordion above it — H2 centred, white pill CTA, still black. FAQ is NOT on framer.com's homepage (text search found nothing) — it is on /pricing; our FAQ follows the pricing-page accordion pattern in Framer's style, as the brief requires. |
| 12 | Footer — black, ~1200px max-width, very tall, 6 link columns (Product, Marketplace, Resources, Solutions, Compare, Company) with white ~14px semibold headings, grey ~14px links, tiny outlined "NEW" pills; bottom bar: wordmark, language selector, social icons, "All services online" (blue dot), "© 2026", CCPA link | Multi-column footer in the same structure with OUR links (Product, Templates, Resources, Company + our pages), same heading/link sizes, bottom bar with our wordmark, status and © line. No Framer links, no copied column contents. |

### Pass-3 global rules (from the brief, override earlier passes where they conflict)

- Dark (#000-near black) is the DEFAULT for everyone, every section, top to bottom. No white, grey or cream section backgrounds in dark mode. Light theme stays as an option via the toggle. `<meta name="theme-color">` is black.
- ONE grotesk font for everything, self-hosted (closest free match to Framer's look, e.g. Inter Display or Geist), weights 500–600 for headlines. Remove Fraunces from the logo and UI.
- Remove all gradient text (e.g. the orange→pink→purple headline), purple labels, grey placeholder boxes and generic chip/pill rows.
- Motion (Framer feel): sections and product frames fade up 16–24px with slight scale 0.98→1 on enter, 500–700ms ease-out; nav dropdowns 150ms fade/scale; template cards lift on hover; hero and portfolio demos loop smoothly and pause on hover. Transform/opacity only; static final frames under prefers-reduced-motion. (This supersedes the P6 150–250ms / P7 200–600ms ranges for the landing.)
- Portfolio templates (≥3, all original, no gradient text, no stock photos, no fake testimonials; must look great with sample data AND with minimal data): 1. "Blog Light" (existing, polish it). 2. "Dark Studio" (NEW: black canvas, big left-aligned name, projects as large media tiles, subtle motion on scroll). 3. "Bento" (NEW: glass bento grid — rounded tiles, frosted panels, soft blended colours — projects and skills as tiles).
- Portfolio start page (/#/portfolio): split screen — left: the three ways to start (From my CV, Import text/JSON, Guided form) as compact clean options; right: large live preview of the selected template with the user's data (or sample data), template switcher underneath showing thumbnails; switching template animates the preview (cross-fade + slight scale).
- Portfolio editor: Framer-editor-like shell — left panel (sections/pages), centre dark canvas with the site preview at device sizes, right properties panel (template, accent, fonts, mode). Preview must render (CSP `frame-ancestors 'self'`, no X-Frame-Options block).
- Proof required: screenshots of each of our sections next to the matching framer.com section at 1440 and 390, saved in `/docs/redesign/` in the repo and linked in the final report. Do not report done until each pair looks like the same design family. Confirm the deploy: open the live URL, check the build hash changed, screenshot the live hero.
- Lighthouse 90+ is a brief requirement but there is NO Lighthouse runner on this VM — do not claim a score; report it as unmeasured.

### Templates + pricing study (2026-12-01, same 1919px viewport; full-page PDFs + rendered pages in `../framer-study/`)

- /templates (→ /marketplace/templates/): header with Marketplace pill left, tabs centre (Templates active / Components / Plugins / Vectors), search right. Hero left-aligned H1 "Templates" ~32px + grey subtext (2 lines, max-width ~540px); right side a dark promo card. Category directory: 10 columns, bold white name + 4 grey links each. Sort toolbar: "Trending" filled pill active, "Best"/"Recent" plain text; right: three dropdown buttons (All, Price, Style). Grid: 4 columns, 24–28px gutters, cards large — preview ~285×214 (4:3), radius 12–16px; name bold white ~15px, creator grey ~14px below, price pill right-aligned on the name line (Free/$99/$129). Hover observed: NO visible overlay, button, zoom or colour change — the brief still requires our hover state (lift + "Preview" / "Use template" buttons); the brief wins. Infinite scroll, no closing CTA, no footer reached.
- /pricing: hero left-aligned H1 "Start free, then scale your site" 48–56px; right: "Yearly billing" label + pill toggle (ON default). 4 plan cards (~285×480, dark charcoal, radius 16–20px): name 18px bold + tagline, price 40–48px bold, credits line, feature list 14–15px, CTA pinned bottom; Pro highlighted with a blue "Most popular" pill and the only white CTA. Comparison table with sticky headers, blue checks, grey dashes. Add-ons: 3 cards. FAQ: centred "FAQ" ~40px, narrow centred column ~410px, 11 questions white bold ~20px, answers grey ~17px directly below, 50–60px gaps — NOT a collapsing accordion in the observed state (all answers visible at once, no chevron, clicking does nothing). The brief still specifies an FAQ accordion for our site; the brief wins, styled in Framer's visual language. Footer: same 6 columns as the homepage.

### Pass 3 — as built (2026-12-01, gate: build + verify, no push yet)

**Global.** Dark is the default (`public/theme-init.js` already dark-unless-saved; no change needed). `index.html` has one `<meta name="theme-color" content="#000000">`. Inter Variable is the only UI/landing font (weights 500–600 for headlines); Fraunces is gone from the logo and UI chrome (`.wordmark`, `.sheet-link`, `.step-n` are now `font-sans`) — `--font-serif` stays in `tokens.css` only because CV paper templates use it. No gradient text anywhere in the landing or Template 1 (Template 1's `.grad-text` became a solid `.hero-accent`); `.section-alt` bands are light-theme only; the dead hero green wash is removed. Violet appears only with its established meaning (content sent to the AI, in ledger/payload views).

**Landing (`src/ui/landing/landing.ts`, `src/styles/landing.css`, `src/styles/motion.css`).** Nav: Product / Templates / Resources rich dropdowns (icon + title + one line each), "Open editor" text link + white pill "Start free", theme toggle, mobile sheet. Hero: left-aligned 2-line headline, muted subline, white pill CTA + muted link, "Free · No account · Nothing stored online" note, then a full-width framed editor demo (section rail, real sample-CV paper, AI panel) running a 12s scripted loop — bullet selected → Improve → old line strikes through → new line types in → ledger shows "name and email removed" → match score counts 67 → 71; pauses on hover, static final frame under reduced motion. Proof: 4 stats, all computed from code (9/9 ATS checks from a real PDF run, 0 copies stored, template count `TEMPLATE_ORDER.length + PORTFOLIO_TEMPLATES.length` = 13, real-text PDF). Spotlight: huge headline, large framed `srcdoc` iframe of `renderPortfolioHtml(samplePortfolio())` auto-scrolling slowly, control panel BESIDE the frame (template chips, accent dots, light/dark chips) cycling 5 states every 4s and visibly changing the site; CTA "Build your portfolio". Templates gallery: tabs All / CV / Portfolio, 9 CV cards (real `fitThumbs` miniatures) + 4 portfolio cards (real `srcdoc` miniatures via `fitPfThumb`), hover lift + Preview / Use template buttons. Features (headline left, small button right, large dark framed real-UI shot below): Tailor (job post with highlighted keywords, CV with matching lines highlighted, compact "Match 67%" in the frame header), ATS (real PDF text read-back + the 9 checks as a clean list), Privacy ledger (the real `SAMPLE_LEDGER` table), Cover letter (editor with the sample letter + static caret). How it works: 3 numbered steps with small real product visuals. FAQ: accordion (6 Q&As). Closing CTA band (centred) + 5-column footer (Product, Templates, Resources, Company + brand) with our links only.

**Portfolio start page (`src/ui/portfolio.ts`, `src/styles/portfolio.css`).** Split screen 5fr/7fr: left, the three start options as compact cards (From my CV, Import text/JSON, Guided form) plus Continue when a save exists; right, a large live preview (1200px layout scaled into the column, 900px slice) of the selected template with the user's data (saved portfolio, else editor CV converted, else sample data) and a 4-thumbnail switcher underneath. Switching cross-fades + scales 0.98 over 300ms and sets `startTemplate`, which the start/import/continue actions apply when the user enters the editor — selecting a template never rewrites a save by itself.

**Portfolio editor.** The P6 exact top bar and the Template control in the CV Design panel are unchanged. The portfolio Design drawer now disables accent/mode/fonts for the three fixed-palette templates (Elias, Dark Studio, Bento) with a per-template note.

**Verification (this copy).** `npx tsc --noEmit` clean; `npx vitest run` 421 passed + 1 skipped (baseline 369 + 20 Dark Studio + 21 Bento + 11 Pass 3); `npm run build` OK (only the pre-existing >500 kB chunk warning); `node scripts/contrast.mjs` all pass, including 13 Dark Studio pairs and 17 Bento pairs at AA 4.5:1. Proof pairs: `docs/redesign/` (one pair per section per width, 1440 + 390; the 390 pairs use the framer desktop crop, labelled as such — no 390px framer reference exists). Lighthouse unmeasured (no runner on this VM); do not claim a score.

**Real blog colours (2026-12-02, after Abrar's review of the screenshots).** Abrar: Bento and Blog should use their real colours — the green-and-cream rendering was wrong. Verified against the real blog (`AbrarShuvo/blog`): violet `#5b29fe`, lemon `#fff84b`, white `#fdfdfc`, lavender `#f3eef5`, orange `#ff531a`. Changes: the portfolio default accent is now violet (was brand green `#0f5132`); the accent presets list violet first; Bento's fixed palette is now white page `#fdfdfc`, violet accent, tints lavender / lemon / pale violet `#f0ecf8` (was cream page, green accent, sage / peach / sky) with the header backdrop, glass tile blend and `.bn-btn-green` → `.bn-btn-accent` updated to match; the ZIP favicon for Bento is violet; the spotlight's first state is Blog Light in violet light (second state green dark, so both accent dots still work). Dark Studio is untouched. An earlier green-and-cream attempt (cream Blog Light page, green buttons, green-only Bento tints) was reverted the same night before any push, after Abrar said "No". Verification re-run after the change: tsc clean, vitest 421 passed + 1 skipped, build OK, contrast AA all four sets; the `pf/` fixtures were regenerated (`npx tsx gen-pf.ts` — the old fixtures hard-coded the green accent and the old Bento palette, so screenshots showed green until they were regenerated), all screenshots re-captured and the 26 proof pairs regenerated (max 364 KB, 3.8 MB total).

**Screenshot-driven fixes (after the first capture round).** (1) The Tailor CV panel and ATS read-back rendered white-on-cream in dark mode: `base.css` colours `p`/`li` directly (`var(--ink)`), which beats inheritance from the cream panel — the dark text is now set on the elements (`.tailor-cv p, .tailor-cv li`, `.ats-readback p`). (2) The spotlight control panel overlaid the site's header and clipped its headline — it now sits beside the frame in a grid (`grid-template-columns: minmax(0, 1fr) 15rem`, stacking below it under 1100px), as the brief says. (3) Blog Light and Bento overflowed horizontally at 360px (24px / 16px — the nav row's links + CTA button did not fit); their navs now wrap (`.site-header nav{flex-wrap:wrap}`, `.bn-header nav{flex-wrap:wrap}`) — all four templates measure 0px overflow at 360px. (4) The mobile menu sheet was broken: it lived inside the header, and the header's `backdrop-filter` makes it the containing block for fixed-position descendants, so the sheet stretched to the 64px header and its links were clipped — `createNav` now returns the sheet separately and `createLanding` mounts it at the view root. (5) Judge round: the spotlight "Build your portfolio" CTA sat flush against the frame (measured 1px gap, zero margin) so the pill touched the frame's bottom edge and hid its corner radius, and the 34rem frame window sliced the portfolio's own hero buttons ("See my work" / "Get in touch") in half at the rest position — fixed by `.spotlight .hero-cta { margin-top: var(--s-5) }` (25px gap, verified by measurement) and a taller frame (37rem desktop, 28rem ≤1100px, 30rem ≤767px); the 390 shot now shows the full headline. All landing screenshots + all 26 proof pairs were re-captured/regenerated after this fix (pair-builder section positions updated: spotlight 1129px tall at 1440, 1276px at 390). Known nits left open: Elias and Dark Studio number their sections from the fixed section order, so minimal data shows gaps (01, 02, 04, 05…); the hero demo frame crops the CV paper just below the rewritten bullet by design (`fitDemoPaper`).

## Pass 4 — measurement (section 0, 2026-12-02)

No code changed in this section — measurement only. Framer values come from
the live framer.com homepage + pricing HTML fetched 2026-12-02 (both
byte-identical to the Dec 1 study copies: home 1,851,676 bytes,
pricing 1,241,862 bytes) and their embedded SSR-minified CSS; the /templates values are the Dec 1 Pass 3 study measurements (rendered
1919px screenshots in `../framer-study/`, because a fresh /templates fetch
returned a Vercel Security Checkpoint page with no content, and its CSS
lives in external Next.js chunks that are checkpoint-blocked too). Our
values come from the working copy's CSS (`src/styles/*.css`,
`src/portfolio/render*.ts`, `index.html`) and the
`landing-dark-1440-hero.png` screenshot. Desktop = the ≥1200px breakpoint
(the study viewport was 1919px, same breakpoint as 1440px). 390px framer.com
values are from the stylesheet's `@media (max-width:809px)` rules, NOT from
a rendered 390px viewport — no true 390px rendering could be observed (same
limitation as Pass 3). Our 390px values are computed from our own CSS
clamps/media queries.

| Value | framer.com | Ours before | Brief target (Pass 4) |
|---|---|---|---|
| Hero headline size, 1440 | 54px | 96px (`--fs-display: clamp(3rem, 7vw, 6rem)`; 7vw of 1440 = 100.8px, clamped to 96px) | 48–56px |
| Hero headline size, 390 | 36px (CSS `@media ≤809px`) | 48px (clamp floor 3rem) | 34–38px |
| Hero headline weight | 500 | 700 (`base.css` h1/h2) | 500–600 |
| Hero headline letter-spacing | -0.04em | -0.03em | ~-0.03em |
| Hero headline line-height | 1.0 | 1.0 | 1.0–1.05 |
| Hero headline lines, 1440 | Not counted (see note) | 3 lines (`landing-dark-1440-hero.png`) | Max 2 lines |
| Section headline size, 1440 | 44px | 44px (`--fs-44`) | 40–48px |
| Section headline size, 390 | 28px (CSS `@media ≤809px`) | 44px (no mobile override) | 40–48px (brief gives no mobile value) |
| Body size | 14px (preset rhbxb3, 317 uses) / 15px (preset 4eptxb) | 17px (`--fs-body`) | 15px |
| Body colour / opacity | 60% white (`#fff9`) for body + sublines; nav links 80% white; "Log in" 60% white; tiny labels #999 | Body 100% white (`--ink`); muted #999999 | ~55% white |
| Hero subline size | 18px / 400, ls -0.2px, lh 1.35, 60% white | `.lead` 20px desktop / 16px ≤767px, muted #999, lh 1.5 | "One muted subline" (no size given) |
| Small labels size | 12px / 400, lh 1.1, #999 | 13px (0.8125rem) / 500, muted | 13px |
| Nav link size | 14px / 400, 80% white | 14px / 500, 100% white | 14px |
| Nav height | 64px, padding 0 20px | 64px (4rem) | — (match Framer) |
| Button height (primary) | Hero CTA 34px; nav "Sign up" 30px | `.btn` 36px min-height; `.btn-pill` 36px | 32–36px |
| Button padding | Hero CTA 10px 14px; nav 8px 10px | `.btn` 0 12px; `.btn-pill` 0 16px | Compact padding |
| Button radius | 8px (both CTAs — NOT a pill) | `.btn` 8px; `.btn-pill` 999px | "Pill" (tension — see note) |
| Button font size | 14px / 400 (hero CTA wght 480 variable) | 14px / 500 (`.btn-primary` 600) | 14px |
| Section vertical spacing, 1440 | 120px top + 120px bottom on most sections (`padding:120px 20px`); hero 120px top + 150px bottom; some 100px / 80px | 120px top + 120px bottom (`--section: 7.5rem`); hero 64px top + 120px bottom | 160–200px between sections |
| Section vertical spacing, 390 | 80px top + 80px bottom (`80px 0`; `80px 20px 60px`) | 64px top + bottom (`--section: 4rem` ≤767px) | 96px |
| Max content width | 1200px (19 rules) | 1200px (`.wrap` 75rem), side padding 24px desktop / 16px mobile | Matching framer.com |
| Product frame radius | 18px (hero video frame) | 20px (`--r-card`, `.hero-frame`) | Radius measured from Framer |
| Product frame border | None (no border, no `data-border` on the frame) | 1px 12% white (`--line-strong`) | Border measured from Framer |
| Product frame glow / shadow | None found (no box-shadow with ≥24px blur anywhere in the homepage CSS) | `0 36px 57px rgb(0 0 0 / 0.20)` + inset `0 1px 0 rgb(255 255 255 / 0.08)` | "One soft green glow on product frames only" |
| Product frame size | Video 1160×650 desktop (max-width 1400px); mobile variant 390×212 (CSS variant class, not observed) | Hero demo full-width; paper 595px scaled inside; spotlight frame 37rem tall (28rem ≤1100px, 30rem ≤767px) | Large frame, CV page smaller and centred inside |
| Card styles (templates page) | Preview ~285×214 (4:3), radius 12–16px; name ~15px bold white; creator grey ~14px; 4 cols, 24–28px gutters (Pass 3 study) | Gallery 3 cols (2 ≤1100px, 1 ≤767px), gap 24px; card radius 20px, border 1px `--line-strong`; thumb 16rem placeholder; tag 12px mono uppercase | 8 cards max, equal-height, fixed thumbnail aspect, name + small tag only |
| Card styles (pricing page) | ~285×480, radius 16–20px; name 18px bold; price 40–48px bold; features 14–15px (Pass 3 study) | n/a (no pricing page) | Reference only |
| Proof row | Centred muted logo marquee, no headline | 4 stats; stat value 40px (28px ≤480px); label 14px muted; strip padding 48px (32px ≤480px) | Centred, small, muted, lots of space |
| FAQ | Pricing FAQ: questions ~20px bold white, answers grey ~17px, gaps 50–60px, column ~410px, all answers visible (Pass 3 study) | Summary 20px / 600; answers muted; max-width 62ch; accordion | Accordion, Framer-style |
| Font | GT Walsheim Medium (display) + Inter Variable (UI/body) | Inter Variable for all UI + headings; Fraunces only on CV paper templates | One grotesk, self-hosted; no Fraunces in logo/UI |
| theme-color meta | None in fetched home/pricing HTML | `#000000` (`index.html:8`) | Black |
| Default accent | Blue `#09f` (buttons) / `#0099ff` | Violet `#5b29fe` (portfolio default, Dec 2 — Abrar's pick; see conflict note) | Green; "no violet defaults anywhere" |
| Motion (enter) | Not measured (see note) | Rise 600ms, 20px + scale 0.98→1; dropdowns 150ms; editor 250ms (`motion.css`, `tokens.css`) | 500–700ms, 16–24px, scale 0.98→1; dropdowns 150ms |
| Portfolio Blog Light hero | n/a | `clamp(2.6rem, 6.5vw, 4.4rem)` = 41.6–70.4px, 800, lh 1.02, ls -0.03em; body 17px/1.65; nav link 15.2px/500; pill btn padding 0.7rem 1.35rem, 15.2px | Default accent green in every template |
| Portfolio Bento hero | n/a | `clamp(2.4rem, 5.5vw, 3.8rem)` = 38.4–60.8px, 800, lh 1.02, ls -0.03em | — |
| Portfolio Dark Studio name | n/a | `clamp(3.4rem, 10.5vw, 8.25rem)` = 54.4–132px, 900, lh 0.96, ls -0.04em | "No type above 64px anywhere on the landing page" (landing only, but 132px is the largest type in the product) |
| Portfolio start page H1 / options | n/a | H1 `clamp(2rem, 4.5vw, 3rem)` = 32–48px; start-option cards use default h2 = 44px; preview 1200×900 scaled; switcher thumbs radius 20px | Option headings ~22px, body 14px, more space under the page title |
| CV editor chrome | n/a (no framer.com/app reference in the study) | App bar 56px (3.5rem); labels 13px/500; controls 36px compact / 44px touch (`--hit`); paper A4 max-width 210mm, radius 4px, padding 32px 36px; paper h1 24px | Hairline borders, 12–13px labels, compact 28–32px controls, darker canvas behind the white CV page |

### Notes, conflicts and what could not be measured

- **Brief vs Framer, buttons:** the brief says "pill" buttons, but Framer's real buttons are 8px-radius rectangles (hero CTA 34px, nav 30px). Our hero CTA is a 999px pill at 36px. The builder must pick: Framer's 8px radius or the brief's pill.
- **Brief vs Framer, section spacing:** the brief says 160–200px between sections, but Framer's measured section padding is 120px top + 120px bottom (240px between two sections' contents). Ours already matches Framer (120px + 120px). The brief's number does not match the reference it cites.
- **Brief vs Framer, hero size:** the brief's 48–56px desktop brackets Framer's real 54px, and its 34–38px mobile matches Framer's real 36px. Our 96px desktop / 48px mobile is the biggest gap in the table.
- **Accent conflict (NOT resolved here):** the brief says green default everywhere and "no violet defaults", but Abrar picked violet + lemon on 2026-12-02 and the current default accent is violet `#5b29fe`. Recorded as the before-value; the default stays violet until Abrar answers. Green stays available as a preset swatch either way.
- **Pass 3 estimate corrected:** the Pass 3 study eyeballed the homepage H1 at ~56–64px from screenshots; the precise CSS value is 54px desktop (42px tablet, 36px mobile), weight 500, ls -0.04em, lh 1.0, GT Walsheim Medium. The CSS value supersedes the estimate. Section H2 is 44px desktop (36px tablet, 28px mobile), same weight/tracking, lh 1.1.
- **Hero headline line count (framer.com):** not counted from the CSS — line count depends on the rendered column width. Our hero is 3 lines at 1440 in the screenshot; the brief wants max 2.
- **390px rendering:** no true 390px framer.com view could be observed (same as Pass 3). All 390px framer.com values above are the stylesheet's `@media (max-width:809px)` rules (breakpoints: desktop ≥1200px, tablet 810–1199px, mobile ≤809px). The mobile video-frame variant (390×212) and mobile nav (`height: min-content`) come from CSS variant classes, not observed rendering. Mobile nav link size and hamburger geometry were not isolated in the CSS.
- **Framer motion timings:** not extracted — Framer's section-entry animation is JS-driven at runtime; the static CSS carries no keyframe timings for it. Our 600ms rise / 150ms dropdowns already match the brief's targets.
- **Framer theme-color:** no `<meta name="theme-color">` was found in the fetched framer.com home or pricing HTML.
- **Framer card borders/glow:** only the hero video frame was isolated precisely (18px radius, no border, no shadow). The 9-card platform grid card styles were not isolated from the CSS; the template/pricing card numbers are the Pass 3 screenshot measurements.
- **Lighthouse:** no runner on this VM — still unmeasured; do not claim a score.

## Pass 4 — as built (2026-12-02, gate: build + verify, no push yet)

Built on top of the unpushed Pass 3 working copy (base main `4a0f8ffe`).
No code from framer.com was copied: measurements only, structure and
rhythm only, our own copy, product UI and brand. All values below are from
this working copy's CSS and the re-captured screenshots in
`../redesign-screenshots/` (26 proof pairs in `docs/redesign/`, max 333 KB).

### What changed, per section

**§1 — Palette, tokens, global scale.** Site UI only; portfolio template
palettes untouched. Dark: ink base `#0A0F0D`, panels `#111816`, borders
`rgba(244,241,234,0.08)`, warm-white text `#F4F1EA` with body copy at 60%
opacity (effective `#969792` on ink, 6.57:1), emerald `#2FD08F` (hover
`#26B87C`, text on emerald `#062A1C`), gold `#E8C77A` (11.85:1) for small
labels, links and icons only (≤5% of the screen). Light: paper `#F7F5F0`,
ink `#0A0F0D`, emerald `#157A52`, gold `#7E5E1A` (5.50:1 — see the resolved
gold decision below). Headings 600, body 15px (`--fs-body: 0.9375rem`),
hero clamp 36–56px (`--fs-display: clamp(2.25rem, 3.75vw, 3.5rem)`),
section headlines 44px, small labels 13px, nav links 14px at 80% ink.
Buttons are Framer's 8px radius (`.btn-pill` keeps its name but is 8px).
`scripts/contrast.mjs` enforces both gold pairs at 4.5:1 (no large-text-only
rule). The old site brand greens (`#34d399`, `#0f5132`) are gone from the
site tokens; they survive only inside the portfolio templates' fixed
palettes.

**§2 — Hero frame.** `theme-color` is now the site ink `#0A0F0D` (was
`#000000`). The CV page is smaller and centred on a near-black dark canvas
(`#050505` in dark theme), flanked by the section rail and the AI panel;
the 12s scripted loop is intact with a visible cursor gliding through its
steps (bullet selected → Improve → old line strikes through → new line
types in → ledger shows "name and email removed" → match 67 → 71). Under
640px the page goes full width with one floating "AI rewrite" card and no
side panels. The hero uses site emerald only — no template palette leaks
into it. The crop height is a visual distance, not double-scaled (or the
smaller page clips the rewritten line).

**§3 — Nav, proof, spotlight.** Nav is transparent black with a hairline
border; links 14px at 80% white; emerald marks the active accent;
dropdown panels are hairline with 14px items; "Start free" stays the white
8px button; the mobile sheet still works. Proof row is quiet: 28px values,
20px denominators, 14px muted labels, centred, lots of space — and the
values are still computed from code, nothing invented. Spotlight: the first
state is still Blog Light in violet light; the frame now scrolls through
the whole portfolio (position survives template switches — the Pass 3 bug
where a template reload reset the scroll to the top is fixed) with the
scroll speed derived from the framed height so a full traversal takes
about a minute; the panel beside the frame drives the change, pauses on
hover, and is static under reduced motion; frame + panel use the site
palette only (emerald actives, hairlines, no template colours).

**§4 — Templates gallery (8 cards) + full templates page.** The landing
gallery is capped at 8 cards — 4 CV (3 ATS-safe + 1 creative) + all 4
portfolio templates — so 4 / 2 / 1 columns never end with an orphan card
(the old 9-card All tab orphaned at 4 columns). Cards have no descriptions
and no orange notes; the creative warning lives only in a tooltip on the
card; the grid is 4 columns with fixed 4:3 thumbnails and equal-height
cards. The full page (`/#/templates`, hash wins over a saved CV) lists all
13 templates (9 CV + 4 portfolio) with search + tabs (case-insensitive,
filters by kind and name/tag), an empty state, and a preview modal
(dialog with a large preview, info, the muted warning, and Use template,
which enters the right editor with that template selected). The page CSS
uses site tokens only. The nav Templates menu and the footer point at the
full page, not the landing section.

**§5 — Feature sections, How it works, FAQ, CTA, footer.** Feature loops share one `frameLoop` helper
(100ms ticks, pause on hover, static final frame under reduced motion):
Tailor has a compact "Match 67%" in the frame header (no gauge, no chip
rows); ATS shows the real PDF run with nine checks as a clean list and a
staged reveal ending on the real result; the privacy ledger uses the real
`SAMPLE_LEDGER` data with the first payload open and redaction semantics
intact; the cover letter types itself on a centred cream paper sheet with
a caret following the typing. Feature frames use the Stage 2 hero
treatment (dark canvas, paper smaller and centred). How it works is three
numbered steps with small product visuals and no boxed cards. FAQ keeps
its accordion (six questions, hairline borders, emerald chevron, gold
eyebrow); the closing CTA band keeps its gold eyebrow; the footer is quiet,
muted, hairline. Section spacing (120px) and button radius (8px) are
untouched.

**§6 — Portfolio start, tiles and editor shell.** Start page keeps its
split layout (options left, live preview + switcher right, cross-fade on
switch); start-option cards are compact (~22px headings, 14px body) with
more space under the page title; empty CV disables From-my-CV and links
to the CV editor with the exact text. Project tiles: no template renders
a big-number tile any more — cover-less tiles are CSS-only dotted patterns
in each template's own tint (no images, no gradients), sample and minimal
data alike. The portfolio editor shell is three columns (left sections
rail, centre dark preview canvas in both themes with a dark preview bar,
right properties panel), still renders through a `srcdoc` iframe, mobile
tabs still switch Edit / Preview / Design, and every editor feature
(Design drawer, section rail, undo/redo, ZIP, theme toggle, ledger) is
still present.

**§7 — CV editor chrome.** Scoped under `.editor-view` only (landing,
templates page and portfolio editor untouched): every `--line-strong`
border in the editor drops to the 0.08 hairline; field labels are 13px and
design-panel legends 13px sans (not mono); editor form text reads at full
ink, not Stage 1's 60% muted (placeholders stay muted, done checklist
items stay muted and struck through); controls are compact 28–32px
(2rem) while the zoom control keeps its 28px buttons and the mobile tab
bar keeps 44px, and coarse pointers get the 44px touch target back; the
preview scroll is framed as a near-black canvas in dark theme only (the
Stage 2 hero treatment) without recolouring the white CV paper or its
templates; panel headers carry small icon buttons (the section-list header
gained a collapse button; the others were already icon buttons, now
32px). No violet and no new accent colour were introduced (violet still
means "sent to AI"); button radius (8px) and section spacing (120px)
unchanged.

**§8 — Motion + final verification (this stage).** Audit of `motion.css`,
`landing.css`, `templates-page.css`, `portfolio.css` and `editor.css`:
every keyframe animation is now transform/opacity only; enter motion stays
in the brief ranges (600ms rise, 20px + scale 0.98→1; 150ms dropdowns);
nav dropdowns 150ms fade/scale; buttons brighten slightly on hover
(primary dims to 88% white on dark, 88% ink on light; accent buttons go
to `--brand-hover`); cards lift on hover (`translateY(-4px)`, 600ms);
hero and spotlight loops run, pause on hover, and show static final
frames under reduced motion. Four fixes: (1) the accepted-rewrite mint
flash was a `background-color` keyframe animation — it is now an opacity
fade on a mint `::after` overlay (1s, matching the 1000ms "accepted"
class lifetime in `forms.ts` and the "~1s" design note; base opacity 0,
so it never shows under reduced motion); (2) the sliding pill indicator
no longer transitions `width`/`height` — size snaps, the glide is
transform-only; (3) the wizard progress bar fills with `scaleX`, not a
`width` transition; (4) the ledger loop highlight is an instant state
change, not a `background-color`/`box-shadow` fade (the inset brand bar
still marks the live row). New tests: `src/ui/motion-stage8.test.ts`
(6 tests pinning the above). No colours, templates or layouts changed in
this stage; button radius (8px) and section spacing (120px) untouched.
All screenshots re-captured, the templates-page shots re-captured
(1440 + 390, dark), and all 26 proof pairs regenerated.

### Final measurement table — ours after vs framer.com

| Value | framer.com | Ours after |
|---|---|---|
| Hero headline size, 1440 | 54px | 54px (`--fs-display`, 3.75vw of 1440) |
| Hero headline size, 390 | 36px (CSS `@media ≤809px`) | 36px (clamp floor) |
| Hero headline weight | 500 | 600 (brief 500–600) |
| Hero headline letter-spacing | -0.04em | -0.03em |
| Hero headline line-height | 1.0 | 1.0 |
| Hero headline lines, 1440 | Not counted | 2 (screenshot) |
| Section headline size, 1440 | 44px | 44px (`--fs-44`) |
| Section headline size, 390 | 28px (CSS `@media ≤809px`) | 44px (no mobile override — deviation, see below) |
| Body size | 14px / 15px | 15px (`--fs-body`) |
| Body colour / opacity | 60% white | 60% ink in both themes (dark: warm white 60%; light: ink 60%) |
| Hero subline size | 18px / 400, lh 1.35, 60% white | 18px desktop / 16px ≤767px, muted 60%, lh 1.5 |
| Small labels size | 12px / 400, #999 | 13px / 500 labels; 12px mono eyebrows |
| Nav link size | 14px / 400, 80% white | 14px / 400, 80% ink |
| Nav height | 64px | 64px (4rem) |
| Button height (primary) | Hero CTA 34px; nav "Sign up" 30px | 36px min-height (`.btn`, brief 32–36px) |
| Button padding | Hero CTA 10px 14px; nav 8px 10px | `.btn` 0 12px; `.btn-pill` 0 16px |
| Button radius | 8px (NOT a pill) | 8px (measured Framer wins — deviation, see below) |
| Button font size | 14px / 400 (hero CTA wght 480) | 14px / 500 |
| Section vertical spacing, 1440 | 120px top + 120px bottom | 120px top + 120px bottom (`--section: 7.5rem`) |
| Section vertical spacing, 390 | 80px top + 80px bottom | 64px top + bottom (`--section: 4rem` ≤767px — deviation, see below) |
| Max content width | 1200px | 1200px (`.wrap` 75rem) |
| Product frame radius | 18px (hero video frame) | 20px (`--r-card`) |
| Product frame border | None | 1px 12% white (`--line-strong`) |
| Product frame glow / shadow | None found | Neutral soft shadow only (`0 36px 57px rgb(0 0 0 / 0.20)` + inset hairline) — no green glow (see below) |
| Product frame size | Video 1160×650 desktop | Hero demo full-width; paper 595px scaled inside; spotlight frame 37rem tall (28rem ≤1100px, 30rem ≤767px) |
| Card styles (templates page) | Preview ~285×214 (4:3), radius 12–16px; name ~15px bold white; 4 cols, 24–28px gutters | 4 cols, gap 24px; fixed 4:3 thumbs; card radius 20px; name 13px semibold; tag 12px mono uppercase |
| Proof row | Centred muted logo marquee, no headline | 4 stats, 28px values, 20px denominators, 14px muted labels, centred, padding 96px |
| FAQ | Pricing FAQ: questions ~20px bold white, answers grey ~17px, gaps 50–60px, column ~410px, all answers visible | Accordion, summary 20px / 600, answers 16px muted, max-width 42rem (brief wins over the all-visible pricing pattern) |
| Font | GT Walsheim Medium (display) + Inter Variable (UI/body) | Inter Variable for all UI + headings; Fraunces only on CV paper templates |
| theme-color meta | None in fetched home/pricing HTML | `#0A0F0D` (site ink) |
| Default accent | Blue `#09f` / `#0099ff` | Site emerald `#2FD08F`; portfolio default violet `#5b29fe` (Abrar's pick — deviation, see below) |
| Motion (enter) | Not measured (JS-driven at runtime) | Rise 600ms, 20px + scale 0.98→1; dropdowns 150ms; editor 250ms; loops pause on hover, static under reduced motion |
| Portfolio Blog Light hero | n/a | Unchanged: `clamp(2.6rem, 6.5vw, 4.4rem)` = 41.6–70.4px, 800, lh 1.02, ls -0.03em; body 17px/1.65; nav link 15.2px/500 |
| Portfolio Bento hero | n/a | Unchanged: `clamp(2.4rem, 5.5vw, 3.8rem)` = 38.4–60.8px, 800, lh 1.02, ls -0.03em |
| Portfolio Dark Studio name | n/a | Unchanged: `clamp(3.4rem, 10.5vw, 8.25rem)` = 54.4–132px, 900, lh 0.96, ls -0.04em |
| Portfolio start page H1 / options | n/a | H1 `clamp(2rem, 4.5vw, 3rem)` = 32–48px; option headings 22px, body 14px; preview 1200×900 scaled; switcher thumbs radius 20px |
| CV editor chrome | n/a | App bar 56px; labels 13px/500 full ink; controls 28–32px (2rem), 44px on coarse pointers; paper A4 max-width 210mm, radius 4px, padding 32px 36px; paper h1 24px; dark `#050505` canvas behind the paper in dark theme |

### Deviations from the brief and why

Standing rule (Abrar, 2026-12-02): when the brief and the framer.com
measurements disagree, the measured Framer value wins.

- **Buttons are 8px, not pills.** The brief says "pill"; Framer's real
  buttons measure 8px (hero CTA 34px, nav 30px). Ours are 8px at 36px
  min-height.
- **Section spacing is 120px top + 120px bottom, not 160–200px.** The
  brief's number does not match the reference it cites (Framer measures
  120 + 120). Mobile stays 64px (Framer mobile measures 80px, the brief
  says 96px) — unchanged in Pass 4; Stage 8 was told not to touch spacing.
- **Section headlines stay 44px at 390px.** No mobile override was added;
  Framer's mobile H2 is 28px and the brief gives no mobile value.
- **Spotlight auto-scroll bug fixed.** Pass 3 reloaded the framed document
  on every template switch, resetting its scroll to the top, so the frame
  only ever showed the hero. The scroll position now survives switches and
  the speed is derived from the framed height (~1 minute per traversal).
- **Tailor yellow-mark fix.** `<mark>` without the `.job-post` selectors
  fell back to the browser-default yellow background. Found keywords are
  now green on a green tint, missing ones clay on a clay tint, in both the
  How step snippet and the Tailor frame.
- **Semantic cloud-purple / warn-orange retained as functional
  indicators.** Violet still means "sent to AI" (ledger, payloads) and
  clay still means "needs attention" (warnings, missing keywords) — never
  decorative. The brief's "no violet" is about decorative defaults, not
  about the established semantic colours.
- **Default accent is violet `#5b29fe` for portfolios.** The brief says
  green default everywhere and "no violet defaults", but Abrar picked
  violet + lemon on 2026-12-02 and the portfolio default stays violet.
  Green stays available as a preset swatch. (The section-0 "accent
  conflict" is resolved in favour of Abrar's pick, not the brief.)
- **No green glow on product frames.** Framer's measured CSS has no shadow
  or glow on its hero frame at all; the brief's "one soft green glow" was
  not applied — the frames keep a neutral soft shadow. A green glow would
  also fight the no-decorative-colour rule.
- **Frame radius 20px (Framer 18px) and a hairline border (Framer none).**
  Kept from Pass 3; the 2px radius gap and the hairline were judged too
  small to chase.
- **Hero subline line-height 1.5 (Framer 1.35).** Kept from the pre-Pass 4
  `.lead`; size (18px) and colour (60%) match Framer.
- **Gallery card names 13px (Framer ~15px).** The card name uses the base
  `h4` (13px semibold); the tag is 12px mono uppercase.
- **FAQ is an accordion; Framer's pricing FAQ shows all answers at once.**
  The brief specifies an accordion; the brief wins, styled in Framer's
  visual language.
- **Gallery is a grid, not a scrolling strip; no customer stories.**
  Framer's shipped gallery is a horizontal masonry strip and its "trusted
  by teams" section is 8 story cards — ours is a 4-column grid of our own
  templates, and we have no customer stories, so none were invented.
- **Motion, Stage 8:** the accept-flash is now a 1s opacity overlay
  (was a 250ms `background-color` animation); the pill slider's
  width/height snap while only transform glides; the wizard progress bar
  fills with `scaleX`; the ledger loop highlight is instant. Hover/focus
  colour cross-fades (buttons brighten on hover, theme cross-fade) and the
  gauge's `--off` stroke-dashoffset transition are kept deliberately: the
  brief itself requires "buttons brighten slightly on hover", and the
  gauge fill is a value change (Moment 4), not a layout animation. The
  spotlight's auto-scroll moves `scrollTop` (scroll position, not a CSS
  property) and pauses on hover. Template-internal motion (Elias clip-path
  entrances, Bento rise, Dark Studio reveal, Blog Light rise) is the
  generated sites' own design, out of this stage's scope; each has its own
  reduced-motion handling. One non-transform transition was observed
  outside the audit's file list and left alone: `base.css` `.skip-link`
  transitions `top` on focus (keyboard-only affordance).

### Resolved: light gold

`#7E5E1A` — 5.50:1 on paper `#F7F5F0`, passes AA for small text. Gold is
used the same way in both themes (small labels, links, icons only, ≤5% of
the screen); dark gold stays `#E8C77A` (11.85:1 on ink). `#7E5E1A` must
never be used on dark (only 3.22:1 there). `scripts/contrast.mjs`
enforces both gold pairs at 4.5:1. The earlier `#9A7424` (3.94:1, fails
for small text) is gone.

### Verification (this copy, Stage 8)

- `npx tsc --noEmit` — clean.
- `npx vitest run` — **505 passed + 1 skipped (506 total, 41 files)**
  (baseline 499 + 6 new Stage 8 motion-audit tests).
- `npm run build` — OK (only the pre-existing >500 kB chunk warning).
- `node scripts/contrast.mjs` — all AA (Pass 4 palette incl. both gold
  pairs, Elias, Dark Studio 13 pairs, Bento 17 pairs).
- Screenshots re-captured and read personally in
  `~/workspace/ai-cv-coach-framer3/redesign-screenshots/` (every landing
  section at 1440/390 dark + light, nav dropdown + mobile menu, start
  page, editor shell, all 4 portfolio templates sample + minimal at
  1440/390 + case studies, templates page 1440 + 390, motion-on hero +
  spotlight frames). Nothing visibly broken: 2-line hero headline at
  1440, demo loop mid-flight and at its final state, spotlight CTA with a
  real gap below the frame and the portfolio's hero buttons fully visible,
  8-card gallery in 2 full rows, all 13 templates on the full page,
  Tailor marks green/clay (no yellow), start page split with compact
  options, editor with hairline borders and full-ink labels.
- Proof pairs in `docs/redesign/` regenerated (26 pairs, max 333 KB).
  The `pf/` fixtures were NOT regenerated — no template render changed in
  Stage 8.
- Known nits carried over from Pass 3 (unchanged): Elias and Dark Studio
  number their sections from the fixed section order, so minimal data
  shows gaps (01, 02, 04, 05…); the hero demo frame crops the CV paper
  just below the rewritten bullet by design.

### Still unmeasured

- **Lighthouse** — no runner on this VM; do not claim a score (brief
  asks 90+, still unmeasured).
- **390px framer.com values are CSS-media-derived, not rendered** — no
  true 390px framer.com viewport could be observed (same limitation as
  Pass 3); all 390px framer.com values in the tables come from the
  stylesheet's `@media (max-width:809px)` rules. Our 390px values are
  computed from our own CSS clamps/media queries and verified in the
  re-captured 390px screenshots.
- **Framer motion timings** — not extracted (JS-driven at runtime); our
  600ms rise / 150ms dropdowns match the brief's targets.
- Live-browser editor preview / ZIP round-trip for the portfolio templates
  (static renders + unit tests only, as in Pass 3).
