import { esc, faviconDataUri, fontFaces, highlightMetric, initials, jsonLd, safeUrl, slugify, visibleContactLinks } from "./render";
import type { RenderOpts } from "./render";
import type { PortfolioData, PortfolioProject } from "./types";
import { visiblePortfolioSections } from "./types";

/**
 * Template 2 — "Elias — Editorial".
 *
 * Ports the Elias author-hero design (giant two-line name, cut-out portrait,
 * hardcover book carousel, self-writing letter to tomorrow, ink splash intro,
 * ink-spotlight cursor) into a plain HTML/CSS + one small inline <script>
 * portfolio. The demo's author, books and letter are reference only — every
 * word on the page comes from the user's own PortfolioData, never invented.
 *
 * Fixed palette, no dark variant, fonts forced to "elias" (Inter 900 display,
 * Figtree body, IBM Plex Mono labels). theme.accent/mode are ignored.
 *
 * Static-first: the HTML renders complete without JS (editor preview iframe
 * runs sandboxed, so its scripts are blocked). The inline script only
 * enhances — splash, entrance, typing, book cycling, spotlight, cursor.
 * The ink splash is exported-site only (opts.splash === false in preview).
 */

export const ELIAS = {
  page: "#f6f4f0",
  accent: "#ff4829",
  // Deep accent for small accent text (AA 4.5:1); bright accent is for the
  // giant name, rules and fills only.
  accentDeep: "#c22e15",
  ink: "#171412",
  // Darkened from the prompt's #77716e (4.37 on page, 3.98 on paper) so
  // muted text passes AA (4.99 on page, 4.54 on paper).
  muted: "#6e6865",
  paper: "#efe9df",
  sheet: "#fbf9f5",
} as const;

/** The four pastel cover illustrations from the prompt, as inline SVG. */
const COVER_ARTS = {
  sunrise: `<svg viewBox="0 0 100 139" preserveAspectRatio="xMidYMid slice" aria-hidden="true" class="ea-book-art"><rect width="100" height="139" fill="#f8dccb"/><circle cx="50" cy="96" r="38" fill="#fbe7da"/><path d="M20 96a30 30 0 0 1 60 0Z" fill="#ff9f80"/><rect y="96" width="100" height="43" fill="#f3c7ae"/><rect x="14" y="104" width="72" height="2.4" rx="1.2" fill="#eab295"/><rect x="24" y="112" width="52" height="2.4" rx="1.2" fill="#eab295"/><rect x="34" y="120" width="32" height="2.4" rx="1.2" fill="#eab295"/></svg>`,
  lamp: `<svg viewBox="0 0 100 139" preserveAspectRatio="xMidYMid slice" aria-hidden="true" class="ea-book-art"><rect width="100" height="139" fill="#d3e3d2"/><circle cx="70" cy="86" r="30" fill="#e6efdf"/><circle cx="70" cy="86" r="14" fill="#f6efd9"/><rect x="12" y="112" width="56" height="10" rx="1.5" fill="#8fb59a"/><rect x="18" y="102" width="46" height="10" rx="1.5" fill="#a9c8b1"/><rect x="14" y="92" width="40" height="10" rx="1.5" fill="#f2e9d6"/><rect x="0" y="122" width="100" height="17" fill="#bcd4bd"/></svg>`,
  path: `<svg viewBox="0 0 100 139" preserveAspectRatio="xMidYMid slice" aria-hidden="true" class="ea-book-art"><rect width="100" height="139" fill="#e2daf0"/><circle cx="84" cy="30" r="7" fill="#f6f1fb"/><path d="M92 139c-10-14-34-14-30-28s24-12 14-26-46-6-50-18" fill="none" stroke="#b4a6d8" stroke-width="8" stroke-linecap="round"/><g fill="#f6f1fb"><circle cx="79" cy="128" r="1.6"/><circle cx="65" cy="116" r="1.6"/><circle cx="73" cy="100" r="1.6"/><circle cx="60" cy="88" r="1.6"/><circle cx="42" cy="82" r="1.6"/></g></svg>`,
  days: `<svg viewBox="0 0 100 139" preserveAspectRatio="xMidYMid slice" aria-hidden="true" class="ea-book-art"><rect width="100" height="139" fill="#d3e6f1"/>${[20, 35, 50, 65, 80, 20, 35, 50, 65, 80, 20, 35, 50, 65, 80, 20, 35, 50, 65, 80].map((x, i) => `<circle cx="${x}" cy="${84 + Math.floor(i / 5) * 11}" r="${i === 12 ? 5 : 3.4}" fill="${i === 12 ? "#ff9f80" : "#a3c8de"}"/>`).join("")}</svg>`,
} as const;

type CoverArt = keyof typeof COVER_ARTS;

/** Cover paper / type / spine colours, cycling the prompt's four pairs. */
const COVER_COLORS: { cover: string; type: string; spine: string; art: CoverArt }[] = [
  { cover: "#f8dccb", type: "#171412", spine: "#ff9f80", art: "sunrise" },
  { cover: "#d3e3d2", type: "#171412", spine: "#8fb59a", art: "lamp" },
  { cover: "#e2daf0", type: "#171412", spine: "#b4a6d8", art: "path" },
  { cover: "#d3e6f1", type: "#171412", spine: "#a3c8de", art: "days" },
];

/** The ink filters: duotone maps a photo to ink/paper tones, outline keeps a 2px band inside a letter's silhouette. */
const inkFiltersSvg = `<svg width="0" height="0" aria-hidden="true" focusable="false" style="position:absolute"><filter id="ea-ink-duotone" colorInterpolationFilters="sRGB"><feColorMatrix type="matrix" values="0.2126 0.7152 0.0722 0 0  0.2126 0.7152 0.0722 0 0  0.2126 0.7152 0.0722 0 0  0 0 0 1 0"/><feComponentTransfer><feFuncR type="table" tableValues="0.090 0.25 1 0.965"/><feFuncG type="table" tableValues="0.078 0.215 0.282 0.957"/><feFuncB type="table" tableValues="0.071 0.195 0.161 0.941"/></feComponentTransfer></filter><filter id="ea-ink-outline"><feMorphology in="SourceAlpha" operator="erode" radius="2" result="inside"/><feComposite in="SourceGraphic" in2="inside" operator="out"/></filter></svg>`;

/** Split "Jordan Rivera" into the two giant name lines: first word in accent, the rest in ink. */
export const splitName = (name: string): { first: string; last: string } => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { first: "Portfolio", last: "" };
  if (parts.length === 1) return { first: parts[0] ?? "Portfolio", last: "" };
  return { first: parts[0] ?? "", last: parts.slice(1).join(" ") };
};

/**
 * Roles for the hero, derived only from the user's own data: the current
 * role, then skill-group names (a group called "Skills" is a label, not a
 * role). Never invented, at most three.
 */
export const rolesOf = (p: PortfolioData): string[] => {
  const out: string[] = [];
  const push = (s: string): void => {
    const t = s.trim();
    if (t && !out.includes(t)) out.push(t);
  };
  if (p.experience[0]?.role) push(p.experience[0].role);
  for (const g of p.skills) if (g.name.trim().toLowerCase() !== "skills") push(g.name);
  return out.slice(0, 3);
};

/** Approximate Inter 900 cap widths (em), for the server-side name fit. */
const CAP_W: Record<string, number> = {
  A: 0.72, B: 0.68, C: 0.7, D: 0.72, E: 0.62, F: 0.58, G: 0.74, H: 0.72, I: 0.28, J: 0.52, K: 0.7, L: 0.58, M: 0.92, N: 0.74, O: 0.76, P: 0.66, Q: 0.76, R: 0.7, S: 0.66, T: 0.62, U: 0.72, V: 0.7, W: 0.96, X: 0.7, Y: 0.66, Z: 0.66, " ": 0.28,
};

const estTextWidthEm = (text: string): number => {
  let w = 0;
  for (const ch of text.toUpperCase()) w += CAP_W[ch] ?? (/\d/.test(ch) ? 0.62 : 0.68);
  return w + Math.max(0, text.length - 1) * 0.02; // letter-spacing 0.02em
};

/**
 * Server-side fit for the giant name: the design is tuned so the demo name
 * just fits, so longer names need shrinking before first paint (the editor
 * preview runs no JS). JS refines this after measuring the real font.
 * Returns a 0..1 scale applied as --ea-fit on the hero.
 */
export const estimateNameFit = (first: string, last: string): number => {
  const fitFor = (text: string, sizeCqw: number): number => {
    if (!text) return 1;
    const est = estTextWidthEm(text) * sizeCqw; // in cqw units (100 = full width)
    return Math.min(1, 98 / est);
  };
  return Math.min(fitFor(first, 27.4), fitFor(last, 22.3));
};

/** Break a headline into up to 3 balanced lines on word boundaries. */
export const breakHeadlineLines = (headline: string): string[] => {
  const words = headline.trim().split(/\s+/).filter(Boolean);
  if (words.length <= 3) return words.length ? [words.join(" ")] : [];
  const lines = Math.min(3, Math.ceil(words.length / 3));
  const total = words.join(" ").length;
  const target = total / lines;
  const out: string[] = [];
  let cur: string[] = [];
  let curLen = 0;
  for (const w of words) {
    if (cur.length && curLen + 1 + w.length > target && out.length < lines - 1) {
      out.push(cur.join(" "));
      cur = [w];
      curLen = w.length;
    } else {
      cur.push(w);
      curLen += (cur.length > 1 ? 1 : 0) + w.length;
    }
  }
  if (cur.length) out.push(cur.join(" "));
  return out;
};

/** Break a project title into cover lines of <= 10 chars, hyphenating long words. */
export const breakCoverLines = (title: string): string[] => {
  const words = title.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = "";
  const push = (w: string): void => {
    if (!cur) cur = w;
    else if (cur.length + 1 + w.length <= 10) cur += ` ${w}`;
    else {
      lines.push(cur);
      cur = w;
    }
  };
  for (const w of words) {
    if (w.length > 10) {
      if (cur) lines.push(cur);
      cur = "";
      let rest = w;
      while (rest.length > 9) {
        lines.push(`${rest.slice(0, 8)}-`);
        rest = rest.slice(8);
      }
      if (rest) push(rest);
    } else push(w);
  }
  if (cur) lines.push(cur);
  return lines.slice(0, 4);
};

/** Tomorrow's date as the postmark shows it ("Jan 2"). */
export const tomorrowLabel = (now = new Date()): string => {
  const d = new Date(now);
  d.setDate(d.getDate() + 1);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
};

/** The Elias stylesheet: self-hosted font faces + the ported BLOCK_CSS. Fixed tokens — theme.accent/mode are ignored. */
export const eliasCss = (_theme: PortfolioData["theme"], fontBase: string): string => `${fontFaces("elias", fontBase)}
:root,
[data-slot='elias'],
.ea-hero {
  --color-ea-page: #f6f4f0;
  --color-ea-accent: #ff4829;
  --color-ea-ink: #171412;
  --color-ea-muted: #6e6865;
  --color-ea-accent-deep: #c22e15;
  --color-ea-paper: #efe9df;

  --font-ea-display: 'Inter', ui-sans-serif, system-ui, sans-serif;
  --font-ea-sans: 'Figtree', ui-sans-serif, system-ui, sans-serif;
  --font-ea-mono: 'IBM Plex Mono', ui-monospace, 'Courier New', monospace;
}

/* The utilities the block's @theme generated (bg-ea-page, text-ea-ink, font-ea-display, ...), defined here because the host's Tailwind does not know these tokens */
@layer utilities {
  .bg-ea-page {
    background-color: var(--color-ea-page);
  }
  .bg-ea-ink {
    background-color: var(--color-ea-ink);
  }
  .bg-ea-accent {
    background-color: var(--color-ea-accent);
  }
  .text-ea-page {
    color: var(--color-ea-page);
  }
  .text-ea-page\\/70 {
    color: color-mix(in oklab, var(--color-ea-page) 70%, transparent);
  }
  .text-ea-ink {
    color: var(--color-ea-ink);
  }
  .text-ea-accent {
    color: var(--color-ea-accent);
  }
  .text-ea-muted {
    color: var(--color-ea-muted);
  }
  .border-ea-accent {
    border-color: var(--color-ea-accent);
  }
  .ring-ea-page {
    --tw-ring-color: var(--color-ea-page);
  }
  .font-ea-display {
    font-family: var(--font-ea-display);
  }
  .font-ea-sans {
    font-family: var(--font-ea-sans);
  }
  .font-ea-mono {
    font-family: var(--font-ea-mono);
  }
}

/**
 * The navbar and the composition share one centred container with a 16, 24 then 40px gutter; the hero is the
 * size container they measure it from. On the wide composition the container fills the screen's width up to
 * 1440px (--ea-w) and the design scales with it; past that nothing grows and the extra space goes to the sides.
 */
.ea-hero {
  --ea-gutter: 16px;
  --ea-nav-h: 84px;
  --ea-w: min(100cqw - 2 * var(--ea-gutter), 1440px);
  container-type: inline-size;
  min-height: 100svh;
  overflow: clip;
}

@media (min-width: 640px) {
  .ea-hero {
    --ea-gutter: 24px;
  }
}

@media (min-width: 1024px) {
  .ea-hero {
    --ea-gutter: 40px;
  }
}

.ea-wrap {
  width: var(--ea-w);
  margin-inline: auto;
}

/**
 * Navbar below 640px: the logo centred on the first row with the contact button at its right end, and the four
 * links spread across the second row with equal space between them (the two link lists dissolve into the grid,
 * which spaces its four columns evenly). From 640px it becomes a single row: the wordmark in the exact centre
 * and the four links mirroring each other around it, with the contact button sharing the right cell.
 */
.ea-nav {
  container-type: inline-size;
  display: grid;
  grid-template-columns: repeat(4, auto);
  justify-content: space-between;
  align-items: center;
  row-gap: 6px;
  padding-block: 14px 6px;
}

.ea-nav-logo {
  grid-row: 1;
  grid-column: 1 / -1;
  justify-self: center;
}

.ea-nav-cta {
  grid-row: 1;
  grid-column: 1 / -1;
  justify-self: end;
}

.ea-nav-left,
.ea-nav-right {
  display: contents;
  white-space: nowrap;
}

.ea-nav-left > li,
.ea-nav-right > li {
  grid-row: 2;
}

/**
 * The contact button is its arrow disc alone until the nav is wide enough for the label beside it. The label
 * ("Let's build something useful") only fits from 1360px — measured with the real fonts, it overlaps the
 * Contact link by 40px at 1200px and 8px at 1280px, fits from ~1320px (3px spare), and has ~15px spare at
 * 1360px. Below 1360px the label stays for screen readers. The status note appears from 1280px, where the
 * left cell has room for it.
 */
@media (max-width: 1359px) {
  .ea-nav-cta .ea-cta {
    gap: 0;
    padding: 4px;
  }

  .ea-nav-cta .ea-cta-label {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
}

/* Backstop: the contact pill can never outgrow the room the nav's right cell leaves it and overlap the links,
 * however long the user's CTA text is. The pill caps at 24cqw of the nav (the room the right cell leaves it at
 * every width — the sample pill is ~300px and the room is ~314px at 1360px) and the label ellipsises inside
 * it instead of pushing past the links. The disc never squishes. */
.ea-nav-cta .ea-cta { max-width: 24cqw; }
.ea-nav-cta .ea-cta-label { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.ea-nav-cta .ea-cta-mark { flex: none; }

/* The note at the navbar's left edge: shown from 1280px, where it balances the contact button */
.ea-nav-status {
  display: none;
}

/* Rolling labels: the visible copy slides up and out as its twin slides up into place */
.ea-roll {
  position: relative;
  display: inline-block;
  overflow: hidden;
  line-height: 1.25;
}

.ea-roll > span {
  display: block;
  transition: transform 0.5s cubic-bezier(0.16, 1, 0.3, 1);
}

.ea-roll > span + span {
  position: absolute;
  inset: 0;
  transform: translateY(100%);
}

@media (hover: hover) {
  .ea-nav-link:hover .ea-roll > span:first-child {
    transform: translateY(-100%);
  }

  .ea-nav-link:hover .ea-roll > span + span {
    transform: translateY(0);
  }
}

/* Menu type: medium capitals with open tracking; the current page is marked with a small orange dot */
.ea-nav-link {
  font-size: clamp(12px, 3.4vw, 13px);
  letter-spacing: 0.06em;
}

.ea-nav-link[aria-current='page']::before {
  content: '';
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
}

.ea-nav-logo {
  font-size: 28px;
}

/**
 * From 640px the navbar is one row: the wordmark in the exact centre and the four links mirroring each other
 * around it with one equal gap (--ea-nav-gap); the contact button ends on the right edge. Type and spacing
 * follow the screen only within set limits, tighter on a tablet so everything fits on the row.
 */
@media (min-width: 640px) {
  .ea-nav {
    --ea-nav-u: calc(100cqw / 1280);
    --ea-nav-gap: clamp(16px, 2.6vw, 28px);
    grid-template-columns: 1fr auto 1fr;
    grid-template-areas: 'left logo right';
    justify-content: normal;
    height: var(--ea-nav-h);
    padding-block: 0;
  }

  .ea-nav-logo {
    grid-area: logo;
  }

  .ea-nav-left,
  .ea-nav-right {
    display: flex;
  }

  .ea-nav-left {
    grid-area: left;
    justify-self: end;
    gap: var(--ea-nav-gap);
    margin-right: var(--ea-nav-gap);
  }

  .ea-nav-right {
    grid-area: right;
    justify-self: start;
    gap: var(--ea-nav-gap);
    margin-left: var(--ea-nav-gap);
  }

  .ea-nav-cta {
    grid-area: right;
  }

  .ea-nav-link {
    font-size: clamp(13px, 14 * var(--ea-nav-u), 15px);
  }

  .ea-nav-logo {
    font-size: clamp(26px, 29 * var(--ea-nav-u), 32px);
  }
}

@media (min-width: 1024px) {
  .ea-nav {
    --ea-nav-gap: clamp(36px, 64 * var(--ea-nav-u), 80px);
  }
}

/* The navbar's status note needs the room a wider screen gives, so it appears from 1280px */
@media (min-width: 1280px) {
  .ea-nav-status {
    grid-area: left;
    justify-self: start;
    display: inline-flex;
    align-items: center;
    gap: 8px;
    color: var(--color-ea-muted);
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.18em;
    text-transform: uppercase;
    white-space: nowrap;
  }

  /* A live dot: a soft ring breathes out from it, slowly, so it reads as present without pulling focus */
  .ea-nav-status-dot {
    position: relative;
    width: 7px;
    height: 7px;
    margin-right: 2px;
    border-radius: 50%;
    background: var(--color-ea-accent);
  }

  .ea-nav-status-dot::after {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: 50%;
    background: var(--color-ea-accent);
    animation: ea-breathe 2.4s cubic-bezier(0.16, 1, 0.3, 1) infinite;
  }
}

/**
 * The ink button (CONTACT and the letter's actions): an outlined pill with an orange arrow disc at its end. On
 * hover or keyboard focus a circle of ink grows out of the disc until it fills the pill, the label turns to
 * the page colour, and the arrow leaves its disc as a fresh one arrives from the other side.
 */
.ea-cta {
  --ea-cta-mark: 34px;
  position: relative;
  isolation: isolate;
  display: inline-flex;
  align-items: center;
  gap: 14px;
  height: 44px;
  padding-inline: 20px 5px;
  overflow: hidden;
  border: 1px solid rgb(23 20 18 / 0.4);
  border-radius: 999px;
  color: var(--color-ea-ink);
  font-size: 12.5px;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  white-space: nowrap;
  transition:
    color 0.4s cubic-bezier(0.16, 1, 0.3, 1),
    border-color 0.4s cubic-bezier(0.16, 1, 0.3, 1);
}

/* The ink starts as a dot at the disc's centre; scaled up 14 times it covers any of these pills */
.ea-cta::before {
  content: '';
  position: absolute;
  z-index: -1;
  top: 50%;
  right: calc(5px + var(--ea-cta-mark) / 2);
  width: var(--ea-cta-mark);
  height: var(--ea-cta-mark);
  margin: calc(var(--ea-cta-mark) / -2) calc(var(--ea-cta-mark) / -2) 0 0;
  border-radius: 50%;
  background: var(--color-ea-ink);
  transform: scale(0);
  transition: transform 0.65s cubic-bezier(0.16, 1, 0.3, 1);
}

.ea-cta-mark {
  position: relative;
  display: grid;
  place-items: center;
  width: var(--ea-cta-mark);
  height: var(--ea-cta-mark);
  overflow: hidden;
  border-radius: 50%;
  background: var(--color-ea-accent);
  color: var(--color-ea-page);
  transition: transform 0.4s cubic-bezier(0.16, 1, 0.3, 1);
}

.ea-cta-arrow {
  position: absolute;
  width: 44%;
  height: 44%;
  transition: transform 0.5s cubic-bezier(0.16, 1, 0.3, 1);
}

.ea-cta-arrow-in {
  transform: translateX(-160%);
}

.ea-cta-diagonal .ea-cta-arrow-in {
  transform: translate(-160%, 160%);
}

.ea-cta:disabled {
  opacity: 0.4;
}

@media (hover: hover) {
  .ea-cta:not(:disabled):hover {
    border-color: var(--color-ea-ink);
    color: var(--color-ea-page);
  }

  .ea-cta:not(:disabled):hover::before {
    transform: scale(14);
  }

  .ea-cta:not(:disabled):hover .ea-cta-mark {
    transform: scale(1.06);
  }

  .ea-cta:not(:disabled):hover .ea-cta-arrow-out {
    transform: translateX(160%);
  }

  .ea-cta-diagonal:not(:disabled):hover .ea-cta-arrow-out {
    transform: translate(160%, -160%);
  }

  .ea-cta:not(:disabled):hover .ea-cta-arrow-in {
    transform: translate(0, 0);
  }
}

.ea-cta:focus-visible {
  border-color: var(--color-ea-ink);
  color: var(--color-ea-page);
  outline: 2px solid var(--color-ea-accent);
  outline-offset: 3px;
}

.ea-cta:focus-visible::before {
  transform: scale(14);
}

/**
 * Phones and tablets: the name and portrait form one framed figure, the portrait standing on a sheet of paper;
 * the introduction, the writing pad, the book and the social links follow it
 */
.ea-stage {
  padding-block: 12px 40px;
}

.ea-canvas {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  grid-template-areas:
    'figure'
    'intro'
    'pad'
    'book'
    'socials';
  row-gap: 40px;
}

.ea-figure {
  grid-area: figure;
  position: relative;
  container-type: inline-size;
}

/* The name and portrait layers only matter on the wide composition; on smaller screens they leave no box */
.ea-layer {
  display: contents;
}

/* The ink spotlight's twins: the name as outlined type, the portrait through the ink duotone filter */
.ea-ink-first,
.ea-ink-last {
  color: var(--color-ea-accent);
  filter: url(#ea-ink-outline);
}

.ea-ink-last {
  color: var(--color-ea-ink);
}

.ea-name {
  position: relative;
  display: flex;
  flex-direction: column;
  line-height: 0.8;
}

/* A rectangular user photo is opaque, and the portrait is absolutely positioned over the figure: with a photo the name needs a stacking level above it, or the photo covers the letters. */
.ea-has-photo .ea-name {
  z-index: 2;
}

/* Set on each line, not the heading, so the em resolves against the giant size rather than 16px */
.ea-name-first,
.ea-name-last {
  letter-spacing: 0.02em;
}

/**
 * Each letter of the name is revealed inside a mask that hugs the capitals (overshoot included) rather than the
 * line box, so a letter in motion only ever shows within its own line and never crosses the other one
 */
.ea-name {
  --ea-mask-top: 0.015em;
  --ea-mask-bottom: 0.015em;
}

.ea-letter-mask {
  clip-path: inset(var(--ea-mask-top) -0.25em var(--ea-mask-bottom) -0.25em);
}

/**
 * Inter's capitals start 0.039em inside their box and MONROE's box ends 0.05em past its last stroke (its
 * trailing letter-spacing included), so the margins put the ink itself on the container edges
 */

.ea-name-first {
  font-size: calc(27.4cqw * var(--ea-fit, 1));
  margin-left: -0.039em;
}

.ea-name-last {
  align-self: flex-end;
  font-size: calc(22.3cqw * var(--ea-fit, 1));
  margin-right: -0.05em;
}

/* The paper the portrait stands on, where the composition's desk sits on a wide screen. It only exists with a photo: with no portrait to stand on, the slot must collapse entirely instead of leaving a blank slab. */
.ea-has-photo .ea-figure::after {
  content: '';
  display: block;
  /* Narrow, left-aligned under the portrait: the portrait box is at most
     46cqw wide, so a 64cqw slab leaves a big empty paper field on the right
     of a tall cut-out. Same -3cqw left offset as the portrait. */
  width: 46cqw;
  height: 60cqw;
  margin: 3cqw 0 0 -3cqw;
  border-radius: 10px 10px 0 0;
  background: var(--color-ea-paper);
}

.ea-portrait {
  position: absolute;
  z-index: 1;
  top: 9cqw;
  left: -3cqw;
  height: calc(100% - 9cqw);
  width: auto;
  /* User photos are square-ish, the demo portrait is a tall cut-out: crop to
     the demo's 1072/1336 frame so the composition's geometry holds. The
     ink-duotone filter is the editorial look for the portrait. (It must stay
     on the <img>: the layer also carries the spotlight mask, and a url()
     filter on the masked layer renders blank in Chrome — see additions.css.) */
  aspect-ratio: 1072 / 1336;
  object-fit: cover;
  max-width: 46cqw;
  filter: url(#ea-ink-duotone);
}

/* A tall cut-out must show whole on a small screen: cover would crop the
   head and the hanging hand to fit the 1072/1336 frame. */
.ea-has-photo .ea-portrait {
  object-fit: contain;
}

.ea-intro {
  grid-area: intro;
}

.ea-intro-roles {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75em;
  font-size: 11px;
  letter-spacing: 0.2em;
  margin-bottom: 14px;
}

.ea-intro-headline {
  font-size: 24px;
  line-height: 1.14;
  letter-spacing: -0.01em;
  margin-bottom: 22px;
}

.ea-intro-rule {
  width: 52px;
  height: 2px;
  margin-bottom: 22px;
}

.ea-intro-description {
  max-width: 260px;
  font-size: 15px;
  line-height: 1.55;
}

.ea-book {
  grid-area: book;
}

.ea-book-frame {
  position: relative;
  aspect-ratio: 324 / 207;
  border-radius: 10px;
  background: var(--color-ea-paper);
  container-type: size;
}

.ea-book-caption {
  margin-top: 12px;
}

.ea-socials {
  grid-area: socials;
}

@media (min-width: 640px) {
  .ea-canvas {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    grid-template-areas:
      'figure figure'
      'intro book'
      'pad pad'
      'socials socials';
    column-gap: 32px;
  }

  .ea-has-photo .ea-figure::after {
    height: 48cqw;
  }
}

/**
 * The letter to tomorrow. The area holds one view at a time: the letter sheet, the sealed envelope, the sent note,
 * the waiting envelope, or the opened letter. The sheet is the paper, tipped slightly as if just set down.
 */
.ea-pad {
  grid-area: pad;
  position: relative;
}

.ea-pad-inner {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 380px;
}

.ea-letter-sheet,
.ea-letter-envelope-view {
  position: relative;
  display: flex;
  flex: 1;
  flex-direction: column;
}

.ea-letter-sheet {
  padding: 24px 22px 18px;
  border-radius: 4px;
  background: #fbf9f5;
  box-shadow: 0 18px 40px -18px rgb(23 20 18 / 0.45);
}

.ea-letter-eyebrow {
  padding-right: 64px;
  color: var(--color-ea-muted);
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.24em;
  text-transform: uppercase;
}

.ea-letter-stamp {
  position: absolute;
  top: 14px;
  right: 14px;
  display: grid;
  place-items: center;
  width: 76px;
  height: 76px;
  padding: 0 0 0 0.16em;
  border: 2px solid var(--color-ea-accent);
  border-radius: 50%;
  color: var(--color-ea-accent);
  font-size: 10.5px;
  font-weight: 700;
  line-height: 1.3;
  text-align: center;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  transform: rotate(12deg);
  transition:
    transform 0.45s cubic-bezier(0.16, 1, 0.3, 1),
    background-color 0.3s,
    color 0.3s,
    opacity 0.4s;
}

/* Dim while the letter is being typed, full once it is finished, and pressed flat in orange as it seals */
.ea-letter-stamp {
  opacity: 0.35;
}

.ea-letter-stamp.is-ready {
  opacity: 1;
}

.ea-letter-stamp.is-pressed {
  background: var(--color-ea-accent);
  color: var(--color-ea-page);
  transform: rotate(0deg) scale(0.86);
}

.ea-letter-greeting {
  display: block;
  margin-top: 20px;
  color: var(--color-ea-ink);
  font-family: var(--font-ea-mono);
  font-size: 17px;
}

.ea-letter-field {
  flex: 1;
  width: 100%;
  min-height: 84px;
  margin-top: 4px;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--color-ea-ink);
  caret-color: var(--color-ea-accent);
  font-family: var(--font-ea-mono);
  font-size: 17px;
  line-height: 1.65;
  resize: none;
  outline: none;
}

.ea-letter-read {
  white-space: pre-wrap;
}

/* The typewriter's caret: an orange block that blinks after the last typed character */
.ea-letter-caret {
  display: inline-block;
  width: 0.55em;
  height: 1.1em;
  margin-left: 2px;
  background: var(--color-ea-accent);
  vertical-align: -0.2em;
  animation: ea-caret 1s steps(2, jump-none) infinite;
}

@keyframes ea-caret {
  50% {
    opacity: 0;
  }
}

.ea-letter-meta {
  margin-top: auto;
  color: var(--color-ea-muted);
  font-size: 11px;
  font-weight: 500;
  letter-spacing: 0.18em;
  text-transform: uppercase;
}

.ea-letter-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 16px;
  margin-top: auto;
}

.ea-letter-row .ea-letter-meta {
  margin-top: 0;
}

/* The sealing view: its label above the envelope, both centred in the letter's space at every width */
.ea-letter-envelope-view {
  align-items: center;
  justify-content: center;
  gap: 18px;
  text-align: center;
}

/* The label here has no stamp to clear, so it drops the sheet's right inset and stays truly centred */
.ea-letter-envelope-view .ea-letter-eyebrow {
  padding-right: 0;
}

/**
 * The envelope from the back: paper body, two side folds and a bottom fold meeting under a top flap that is
 * hinged at the top edge. Sized in its own width (cqw) so the seal and postmark keep their proportions.
 */
.ea-envelope {
  position: relative;
  display: block;
  width: min(100%, 320px);
  aspect-ratio: 1.62;
  border-radius: 6px;
  background: #e6dccb;
  box-shadow:
    0 22px 40px -22px rgb(23 20 18 / 0.55),
    0 2px 6px -2px rgb(23 20 18 / 0.18);
  container-type: inline-size;
  perspective: 900px;
}

.ea-envelope > span {
  position: absolute;
}

/* The letter being packed: a folded sheet with a few typed lines, slid down behind the folds */
.ea-envelope-letter {
  inset: 6% 7% auto;
  height: 86%;
  border-radius: 3px;
  background:
    repeating-linear-gradient(to bottom, transparent 0 9cqw, rgb(23 20 18 / 0.22) 9cqw 9.6cqw) 12% 22% / 62% 40%
      no-repeat,
    #fbf9f5;
  box-shadow: 0 2px 6px rgb(23 20 18 / 0.15);
}

.ea-envelope-side {
  inset: 0;
  border-radius: 6px;
  background: #ece3d4;
}

.ea-envelope-left {
  clip-path: polygon(0 0, 52% 56%, 0 100%);
}

.ea-envelope-right {
  clip-path: polygon(100% 0, 48% 56%, 100% 100%);
}

.ea-envelope-bottom {
  inset: 0;
  border-radius: 6px;
  background: #f4eee4;
  clip-path: polygon(0 100%, 50% 47%, 100% 100%);
}

/* The flap's soft shadow comes from a filter on its wrapper, since a clip-path would cut a box-shadow off */
.ea-envelope-flap {
  inset: 0 0 auto;
  height: 60%;
  filter: drop-shadow(0 3px 3px rgb(23 20 18 / 0.18));
  transform-origin: top center;
}

.ea-envelope-flap-shape {
  position: absolute;
  inset: 0;
  border-radius: 6px 6px 0 0;
  background: linear-gradient(to bottom, #ddd0bb, #e3d7c4);
  clip-path: polygon(0 0, 100% 0, 50% 100%);
}

/* The wax seal, pressed where the flap's tip meets the folds: a slightly domed disc with a raised rim */
.ea-wax-seal {
  top: 60%;
  left: 50%;
  display: grid;
  place-items: center;
  width: 17cqw;
  aspect-ratio: 1;
  margin: -8.5cqw 0 0 -8.5cqw;
  border-radius: 50%;
  background: radial-gradient(circle at 35% 30%, #ff7457, var(--color-ea-accent) 55%, #c9361c);
  box-shadow:
    0 3px 6px rgb(23 20 18 / 0.3),
    inset 0 0 0 0.9cqw rgb(255 255 255 / 0.16);
  color: rgb(246 244 240 / 0.9);
  font-size: 7.5cqw;
  font-weight: 900;
  line-height: 1;
}

/* A round postmark on the bottom fold, with cancellation bars running off to its left */
.ea-postmark {
  right: 7%;
  bottom: 9%;
  display: grid;
  place-items: center;
  align-content: center;
  width: 23cqw;
  aspect-ratio: 1;
  border: 0.5cqw solid var(--color-ea-accent);
  border-radius: 50%;
  color: var(--color-ea-accent);
  font-size: 2.6cqw;
  font-weight: 700;
  line-height: 1.35;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  opacity: 0.88;
}

.ea-postmark::before {
  content: '';
  position: absolute;
  inset: 7%;
  border: 0.25cqw solid currentColor;
  border-radius: 50%;
}

.ea-postmark::after {
  content: '';
  position: absolute;
  top: 30%;
  right: 100%;
  width: 26cqw;
  height: 40%;
  background: repeating-linear-gradient(to bottom, currentColor 0 0.4cqw, transparent 0.4cqw 2.2cqw);
  opacity: 0.7;
}

.ea-postmark-date {
  font-family: var(--font-ea-mono);
  font-weight: 400;
  letter-spacing: 0.04em;
}

/**
 * Landscape screens from 1024px: the design's composition, measured on a 1280px grid in units of --ea-u, so
 * it scales with the container (1.0625px at 1440, never more). The canvas fills the hero below the navbar.
 */
@media (min-width: 1024px) and (min-aspect-ratio: 5/4) {
  .ea-hero {
    display: grid;
    grid-template-rows: auto 1fr;
  }

  /**
   * Never shorter than the name, the introduction and the social links need at their smallest scale, so nothing
   * can collide; only a very short window scrolls
   */
  .ea-stage {
    position: relative;
    min-height: calc(var(--ea-w) * 621 / 1600 + 40px);
    padding: 0;
  }

  /**
   * --ea-slack is the height beyond the composition's minimum. A small share opens above the name and the rest
   * lengthens the portrait and the writing pad, which both run to the bottom edge. The portrait stops at
   * 738 units (784px at 1440, never under 640px); past that the name moves down so the head stays over ELIAS.
   */
  /**
   * --ea-u follows the width, but on a wide, short window it follows the height instead (the name, introduction
   * and social links need 621 units plus 40px), so the design still fits one screen while staying anchored to
   * both edges; it never drops below 80% of the width's unit
   */
  .ea-canvas {
    --ea-u: max(min(100cqw / 1280, (100cqh - 40px) / 621), 100cqw / 1600);
    --ea-slack: max(0px, 100cqh - 685 * var(--ea-u));
    --ea-head: calc(55 * var(--ea-u));
    --ea-portrait-max: max(738 * var(--ea-u), 640px);

    /* The portrait keeps its place against MONROE (which is set from the right edge), never nearer than 221px */
    --ea-portrait-left: max(100cqw - 1070 * var(--ea-u), 221px);
    --ea-top: max(10 * var(--ea-u) + var(--ea-slack) * 0.15, 100cqh - var(--ea-portrait-max) - var(--ea-head));
    --ea-portrait-h: min(100cqh - var(--ea-top) - var(--ea-head), var(--ea-portrait-max));
    /* The name's two lines: ELIAS's cap top, then MONROE's, then MONROE's baseline */
    --ea-last-top: calc(var(--ea-top) + 242 * var(--ea-u));
    --ea-last-base: calc(var(--ea-top) + 406 * var(--ea-u));
    position: absolute;
    inset: 0;
    display: block;
    container-type: size;
  }

  .ea-figure {
    display: contents;
  }

  /**
   * Each layer covers the composition exactly, so the twins inside it land on the same pixels as the originals.
   * The originals are masked to everything outside the spotlight and the twins to the inside. The twins reach
   * 1px past the originals' soft edge, so no seam of page shows between them; at a radius of 0 the originals
   * show whole and the twins not at all.
   */
  .ea-layer {
    position: absolute;
    inset: 0;
    display: block;
    pointer-events: none;
  }

  .ea-layer-name {
    z-index: 0;
  }

  .ea-layer-portrait {
    z-index: 2;
  }

  /* The design assumes a transparent cut-out portrait with the name behind it; a rectangular photo is opaque and would hide the middle of the name. With a photo both name layers sit in front and the portrait becomes a backdrop. */
  .ea-has-photo .ea-layer-name {
    z-index: 3;
  }

  .ea-has-photo .ea-layer-portrait {
    z-index: 1;
  }

  .ea-layer-base {
    --ea-spot: radial-gradient(
      circle var(--ea-spot-r, 0px) at var(--ea-spot-x, 0px) var(--ea-spot-y, 0px),
      transparent calc(var(--ea-spot-r, 0px) - 1px),
      #000 calc(var(--ea-spot-r, 0px) + 1px)
    );
    mask-image: var(--ea-spot);
    -webkit-mask-image: var(--ea-spot);
  }

  .ea-layer-ink {
    --ea-spot: radial-gradient(
      circle var(--ea-spot-r, 0px) at var(--ea-spot-x, 0px) var(--ea-spot-y, 0px),
      #000 calc(var(--ea-spot-r, 0px) + 1px),
      transparent calc(var(--ea-spot-r, 0px) + 2px)
    );
    mask-image: var(--ea-spot);
    -webkit-mask-image: var(--ea-spot);
  }

  /* At a line height of 1 the capitals sit 0.124em below the box top and end 0.124em above its bottom */
  .ea-name {
    --ea-mask-top: 0.115em;
    --ea-mask-bottom: 0.115em;
    position: static;
    display: block;
    line-height: 1;
  }

  /**
   * Placed by their cap tops (0.136em is the gap Inter leaves above a capital at a line height of 1): ELIAS
   * 220px tall and 881px wide, MONROE 164px tall and 1008px wide, with the ink on the container edges
   */
  .ea-name-first,
  .ea-name-last {
    position: absolute;
    white-space: nowrap;
  }

  .ea-name-first {
    top: calc(var(--ea-top) - 0.136em);
    left: -0.039em;
    margin: 0;
    font-size: calc(302 * var(--ea-u) * var(--ea-fit, 1));
  }

  .ea-name-last {
    top: calc(var(--ea-last-top) - 0.136em);
    right: -0.05em;
    margin: 0;
    font-size: calc(225 * var(--ea-u) * var(--ea-fit, 1));
  }

  .ea-has-photo .ea-figure::after {
    display: none;
  }

  /* Fills the space under MONROE, sharing the book's right edge; the letter inside runs off the bottom edge */
  .ea-pad {
    position: absolute;
    z-index: 1;
    top: calc(var(--ea-last-base) + 16 * var(--ea-u));
    left: calc(620 * var(--ea-u));
    width: calc(100% - 620 * var(--ea-u));
    height: calc(100% - var(--ea-last-base) - 16 * var(--ea-u));
  }

  /**
   * The letter starts clear of the portrait's coat, which reaches the full width of the cut-out (1072 of its
   * 1336px height) and drifts up to 14px with the cursor; the inset is measured from the portrait's real size
   */
  .ea-pad-inner {
    min-height: 0;
    padding: calc(14 * var(--ea-u)) calc(18 * var(--ea-u)) 0
      max(
        120 * var(--ea-u),
        var(--ea-portrait-left) + var(--ea-portrait-h) * 1072 / 1336 - 620 * var(--ea-u) + 14px + 24 * var(--ea-u)
      );
  }

  .ea-letter-sheet {
    padding: calc(24 * var(--ea-u)) calc(26 * var(--ea-u)) calc(18 * var(--ea-u));
    border-radius: 4px 4px 0 0;
  }

  .ea-letter-eyebrow,
  .ea-letter-meta {
    font-size: max(10px, 11 * var(--ea-u));
  }

  .ea-letter-stamp {
    top: calc(16 * var(--ea-u));
    right: calc(18 * var(--ea-u));
    width: max(64px, 78 * var(--ea-u));
    height: max(64px, 78 * var(--ea-u));
    font-size: max(9px, 10.5 * var(--ea-u));
  }

  .ea-letter-greeting {
    margin-top: calc(22 * var(--ea-u));
    font-size: max(14px, 18 * var(--ea-u));
  }

  .ea-letter-field {
    min-height: 0;
    font-size: max(14px, 18 * var(--ea-u));
  }

  .ea-envelope {
    width: min(100%, 330 * var(--ea-u));
  }

  /**
   * Stands on the bottom edge with the top of its head 55px under the top of ELIAS. Its left edge stays put as
   * it grows, never nearer than 221px, so the coat clears the social links and leaves MONROE's M readable
   */
  .ea-portrait {
    z-index: 2;
    top: calc(100% - var(--ea-portrait-h));
    left: var(--ea-portrait-left);
    height: var(--ea-portrait-h);
  }

  /* Wide screens keep the cover crop: the portrait box is sized to the
     demo's 1072/1336 frame and the crop is part of the composition. */
  .ea-has-photo .ea-portrait {
    object-fit: cover;
  }

  .ea-intro {
    position: absolute;
    z-index: 3;
    top: calc(var(--ea-last-top) + 44 * var(--ea-u));
    left: 0;
    width: calc(250 * var(--ea-u));
  }

  /* Spacing grows down the stack: label to heading, then heading to rule and rule to description */
  .ea-intro-roles {
    gap: 0.4em 0.55em;
    font-size: max(10px, 11 * var(--ea-u));
    letter-spacing: 0.15em;
    margin-bottom: calc(18 * var(--ea-u));
  }

  .ea-intro-headline {
    font-size: max(19px, 26 * var(--ea-u));
    line-height: 1.12;
    margin-bottom: calc(26 * var(--ea-u));
  }

  .ea-intro-rule {
    width: calc(52 * var(--ea-u));
    margin-bottom: calc(26 * var(--ea-u));
  }

  .ea-intro-description {
    max-width: calc(240 * var(--ea-u));
    font-size: max(14px, 15.5 * var(--ea-u));
    line-height: 1.6;
    text-wrap: pretty;
  }

  /* Its image spans ELIAS's upper 200px and its caption ends just above MONROE */
  .ea-book {
    position: absolute;
    z-index: 1;
    top: var(--ea-top);
    right: 0;
    width: calc(344 * var(--ea-u));
  }

  /* The book overlaps the name by design and its caption chip must stay readable: with a photo it keeps its place above the name layers, as it already has without one. */
  .ea-has-photo .ea-book {
    z-index: 4;
  }

  .ea-book-frame {
    border-radius: calc(12 * var(--ea-u));
  }

  .ea-book-frame {
    height: calc(200 * var(--ea-u));
    aspect-ratio: auto;
  }

  .ea-book-caption {
    gap: calc(10 * var(--ea-u));
    margin-top: calc(8 * var(--ea-u));
  }

  .ea-book-label {
    font-size: max(12px, 14 * var(--ea-u));
  }

  .ea-book-topics {
    font-size: max(11px, 12.5 * var(--ea-u));
  }

  .ea-socials {
    position: absolute;
    z-index: 3;
    font-size: max(13px, 13 * var(--ea-u));

    /* Near the bottom edge, or just under the introduction when the screen is too short for that */
    top: max(var(--ea-last-top) + 44 * var(--ea-u) + max(305 * var(--ea-u), 280px), 100% - 78 * var(--ea-u) - 40px);
    left: 0;
  }
}

/**
 * Hover feedback, only where the device can hover: a hairline drawn in from the left and wiped out to the
 * right, the contact button filling with ink from below, and the book's arrow swapping for a fresh one
 */
.ea-link {
  position: relative;
}

/**
 * The book's arrow is the CONTACT disc at a smaller size, shrinking with the composition on a smaller desktop
 * so the caption always clears the top of MONROE (--ea-u exists only there; elsewhere it stays 28px)
 */
.ea-book-arrow .ea-cta-mark {
  --ea-cta-mark: clamp(22px, 28 * var(--ea-u, 1px), 28px);
}

@media (hover: hover) {
  .ea-link::after {
    content: '';
    position: absolute;
    inset-inline: 0;
    bottom: calc(50% - 0.95em);
    height: 1px;
    background: currentColor;
    transform: scaleX(0);
    transform-origin: right;
    transition: transform 0.45s cubic-bezier(0.16, 1, 0.3, 1);
  }

  .ea-link:hover::after {
    transform: scaleX(1);
    transform-origin: left;
  }

  .ea-book:hover .ea-book-arrow .ea-cta-arrow-out {
    transform: translate(160%, -160%);
  }

  .ea-book:hover .ea-book-arrow .ea-cta-arrow-in {
    transform: translate(0, 0);
  }
}

/* The splash's name fills most of the width but never grows past its 1440 size, and keeps clear of the edges */
.ea-splash-name {
  width: min(88vw, 130svh);
  max-height: 70%;
  height: auto;
  overflow: visible;
}

/* With reduced motion the splash never shows, even for the moment before the script decides to skip it */
@media (prefers-reduced-motion: reduce) {
  .ea-splash {
    display: none;
  }
}

/* The custom cursor stands in for the system one everywhere in the hero, links and the splash included */
.ea-has-cursor,
.ea-has-cursor * {
  cursor: none;
}

/**
 * The code-built hardcover, sized from its frame (cqh) so it keeps its proportion at every width. It is a box:
 * back, page edges, orange spine, the first page, and a cover hinged on its left edge so it can swing open.
 */
/**
 * Holds one book while it slides in or out, so the book's own turning and opening stay independent of the swap.
 * Each fills the card, so the leaving and arriving books share the same place as they pass.
 */
.ea-book-slot {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  transform-style: preserve-3d;
}

/* Left-aligned like a printed page, rather than centred like the button the book sits in */
.ea-book-stage {
  position: absolute;
  inset: 0;
  text-align: left;
  display: grid;
  place-items: center;
  perspective: 900px;
}

.ea-book-shadow {
  position: absolute;
  bottom: 9cqh;
  width: 46cqh;
  height: 7cqh;
  border-radius: 50%;
  background: radial-gradient(closest-side, rgb(23 20 18 / 0.35), transparent);
  filter: blur(4px);
}

.ea-book-3d {
  --ea-book-depth: 9cqh;
  position: relative;
  display: block;
  height: 74cqh;
  aspect-ratio: 0.72;
  transform-style: preserve-3d;
}

.ea-book-3d > span {
  position: absolute;
}

.ea-book-back {
  display: block;
  inset: 0;
  border-radius: 2px 5px 5px 2px;
  background: color-mix(in srgb, var(--ea-cover, #171412) 78%, black);
  transform: translateZ(calc(var(--ea-book-depth) / -2));
}

/* The page block's fore-edge, finely ruled like stacked leaves */
.ea-book-edge {
  display: block;
  top: 2%;
  right: 0;
  width: var(--ea-book-depth);
  height: 96%;
  background: repeating-linear-gradient(to right, #f3eee6 0 1.5px, #ddd5c8 1.5px 2.5px);
  transform: translateX(50%) rotateY(90deg);
}

.ea-book-spine {
  top: 0;
  left: 0;
  width: var(--ea-book-depth);
  height: 100%;
  display: grid;
  place-items: center;
  overflow: hidden;
  background: var(--ea-spine, var(--color-ea-accent));
  transform: translateX(-50%) rotateY(-90deg);
}

.ea-book-spine > span {
  color: var(--ea-cover-type, var(--color-ea-ink));
  font-size: 3.4cqh;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  white-space: nowrap;
  transform: rotate(90deg);
}

.ea-book-page {
  inset: 2% 3% 2% 0;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 2.5cqh;
  padding: 0 10% 0 14%;
  background: linear-gradient(to right, rgb(23 20 18 / 0.12), transparent 14%), #fbf9f5;
  transform: translateZ(calc(var(--ea-book-depth) / 2 - 2px));
}

.ea-book-page-chapter {
  color: var(--color-ea-accent);
  font-size: 3cqh;
  font-weight: 600;
  letter-spacing: 0.16em;
  text-transform: uppercase;
}

.ea-book-page-text {
  color: #2a2522;
  font-size: 3.8cqh;
  line-height: 1.5;
}

.ea-book-folio {
  position: absolute;
  bottom: 6%;
  left: 0;
  right: 0;
  color: var(--color-ea-muted);
  font-size: 3cqh;
  text-align: center;
}

/* Motion writes the cover's whole transform as it swings, so the front-face depth lives on this wrapper */
.ea-book-hinge {
  inset: 0;
  transform: translateZ(calc(var(--ea-book-depth) / 2));
  transform-style: preserve-3d;
}

.ea-book-cover {
  position: absolute;
  inset: 0;
  transform-origin: left center;
  transform-style: preserve-3d;
}

/* The cover's two faces: the dark front, and the inside that faces the reader once the cover has swung over */
.ea-book-cover-front,
.ea-book-cover-inside {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  backface-visibility: hidden;
}

.ea-book-cover-front {
  justify-content: space-between;
  padding: 11% 10% 9%;
  border-radius: 2px 5px 5px 2px;
  overflow: hidden;
  background: var(--ea-cover, var(--color-ea-ink));
  color: var(--ea-cover-type, var(--color-ea-page));
  box-shadow: inset 3px 0 0 rgb(255 255 255 / 0.25);
}

.ea-book-cover-inside {
  justify-content: center;
  gap: 2.5cqh;
  padding: 0 12%;
  border-radius: 5px 2px 2px 5px;
  background: linear-gradient(to left, rgb(23 20 18 / 0.12), transparent 14%), #fbf9f5;
  transform: rotateY(180deg);
}

.ea-book-inside-title {
  color: var(--color-ea-ink);
  font-size: 8cqh;
  font-weight: 900;
  line-height: 0.95;
  letter-spacing: -0.02em;
  text-transform: uppercase;
}

.ea-book-title {
  font-size: 9.6cqh;
  font-weight: 900;
  line-height: 0.92;
  letter-spacing: -0.02em;
  text-transform: uppercase;
}

.ea-book-byline {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  font-size: 2.8cqh;
  font-weight: 600;
  letter-spacing: 0.22em;
  text-transform: uppercase;
}

/* The cover's pastel illustration fills the board behind the title and byline */
.ea-book-art {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  border-radius: inherit;
}

.ea-book-title,
.ea-book-byline {
  position: relative;
}

@keyframes ea-breathe {
  0% {
    opacity: 0.55;
    transform: scale(1);
  }

  70%,
  100% {
    opacity: 0;
    transform: scale(3);
  }
}

@media (prefers-reduced-motion: reduce) {
  .ea-nav-status-dot::after,
  .ea-letter-caret {
    animation: none;
  }
}
/* Ink twins (spotlight): hidden until JS enables the spotlight. */
.ea-layer-ink{display:none}
@media (min-width:1024px) and (min-aspect-ratio:5/4){.ea-spot-on .ea-layer-ink{display:block}}

/* ---- Elias additions: entrance, book states, splash, cursor, sections ---- */
/* ================= Entrance (JS-gated: no .ea-js = everything visible) ================= */
.sr-only{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
/* The caption row sits over the giant second name line (the book overlaps the
   name by design), so it carries a paper chip: otherwise the muted mono link
   crosses a solid black letterform (e.g. a short last name like "Doe") and is
   unreadable. The read link is a second row inside the same chip. */
.ea-book-caption{display:flex;flex-wrap:wrap;align-items:center;gap:12px;background:var(--color-ea-paper);padding:10px 14px}
.ea-book-read{flex-basis:100%;margin-top:0}
.ea-book-label{font-size:15px;font-weight:500;white-space:nowrap;margin-right:auto}
.ea-book-topics{font-size:13px;white-space:nowrap}
.ea-socials{display:flex;align-items:center;gap:10px;list-style:none;padding:0;margin:0;font-size:14px}
/* The stamp is full-strength in the static render; JS dims it while typing. */
.ea-letter-stamp{opacity:1}
.ea-js .ea-letter-stamp{opacity:.35}
.ea-js .ea-letter-stamp.is-ready{opacity:1}
/* Cover titles are set at 9.6cqh, but the cover's text column is only ~42.6cqh
   wide, so long lines clip: scale the title per book (like the name fit). */
.ea-book-title{font-size:calc(9.6cqh * var(--ea-cover-fit, 1))}
/* Tailwind preflight equivalents the port dropped (the demo relies on them):
   a base sans font + page colours, links that inherit instead of going blue
   and underlined, and buttons without UA chrome. The Elias stylesheet loads
   only on Elias pages, so these are scoped to this template. */
body{font-family:var(--font-ea-sans);background:var(--color-ea-page);color:var(--color-ea-ink)}
a{color:inherit;text-decoration:none}
button{font:inherit;color:inherit;background:none;border:0;padding:0}
/* Without this, the pad's display:flex beats the UA [hidden] rule and the
   sealed envelope shows stacked under the letter from the first paint. */
[hidden]{display:none!important}
/* The book frame is a <button>: without an explicit width it shrink-wraps to
   its (absolutely positioned) content and collapses to a ~16px sliver. */
.ea-book-frame{display:block;width:100%;cursor:pointer;text-align:left}
/* The nav status note is capped so a long availability never collides with
   the nav links; the server also truncates it (see navHtml). */
.ea-nav-status-note{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:300px}
.ea-nav-status{max-width:340px}
/* Small accent text uses the deeper orange (AA 4.5:1); the bright #ff4829
   stays for the giant name, rules and fills. */
.text-ea-accent-deep{color:var(--color-ea-accent-deep)}
.ea-letter-stamp{color:var(--color-ea-accent-deep)}
.ea-letter-stamp.is-pressed{background:var(--color-ea-accent-deep)}
.ea-postmark{color:var(--color-ea-accent-deep)}
.ea-book-page-chapter{color:var(--color-ea-accent-deep)}
.el-eyebrow::before{color:var(--color-ea-accent-deep)}
.el-services li::before{color:var(--color-ea-accent-deep)}
.el-links li+li::before{color:var(--color-ea-accent-deep)}
.el-quote .mark{color:var(--color-ea-accent-deep)}
.ea-book-read .arr{color:var(--color-ea-accent-deep)}
.ea-letter{display:inline-block}
.ea-js .ea-letter{transform:translateY(105%)}
.ea-js .ea-letter--above{transform:translateY(-105%)}
.ea-js.ea-started .ea-letter{animation:ea-letter-in 1.05s cubic-bezier(.16,1,.3,1) both;animation-delay:var(--ea-letter-delay,0s)}
.ea-js.ea-started .ea-letter--above{animation-name:ea-letter-drop}
@keyframes ea-letter-in{to{transform:translateY(0)}}
@keyframes ea-letter-drop{to{transform:translateY(0)}}
.ea-js .ea-rise{opacity:0;transform:translateY(.45em);clip-path:inset(0 0 100% 0)}
.ea-js.ea-started .ea-rise{animation:ea-written 1s cubic-bezier(.16,1,.3,1) both;animation-delay:var(--ea-delay,0s)}
@keyframes ea-written{to{opacity:1;transform:translateY(0);clip-path:inset(0 0 0 0)}}
.ea-js .ea-book-frame,.ea-js .ea-pad{clip-path:inset(0 0 100% 0)}
.ea-js.ea-started .ea-book-frame{animation:ea-clip-in 1.05s cubic-bezier(.16,1,.3,1) both;animation-delay:.6s}
.ea-js.ea-started .ea-pad{animation:ea-clip-in 1.15s cubic-bezier(.16,1,.3,1) both;animation-delay:.7s}
@keyframes ea-clip-in{to{clip-path:inset(0 0 0 0)}}
.ea-js .ea-portrait{clip-path:inset(100% 0 0 0)}
.ea-js.ea-started .ea-portrait{animation:ea-portrait-in 1.3s cubic-bezier(.16,1,.3,1) both;animation-delay:.4s}
@keyframes ea-portrait-in{from{clip-path:inset(100% 0 0 0);transform:scale(1.06)}to{clip-path:inset(0 0 0 0);transform:scale(1)}}
/* The intro rule draws left to right once the heading has landed. */
.ea-js .ea-intro-rule{transform:scaleX(0)}
.ea-js.ea-started .ea-intro-rule{animation:ea-rule-in .9s cubic-bezier(.16,1,.3,1) both;animation-delay:1.25s}
@keyframes ea-rule-in{to{transform:scaleX(1)}}

/* ================= Book: states (JS toggles .is-open / .is-active) ================= */
.ea-book-slot{opacity:0;transform:translateX(100%);transition:transform .9s cubic-bezier(.65,0,.35,1),opacity .9s cubic-bezier(.65,0,.35,1);pointer-events:none}
.ea-book-slot.is-active{opacity:1;transform:translateX(0);pointer-events:auto}
.ea-book-slot.is-leaving{opacity:0;transform:translateX(-100%)}
.ea-book-3d{transition:transform .5s cubic-bezier(.16,1,.3,1)}
.ea-book-cover{transition:transform .8s cubic-bezier(.16,1,.3,1)}
@media (hover:hover){
  .ea-book-frame:hover .ea-book-cover{transform:rotateY(-34deg)}
}
.ea-book.is-open .ea-book-cover{transform:rotateY(-178deg)}
.ea-book-shadow{transition:transform .5s cubic-bezier(.16,1,.3,1)}
.ea-book.is-open .ea-book-shadow{transform:scaleX(2.1)}
.ea-book-read{display:block;margin-top:10px;font-family:var(--font-ea-mono);font-size:12px;letter-spacing:.08em;color:var(--color-ea-muted);text-decoration:none}
.ea-book-read:hover{color:var(--color-ea-accent)}
.ea-book-read .arr{color:var(--color-ea-accent)}

/* ================= Splash (exported site only; never in the editor preview) ================= */
.ea-splash{position:fixed;inset:0;z-index:50;display:flex;flex-direction:column;background:var(--color-ea-ink);cursor:pointer}
.ea-splash-top{display:flex;align-items:center;height:76px;width:min(100% - 32px,1440px);margin-inline:auto;flex:none}
.ea-splash-roles{display:flex;gap:.6em;color:rgb(246 244 240 / .7);font-size:11px;font-weight:500;letter-spacing:.2em;text-transform:uppercase}
.ea-splash-roles .sep{color:var(--color-ea-accent-deep)}
.ea-splash-stage{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;pointer-events:none}
.ea-splash-name text{font-family:var(--font-ea-display);font-weight:900}
.ea-splash-wipe{transform:scaleX(0);transform-origin:0 0;transition:transform .75s cubic-bezier(.16,1,.3,1) .1s}
.ea-splash.is-tracing .ea-splash-wipe{transform:scaleX(1)}
.ea-splash-flood{transform:translateX(-260px) scale(1);transform-origin:0 230px;transition:transform .65s cubic-bezier(.76,0,.24,1) .7s}
.ea-splash.is-tracing .ea-splash-flood{transform:translateX(500px) scale(10.857)}

/* ================= Ink cursor + spotlight ================= */
.ea-cursor{position:absolute;inset:0;z-index:60;overflow:hidden;pointer-events:none;opacity:0;transition:opacity .3s}
.ea-cursor.is-on{opacity:1}
.ea-cursor-dot{position:absolute;top:0;left:0;width:10px;height:10px;margin:-5px 0 0 -5px;border-radius:50%;background:var(--color-ea-accent);box-shadow:0 0 0 2px var(--color-ea-page);transition:transform .3s cubic-bezier(.16,1,.3,1)}
.ea-cursor-trail{position:absolute;top:0;left:0;transition:transform .18s cubic-bezier(.16,1,.3,1)}
.ea-cursor-ring{position:absolute;width:44px;height:44px;margin:-22px 0 0 -22px;border-radius:50%;border:1.5px solid var(--color-ea-accent);transform:scale(.2);opacity:0;transition:transform .35s cubic-bezier(.16,1,.3,1),opacity .35s}
.ea-cursor-disc{position:absolute;width:72px;height:72px;margin:-36px 0 0 -36px;border-radius:50%;background:var(--color-ea-accent);color:var(--color-ea-page);display:grid;place-items:center;font-size:11px;font-weight:500;letter-spacing:.18em;text-transform:uppercase;transform:scale(0);opacity:0;transition:transform .4s cubic-bezier(.16,1,.3,1),opacity .4s}
.ea-cursor.is-link .ea-cursor-ring{transform:scale(1);opacity:1}
.ea-cursor.is-link .ea-cursor-dot{transform:scale(.5)}
.ea-cursor.is-read .ea-cursor-disc{transform:scale(1);opacity:1}
.ea-cursor.is-read .ea-cursor-dot{transform:scale(0)}

/* The sealing in four beats, when the envelope view appears: the letter
   slides into the pocket, the flap swings shut, the wax seal is pressed,
   and the postmark stamps on. */
.ea-letter-envelope-view.is-visible .ea-envelope-letter{animation:ea-env-letter 1.05s cubic-bezier(.16,1,.3,1) .2s both}
.ea-letter-envelope-view.is-visible .ea-envelope-flap{animation:ea-env-flap .95s cubic-bezier(.16,1,.3,1) 1.2s both}
.ea-letter-envelope-view.is-visible .ea-wax-seal{animation:ea-env-seal .55s cubic-bezier(.16,1,.3,1) 2.25s both}
.ea-letter-envelope-view.is-visible .ea-postmark{animation:ea-env-post .55s cubic-bezier(.16,1,.3,1) 2.75s both}
@keyframes ea-env-letter{from{transform:translateY(-78%)}to{transform:translateY(6%)}}
@keyframes ea-env-flap{from{transform:rotateX(180deg);opacity:0}to{transform:rotateX(0deg);opacity:1}}
@keyframes ea-env-seal{from{transform:scale(2.2);opacity:0}to{transform:scale(1);opacity:1}}
@keyframes ea-env-post{from{transform:scale(1.7) rotate(-34deg);opacity:0}to{transform:scale(1) rotate(-12deg);opacity:1}}

/* ================= Page sections (same paper / ink / accent language) ================= */
.el-main{max-width:1440px;margin:0 auto;padding:0 40px 40px}
.el-section{padding:88px 0 8px;scroll-margin-top:24px}
.el-eyebrow{display:block;font-family:var(--font-ea-mono);font-size:11px;font-weight:600;letter-spacing:.24em;text-transform:uppercase;color:var(--color-ea-muted);margin-bottom:18px}
.el-eyebrow::before{content:"/ ";color:var(--color-ea-accent)}
.el-h2{font-family:var(--font-ea-display);font-weight:900;font-size:clamp(32px,4.5vw,56px);line-height:1.02;letter-spacing:-.02em;color:var(--color-ea-ink);margin:0 0 22px;text-transform:none}
.el-rule{width:52px;height:2px;border:0;background:var(--color-ea-accent);margin:0 0 28px}
.el-lede{font-size:18px;line-height:1.7;font-weight:300;max-width:62ch;color:var(--color-ea-ink);margin:0}
.el-paper{background:var(--color-ea-paper);border-radius:12px;padding:36px 40px}
.el-muted{color:var(--color-ea-muted)}
.el-mono{font-family:var(--font-ea-mono);font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:var(--color-ea-muted)}
.el-timeline{list-style:none;padding:0;margin:0;display:flex;flex-direction:column;gap:28px}
.el-timeline>li{border-left:2px solid var(--color-ea-accent);padding-left:24px}
.el-timeline b{font-family:var(--font-ea-display);font-weight:800;font-size:19px;color:var(--color-ea-ink)}
.el-timeline .el-dates{font-family:var(--font-ea-mono);font-size:12px;letter-spacing:.06em;color:var(--color-ea-muted);margin-top:4px}
.el-timeline ul{list-style:disc;padding-left:1.2rem;margin:10px 0 0;color:var(--color-ea-ink)}
.el-timeline ul li{border-left:0;padding-left:0}
.el-timeline ul li+li{margin-top:4px}
.el-pills{display:flex;flex-wrap:wrap;gap:10px;list-style:none;padding:0;margin:0}
.el-pills li{font-family:var(--font-ea-mono);font-size:12px;letter-spacing:.08em;text-transform:uppercase;border:1px solid rgb(23 20 18 / .25);border-radius:999px;padding:8px 14px;color:var(--color-ea-ink)}
.el-skill-group{margin-bottom:28px}
.el-skill-group:last-child{margin-bottom:0}
.el-skill-group h3{font-family:var(--font-ea-mono);font-size:12px;font-weight:600;letter-spacing:.18em;text-transform:uppercase;color:var(--color-ea-muted);margin:0 0 12px}
.el-edu{list-style:none;padding:0;margin:0}
.el-edu li{padding:18px 0;border-top:1px solid rgb(23 20 18 / .14)}
.el-edu li:first-child{border-top:0;padding-top:0}
.el-edu b{font-family:var(--font-ea-display);font-weight:800;font-size:18px;color:var(--color-ea-ink)}
.el-services{list-style:none;padding:0;margin:0;counter-reset:el-svc}
.el-services li{display:flex;gap:20px;align-items:baseline;padding:18px 0;border-top:1px solid rgb(23 20 18 / .14);font-size:19px;font-weight:500;color:var(--color-ea-ink)}
.el-services li:first-child{border-top:0;padding-top:0}
.el-services li::before{counter-increment:el-svc;content:"0" counter(el-svc);font-family:var(--font-ea-mono);font-size:12px;letter-spacing:.08em;color:var(--color-ea-accent)}
.el-quotes{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:20px}
.el-quote{background:var(--color-ea-paper);border-radius:12px;padding:28px 32px;margin:0}
.el-quote .mark{display:block;font-family:var(--font-ea-display);font-weight:900;font-size:48px;line-height:.6;color:var(--color-ea-accent);margin-bottom:16px}
.el-quote p{font-size:19px;line-height:1.55;font-weight:300;color:var(--color-ea-ink);margin:0 0 16px}
.el-quote footer{font-family:var(--font-ea-mono);font-size:12px;letter-spacing:.06em;color:var(--color-ea-muted)}
.el-contact{text-align:left}
.el-contact .el-big{font-family:var(--font-ea-display);font-weight:900;font-size:clamp(40px,7vw,88px);line-height:.98;letter-spacing:-.03em;color:var(--color-ea-ink);margin:0 0 28px}
.el-contact .el-big em{font-style:normal;color:var(--color-ea-accent)}
.el-links{display:flex;flex-wrap:wrap;gap:8px 0;list-style:none;padding:0;margin:28px 0 0;font-size:14px}
.el-links li{display:flex;align-items:center}
.el-links li+li::before{content:"/";color:var(--color-ea-accent);margin:0 10px}
.el-links a{color:var(--color-ea-ink);text-decoration:none}
.el-links a:hover{color:var(--color-ea-accent)}
.el-foot{background:var(--color-ea-paper);margin-top:96px}
.el-foot-in{max-width:1440px;margin:0 auto;padding:48px 40px 0;display:flex;flex-wrap:wrap;gap:12px 24px;align-items:center}
.el-foot-in a{color:var(--color-ea-ink);text-decoration:none;font-size:14px}
.el-foot-in a:hover{color:var(--color-ea-accent)}
.el-foot-in .spacer{flex:1}
.el-foot-word-wrap{max-width:1440px;margin:32px auto 0;padding:0 40px;overflow:hidden}
.el-foot-word{display:block;margin-bottom:-.18em;font-family:var(--font-ea-display);font-weight:900;font-size:clamp(56px,13vw,200px);line-height:.8;letter-spacing:-.03em;text-transform:uppercase;color:var(--color-ea-ink);white-space:nowrap;user-select:none}
.el-foot-base{max-width:1440px;margin:0 auto;padding:20px 40px 28px;font-family:var(--font-ea-mono);font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:var(--color-ea-muted)}

/* ================= Case-study page ================= */
.el-article{max-width:820px;margin:0 auto;padding:48px 40px 80px}
.el-crumbs{font-family:var(--font-ea-mono);font-size:12px;letter-spacing:.06em;color:var(--color-ea-muted);margin:0 0 24px}
.el-crumbs a{color:var(--color-ea-muted);text-decoration:none}
.el-crumbs a:hover{color:var(--color-ea-accent)}
.el-article h1{font-family:var(--font-ea-display);font-weight:900;font-size:clamp(36px,5.5vw,60px);line-height:1;letter-spacing:-.02em;color:var(--color-ea-ink);margin:0 0 20px}
.el-article .el-lede{font-size:20px}
.el-article h2{font-family:var(--font-ea-display);font-weight:900;font-size:28px;letter-spacing:-.01em;color:var(--color-ea-ink);margin:48px 0 0}
.el-article h2::after{content:"";display:block;width:52px;height:2px;margin-top:12px;background:var(--color-ea-accent)}
.el-article p{font-size:17px;line-height:1.7;color:var(--color-ea-ink)}
.el-article img{border-radius:12px;border:1px solid rgb(23 20 18 / .14)}
.el-article figure{margin:32px 0}
.el-article figcaption{font-family:var(--font-ea-mono);font-size:12px;color:var(--color-ea-muted);margin-top:10px}
.el-cta-box{background:var(--color-ea-paper);border-radius:12px;padding:32px 36px;margin-top:64px}
.el-cta-box h2{margin-top:0}
.el-cta-box h2::after{display:none}
.el-more{margin-top:64px}
.el-more ul{list-style:none;padding:0;margin:0}
.el-more li{padding:16px 0;border-top:1px solid rgb(23 20 18 / .14)}
.el-more li:first-child{border-top:0}
.el-more a{font-family:var(--font-ea-display);font-weight:800;font-size:20px;color:var(--color-ea-ink);text-decoration:none}
.el-more a:hover{color:var(--color-ea-accent)}
.el-more .el-mono{display:block;margin-top:4px}

/* ================= Responsive ================= */
@media (max-width:1023px){
  .el-main{padding:0 16px 32px}
  .el-section{padding:64px 0 8px}
  .el-paper{padding:28px 24px}
  .el-article{padding:32px 16px 64px}
  .el-foot-in,.el-foot-word-wrap,.el-foot-base{padding-left:16px;padding-right:16px}
}
@media (max-width:720px){
  .ea-letter-stamp{width:64px;height:64px;font-size:9px}
}

/* ================= Reduced motion ================= */
@media (prefers-reduced-motion:reduce){
  .ea-js .ea-letter,.ea-js .ea-letter--above{transform:none}
  .ea-js.ea-started .ea-letter,.ea-js.ea-started .ea-letter--above{animation:none}
  .ea-js .ea-rise{opacity:1;transform:none;clip-path:none}
  .ea-js.ea-started .ea-rise{animation:none}
  .ea-js .ea-book-frame,.ea-js .ea-pad{clip-path:none}
  .ea-js.ea-started .ea-book-frame,.ea-js.ea-started .ea-pad{animation:none}
  .ea-js .ea-portrait{clip-path:none}
  .ea-js.ea-started .ea-portrait{animation:none}
  .ea-js .ea-intro-rule{transform:none}
  .ea-js.ea-started .ea-intro-rule{animation:none}
  .ea-book-slot{transition:none}
  .ea-book-cover{transition:none}
  .ea-book-frame:hover .ea-book-cover{transform:none}
  .ea-cursor{display:none}
  .ea-splash{display:none}
  .ea-letter-caret{animation:none}
}

`;

const headHtml = (p: PortfolioData, opts: RenderOpts, page: { title: string; description: string; path: string; image?: string }): string => {
  const canonical = opts.siteUrl ? `${opts.siteUrl.replace(/\/$/, "")}${page.path}` : page.path;
  const asset = p.photoKey ? opts.assets[p.photoKey] : undefined;
  const ogImage = page.image ?? asset ?? "";
  const ld = jsonLd(p, opts.siteUrl ?? "", ogImage);
  return `<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(page.title)}</title><meta name="description" content="${esc(page.description)}">
<link rel="canonical" href="${esc(canonical)}">
<meta property="og:type" content="website"><meta property="og:site_name" content="${esc(p.name)} — Portfolio">
<meta property="og:title" content="${esc(page.title)}"><meta property="og:description" content="${esc(page.description)}">
<meta property="og:url" content="${esc(canonical)}">${ogImage ? `<meta property="og:image" content="${esc(ogImage)}">` : ""}
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(page.title)}"><meta name="twitter:description" content="${esc(page.description)}">${ogImage ? `<meta name="twitter:image" content="${esc(ogImage)}">` : ""}
<link rel="icon" href="${faviconDataUri(p.name, ELIAS.accent)}"><meta name="theme-color" content="${ELIAS.page}">
<script>document.documentElement.classList.add("ea-js")</script>
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>
<style>${eliasCss(p.theme, opts.fontBase)}</style>`;
};

const arrowUpRight = `<svg class="ea-cta-arrow ea-cta-arrow-out" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7"/><path d="M7 7h10v10"/></svg><svg class="ea-cta-arrow ea-cta-arrow-in" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7"/><path d="M7 7h10v10"/></svg>`;
const arrowRight = `<svg class="ea-cta-arrow ea-cta-arrow-out" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg><svg class="ea-cta-arrow ea-cta-arrow-in" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>`;

/** The ink button: outlined pill with an orange arrow disc that floods with ink on hover. */
const inkButton = (label: string, href: string, diagonal = true): string =>
  `<a class="ea-cta${diagonal ? " ea-cta-diagonal" : ""}" href="${esc(href)}"><span class="ea-cta-label">${esc(label)}</span><span aria-hidden="true" class="ea-cta-mark">${diagonal ? arrowUpRight : arrowRight}</span></a>`;

/** One name line, split into letters that rise inside their masks on load. */
const maskedWord = (text: string, delay: number, fromAbove: boolean): string => {
  const letters = [...text];
  const n = letters.length;
  return `<span class="inline-block" style="white-space:nowrap" aria-hidden="true">${letters.map((ch, i) => {
    const order = fromAbove ? n - 1 - i : i;
    const d = (delay + order * 0.055).toFixed(3);
    return `<span class="ea-letter-mask inline-block"><span class="ea-letter${fromAbove ? " ea-letter--above" : ""}" style="--ea-letter-delay:${d}s">${esc(ch === " " ? "\u00a0" : ch)}</span></span>`;
  }).join("")}</span>`;
};

/** Truncate to at most n chars, cutting back to the last space so words stay whole. */
export const truncWords = (s: string, n: number): string => {
  if (s.length <= n) return s;
  const cut = s.slice(0, n);
  const sp = cut.lastIndexOf(" ");
  return `${sp >= 10 ? cut.slice(0, sp) : cut}…`;
};

/**
 * The nav. `staticNav` is for pages with no entrance JS (case studies): the
 * rise classes stay off so the nav is visible without ea-started.
 */
const navHtml = (p: PortfolioData, homeHref: string, contactHref: string, staticNav = false): string => {
  const hidden = new Set(p.hidden);
  const show = (id: string): boolean => !hidden.has(id as never);
  const ctaHref = p.contact.showEmail && p.contact.email ? `mailto:${esc(p.contact.email)}` : contactHref;
  const avail = p.availability.trim();
  // The availability detail usually starts with "Available" itself, so a leading "Available ·" label repeats the word and the note truncates mid-phrase. Drop the label when the detail already says it, and truncate at a word boundary that fits the note's width.
  const status = p.availability
    ? `<p class="ea-nav-status${staticNav ? "" : " ea-rise"}"${staticNav ? "" : ` style="--ea-delay:.5s"`}><span aria-hidden="true" class="ea-nav-status-dot"></span>${/^available\b/i.test(avail) ? "" : `Available <span aria-hidden="true" class="text-ea-accent-deep">·</span> `}<span class="ea-nav-status-note text-ea-ink">${esc(truncWords(avail, 30))}</span></p>`
    : "";
  const link = (label: string, href: string, delay: number): string =>
    `<li class="${staticNav ? "" : "ea-rise"}"${staticNav ? "" : ` style="--ea-delay:${delay}s"`}><a class="ea-nav-link" href="${esc(href)}"><span class="ea-roll"><span>${esc(label)}</span><span aria-hidden="true">${esc(label)}</span></span></a></li>`;
  const left: string[] = [];
  if (show("projects") && p.projects.length) left.push(link("Projects", `${homeHref}#projects`, 0.15));
  if (show("about") && p.bio) left.push(link("About", `${homeHref}#about`, 0.25));
  const right: string[] = [];
  if (show("experience") && p.experience.length) right.push(link("Experience", `${homeHref}#experience`, 0.15));
  if (show("contact")) right.push(link("Contact", `${homeHref}#contact`, 0.25));
  return `<header class="ea-wrap"><nav class="ea-nav" aria-label="Main">
<a href="${esc(homeHref)}" class="ea-nav-logo font-ea-display text-ea-accent"><span class="${staticNav ? "" : "ea-rise"}"${staticNav ? "" : ` style="--ea-delay:0s;display:block"`}>${esc(initials(p.name))}</span></a>
${status}
<ul class="ea-nav-left">${left.join("")}</ul>
<ul class="ea-nav-right">${right.join("")}</ul>
<div class="ea-nav-cta${staticNav ? "" : " ea-rise"}"${staticNav ? "" : ` style="--ea-delay:.3s"`}>${inkButton(p.ctaText || "Get in touch", ctaHref)}</div>
</nav></header>`;
};

const footerHtml = (p: PortfolioData, homeHref: string): string => {
  const links = visibleContactLinks(p);
  return `<footer class="el-foot"><div class="el-foot-in"><span>© ${new Date().getFullYear()} ${esc(p.name)}</span><span class="spacer"></span>${links.map((l) => `<a href="${esc(safeUrl(l.url) || homeHref)}">${esc(l.label)}</a>`).join("")}</div>
<div class="el-foot-word-wrap" aria-hidden="true"><span class="el-foot-word">${esc(p.name)}</span></div>
${p.location ? `<div class="el-foot-base">Based in ${esc(p.location)}</div>` : ""}</footer>`;
};

/** Ink splash intro: the name traced in outline, flooded with light, then the ink opens. Exported site only. */
const splashHtml = (p: PortfolioData, roles: string[]): string => {
  const { first, last } = splitName(p.name || "Portfolio");
  const fit = estimateNameFit(first, last);
  // Splash type is set in a 1000-unit viewBox; shrink long names to fit (JS refines after measuring).
  const firstSize = Math.round(300 * fit);
  const lastSize = Math.round(196 * fit);
  return `<div class="ea-splash" id="ea-splash" role="button" tabindex="0" aria-label="Skip intro">
<div class="ea-splash-top"><p class="ea-splash-roles">${roles.map((r, i) => `${i > 0 ? `<span class="sep text-ea-accent-deep" aria-hidden="true">/</span>` : ""}<span>${esc(r)}</span>`).join("")}</p></div>
<div class="ea-splash-stage"><svg viewBox="0 23 1000 414" class="ea-splash-name" aria-hidden="true">
<defs>
<clipPath id="ea-splash-wipe"><rect class="ea-splash-wipe" x="0" y="0" width="1000" height="440"/></clipPath>
<clipPath id="ea-splash-flood"><circle class="ea-splash-flood" cx="0" cy="230" r="70"/></clipPath>
</defs>
<g clip-path="url(#ea-splash-wipe)" filter="url(#ea-ink-outline)" text-anchor="middle">
<text x="500" y="255" font-size="${firstSize}" letter-spacing="0.02em" fill="var(--color-ea-accent)">${esc(first.toUpperCase())}</text>
<text x="500" y="424" font-size="${lastSize}" letter-spacing="0.02em" fill="var(--color-ea-page)">${esc(last.toUpperCase())}</text>
</g>
<g clip-path="url(#ea-splash-flood)" text-anchor="middle">
<text x="500" y="255" font-size="${firstSize}" letter-spacing="0.02em" fill="var(--color-ea-accent)">${esc(first.toUpperCase())}</text>
<text x="500" y="424" font-size="${lastSize}" letter-spacing="0.02em" fill="var(--color-ea-page)">${esc(last.toUpperCase())}</text>
</g>
</svg></div>
</div>`;
};

const introHtml = (p: PortfolioData, roles: string[]): string => {
  const lines = breakHeadlineLines(p.headline);
  const rolesHtml = roles.length
    ? `<p class="ea-intro-roles text-ea-ink ea-rise" style="--ea-delay:.8s">${roles.map((r, i) => `${i > 0 ? `<span aria-hidden="true" class="text-ea-accent-deep">/</span>` : ""}<span>${esc(r)}</span>`).join("")}</p>`
    : "";
  const headlineHtml = lines.length
    ? `<p class="ea-intro-headline text-ea-ink">${lines.map((l, i) => `<span class="ea-rise" style="--ea-delay:${(0.9 + i * 0.09).toFixed(2)}s;display:block">${esc(l)}</span>`).join("")}</p>`
    : "";
  return `<div class="ea-intro">${rolesHtml}${headlineHtml}<hr class="ea-intro-rule bg-ea-accent">${p.bio ? `<p class="ea-intro-description text-ea-muted ea-rise" style="--ea-delay:1.35s">${esc(p.bio)}</p>` : ""}</div>`;
};

const padHtml = (p: PortfolioData): string => {
  const text = p.availability || p.ctaText;
  if (!text) return "";
  const date = tomorrowLabel();
  return `<section class="ea-pad" aria-label="A note to tomorrow">
<p class="sr-only">Dear tomorrow, ${esc(text)}</p>
<div class="ea-pad-inner" aria-hidden="true">
<div class="ea-letter-sheet" data-ea-sheet>
<p class="ea-letter-eyebrow">A note to tomorrow</p>
<span class="ea-letter-stamp" data-ea-stamp>For tomorrow</span>
<p class="ea-letter-greeting">Dear tomorrow,</p>
<p class="ea-letter-field ea-letter-read" data-ea-field>${esc(text)}</p>
<p class="ea-letter-meta">Letter 01 / 01</p>
</div>
<div class="ea-letter-envelope-view" data-ea-envelope hidden>
<p class="ea-letter-eyebrow">Sealed for tomorrow · ${esc(date)}</p>
<span class="ea-envelope">
<span class="ea-envelope-letter"></span>
<span class="ea-envelope-side ea-envelope-left"></span>
<span class="ea-envelope-side ea-envelope-right"></span>
<span class="ea-envelope-bottom"></span>
<span class="ea-envelope-flap"><span class="ea-envelope-flap-shape"></span></span>
<span class="ea-wax-seal font-ea-display">${esc(initials(p.name))}</span>
<span class="ea-postmark"><span>Tomorrow</span><span class="ea-postmark-date">${esc(date)}</span></span>
</span>
</div>
</div>
</section>`;
};

/**
 * Cover-title fit: the title is set at 9.6cqh, the cover's text column is
 * ~42.6cqh wide (0.72 aspect × 74cqh height, minus 20% padding), so the
 * longest line's em width at 9.6cqh must fit 42.6cqh. Returns 1 for short
 * titles, smaller for long ones (e.g. "DASHBOARD" → 0.67).
 */
export const coverFit = (lines: string[]): number => {
  const widest = Math.max(0, ...lines.map((l) => estTextWidthEm(l)));
  if (widest <= 0) return 1;
  return Math.min(1, 42.6 / (widest * 9.6));
};

const bookSlotHtml = (p: PortfolioData, pr: PortfolioProject, index: number): string => {
  const colors = COVER_COLORS[index % COVER_COLORS.length]!;
  const lines = breakCoverLines(pr.title);
  const fit = coverFit(lines);
  const text = pr.summary || pr.problem || "Case study";
  const topics = pr.stack.slice(0, 3).join(" / ") || "Project";
  const label = index === 0 ? "Featured project" : `More from ${p.name.split(" ")[0] ?? p.name}`;
  return `<span class="ea-book-slot${index === 0 ? " is-active" : ""}" data-href="projects/${slugify(pr.title)}.html" data-title="${esc(pr.title)}" data-label="${esc(label)}" data-topics="${esc(topics)}">
<span class="ea-book-3d" style="--ea-cover:${colors.cover};--ea-cover-type:${colors.type};--ea-spine:${colors.spine}">
<span class="ea-book-back"></span>
<span class="ea-book-edge"></span>
<span class="ea-book-spine"><span>${esc(pr.title)}</span></span>
<span class="ea-book-page"><span class="ea-book-page-text">${esc(text)}</span><span class="ea-book-folio">1</span></span>
<span class="ea-book-hinge"><span class="ea-book-cover">
<span class="ea-book-cover-front">${COVER_ARTS[colors.art]}<span class="ea-book-title font-ea-display" style="--ea-cover-fit:${fit.toFixed(3)}">${lines.map((l) => `<span style="display:block">${esc(l)}</span>`).join("")}</span><span class="ea-book-byline"><span>${esc(p.name)}</span></span></span>
<span class="ea-book-cover-inside"><span class="ea-book-page-chapter">Chapter one</span><span class="ea-book-inside-title font-ea-display">${esc(pr.title)}</span></span>
</span></span>
</span>
</span>`;
};

const bookHtml = (p: PortfolioData): string => {
  if (!p.projects.length) return "";
  const first = p.projects[0]!;
  return `<figure class="ea-book" id="projects">
<button type="button" class="ea-book-frame" data-ea-book aria-expanded="false" aria-label="Open ${esc(first.title)}">
<span aria-hidden="true" class="ea-book-stage"><span class="ea-book-shadow" data-ea-shadow></span>${p.projects.map((pr, i) => bookSlotHtml(p, pr, i)).join("")}</span>
</button>
<p class="sr-only" aria-live="polite" data-ea-book-live></p>
<figcaption class="ea-book-caption">
<span class="ea-book-label" data-ea-book-label>Featured project</span>
<span class="ea-book-topics" data-ea-book-topics>${esc(first.stack.slice(0, 3).join(" / ") || "Project")}</span>
<a class="ea-book-arrow" data-ea-book-arrow href="projects/${slugify(first.title)}.html" aria-label="Read the case study: ${esc(first.title)}"><span class="ea-cta-mark ea-cta-diagonal">${arrowUpRight}</span></a>
<a class="ea-book-read" data-ea-book-read href="projects/${slugify(first.title)}.html">Read the case study <span class="arr" aria-hidden="true">→</span></a>
</figcaption>
</figure>`;
};

const socialsHtml = (p: PortfolioData): string => {
  const links = visibleContactLinks(p);
  if (!links.length) return "";
  return `<ul class="ea-socials" aria-label="Social links">${links.map((l, i) => `${i > 0 ? `<li aria-hidden="true" class="text-ea-accent-deep ea-rise" style="--ea-delay:${(1.15 + i * 0.14).toFixed(2)}s">/</li>` : ""}<li class="ea-rise" style="--ea-delay:${(1.15 + i * 0.14).toFixed(2)}s"><a href="${esc(safeUrl(l.url) || "#")}" target="_blank" rel="noreferrer" class="ea-link">${esc(l.label)}</a></li>`).join("")}</ul>`;
};

const heroHtml = (p: PortfolioData, opts: RenderOpts): string => {
  const { first, last } = splitName(p.name || "Portfolio");
  const fit = estimateNameFit(first, last);
  const roles = rolesOf(p);
  const photo = p.photoKey ? opts.assets[p.photoKey] : undefined;
  const showSplash = opts.splash !== false;
  return `<section class="ea-hero${photo ? " ea-has-photo" : ""}" id="top" aria-label="${esc(`${first} ${last}`.trim())}" style="--ea-fit:${fit.toFixed(3)}">
<div class="ea-cursor" aria-hidden="true" data-ea-cursor><div class="ea-cursor-trail" data-ea-trail><div class="ea-cursor-ring"></div><div class="ea-cursor-disc">Click</div></div><div class="ea-cursor-dot" data-ea-dot></div></div>
${showSplash ? splashHtml(p, roles) : ""}
${navHtml(p, "index.html", "#contact")}
<div class="ea-wrap ea-stage"><div class="ea-canvas" data-ea-canvas>
<div class="ea-figure">
<div class="ea-layer ea-layer-name ea-layer-base">
<h1 class="ea-name font-ea-display">
<span class="sr-only">${esc(`${first} ${last}`.trim())}</span>
<span class="ea-name-first text-ea-accent" data-ea-name-first>${maskedWord(first, 0.1, false)}</span>
${last ? `<span class="ea-name-last text-ea-ink" data-ea-name-last>${maskedWord(last, 0.25, true)}</span>` : ""}
</h1>
</div>
<div aria-hidden="true" class="ea-layer ea-layer-name ea-layer-ink">
<div class="ea-name font-ea-display">
<span class="ea-name-first ea-ink-first" data-ea-name-first>${esc(first.toUpperCase())}</span>
${last ? `<span class="ea-name-last ea-ink-last" data-ea-name-last>${esc(last.toUpperCase())}</span>` : ""}
</div>
</div>
<div class="ea-layer ea-layer-portrait ea-layer-base">
${photo ? `<img class="ea-portrait" src="${esc(photo)}" alt="Photo of ${esc(p.name)}" width="1072" height="1336" fetchpriority="high" decoding="async" data-ea-portrait>` : ""}
</div>
</div>
${introHtml(p, roles)}
${padHtml(p)}
${bookHtml(p)}
${socialsHtml(p)}
</div></div>
</section>`;
};

const SECTION_NO: Record<string, string> = { about: "01", skills: "02", experience: "03", education: "04", services: "05", testimonials: "06", contact: "07" };

const sectionHtml = (p: PortfolioData, id: string): string => {
  const no = SECTION_NO[id] ?? "00";
  switch (id) {
    case "about": {
      if (!p.bio && !p.location) return "";
      return `<section class="el-section" id="about"><span class="el-eyebrow">${no} / About</span><h2 class="el-h2">About</h2><hr class="el-rule"><div class="el-paper">${p.bio ? `<p class="el-lede">${esc(p.bio)}</p>` : `<p class="el-lede">No bio yet.</p>`}${p.location ? `<p class="el-mono" style="margin-top:20px">Based in ${esc(p.location)}</p>` : ""}</div></section>`;
    }
    case "skills": {
      if (!p.skills.some((g) => g.skills.length)) return "";
      return `<section class="el-section" id="skills"><span class="el-eyebrow">${no} / Skills</span><h2 class="el-h2">What I use</h2><hr class="el-rule">${p.skills.filter((g) => g.skills.length).map((g) => `<div class="el-skill-group"><h3>${esc(g.name)}${g.level ? ` — ${esc(g.level)}` : ""}</h3><ul class="el-pills">${g.skills.map((s) => `<li>${esc(s)}</li>`).join("")}</ul></div>`).join("")}</section>`;
    }
    case "experience": {
      if (!p.experience.length) return "";
      return `<section class="el-section" id="experience"><span class="el-eyebrow">${no} / Experience</span><h2 class="el-h2">Experience</h2><hr class="el-rule"><ul class="el-timeline">${p.experience.map((e) => `<li><b>${esc(e.role)}</b> — ${esc(e.company)}<div class="el-dates">${esc(e.start)} – ${esc(e.end)}${e.location ? ` · ${esc(e.location)}` : ""}</div>${e.achievements.length ? `<ul>${e.achievements.map((a) => `<li>${esc(a)}</li>`).join("")}</ul>` : ""}</li>`).join("")}</ul></section>`;
    }
    case "education": {
      if (!p.education.length && !p.certificates.length) return "";
      return `<section class="el-section" id="education"><span class="el-eyebrow">${no} / Education</span><h2 class="el-h2">Education &amp; certificates</h2><hr class="el-rule"><ul class="el-edu">${p.education.map((e) => `<li><b>${esc(e.degree)}</b> — ${esc(e.school)}<div class="el-mono" style="margin-top:6px">${esc(e.start)} – ${esc(e.end)}</div>${e.details ? `<p style="margin:8px 0 0">${esc(e.details)}</p>` : ""}</li>`).join("")}${p.certificates.map((c) => `<li><b>${esc(c.name)}</b><div class="el-mono" style="margin-top:6px">${esc(c.issuer)}${c.year ? `, ${esc(c.year)}` : ""}</div></li>`).join("")}</ul>${p.languages.length ? `<p style="margin-top:28px"><span class="el-mono">Languages — </span>${p.languages.map((l) => `${esc(l.name)}${l.level ? ` (${esc(l.level)})` : ""}`).join(", ")}</p>` : ""}</section>`;
    }
    case "services": {
      if (!p.services.length) return "";
      return `<section class="el-section" id="services"><span class="el-eyebrow">${no} / Services</span><h2 class="el-h2">What I do</h2><hr class="el-rule"><ul class="el-services">${p.services.map((s) => `<li>${esc(s)}</li>`).join("")}</ul></section>`;
    }
    case "testimonials": {
      if (!p.testimonials.length) return "";
      return `<section class="el-section" id="testimonials"><span class="el-eyebrow">${no} / Testimonials</span><h2 class="el-h2">Kind words</h2><hr class="el-rule"><div class="el-quotes">${p.testimonials.map((t) => `<blockquote class="el-quote"><span class="mark" aria-hidden="true">“</span><p>${esc(t.quote)}</p><footer>— ${esc(t.name)}, ${esc(t.role)}</footer></blockquote>`).join("")}</div></section>`;
    }
    case "contact": {
      const links = visibleContactLinks(p);
      const cta = p.ctaText || "Get in touch";
      const words = cta.trim().split(/\s+/);
      const head = words.length > 1 ? `${esc(words.slice(0, -1).join(" "))} <em>${esc(words[words.length - 1] ?? "")}</em>` : esc(cta);
      const href = p.contact.showEmail && p.contact.email ? `mailto:${p.contact.email}` : links[0] ? safeUrl(links[0].url) || "#contact" : "#contact";
      return `<section class="el-section el-contact" id="contact"><span class="el-eyebrow">${no} / Contact</span><p class="el-big">${head}</p>${p.availability ? `<p class="el-lede">${esc(p.availability)}</p>` : ""}<p style="margin-top:28px">${inkButton(cta, href, false)}</p>${links.length ? `<ul class="el-links">${links.map((l) => `<li><a href="${esc(safeUrl(l.url) || "#")}">${esc(l.label)}</a></li>`).join("")}</ul>` : ""}</section>`;
    }
    default:
      return "";
  }
};

/** One small inline script: splash, entrance, name fit, letter, book, cursor, spotlight. No user data inside — it reads the DOM. */
const eliasScript = `<script>(function(){"use strict";
var hero=document.querySelector(".ea-hero");if(!hero)return;
var reduced=window.matchMedia("(prefers-reduced-motion: reduce)").matches||/[?&]capture=1/.test(location.search);
var fine=window.matchMedia("(hover: hover) and (pointer: fine)").matches;
var canvas=hero.querySelector("[data-ea-canvas]");
var started=false;
/* --- name fit: shrink long names to the container (server already estimated) --- */
var fitLines=Array.prototype.slice.call(hero.querySelectorAll("[data-ea-name-first],[data-ea-name-last]")).slice(0,2);
function fitName(){
  if(!canvas)return;
  var cw=canvas.clientWidth;if(!cw)return;
  var fit=parseFloat(hero.style.getPropertyValue("--ea-fit")||"1")||1;
  for(var i=0;i<fitLines.length;i++){
    var w=fitLines[i].scrollWidth;
    if(w>cw*0.99)fit=Math.min(fit,fit*(cw*0.99)/w);
  }
  hero.style.setProperty("--ea-fit",String(Math.max(0.3,Math.min(1,fit))));
}
if(document.fonts&&document.fonts.ready)document.fonts.ready.then(fitName);
window.addEventListener("load",fitName);
var rzT=null;window.addEventListener("resize",function(){clearTimeout(rzT);rzT=setTimeout(fitName,150);});
/* --- letter to tomorrow --- */
var field=hero.querySelector("[data-ea-field]"),sheet=hero.querySelector("[data-ea-sheet]"),stamp=hero.querySelector("[data-ea-stamp]"),env=hero.querySelector("[data-ea-envelope]");
var full=field?field.textContent||"":"";
var onScreen=true;
if("IntersectionObserver" in window){new IntersectionObserver(function(es){onScreen=es[0].isIntersecting&&!document.hidden;},{threshold:0}).observe(hero);}
document.addEventListener("visibilitychange",function(){onScreen=!document.hidden;});
function startLetter(){
  if(!field)return;
  if(reduced){if(stamp)stamp.classList.add("is-ready");return;}
  var caret=document.createElement("span");caret.className="ea-letter-caret";
  var i=0,stage="typing";
  function showSheet(){
    if(env){env.hidden=true;env.classList.remove("is-visible");}
    if(sheet)sheet.hidden=false;
    if(stamp)stamp.classList.remove("is-ready","is-pressed");
    i=0;stage="typing";field.textContent="";field.appendChild(caret);step();
  }
  function step(){
    if(!started){setTimeout(step,200);return;}
    if(!onScreen){setTimeout(step,500);return;}
    if(stage==="typing"&&i<full.length){
      var prev=full.charAt(i-1);
      field.insertBefore(document.createTextNode(full.charAt(i)),caret);i++;
      setTimeout(step,75+(/[,.]/.test(prev)?360:0));
    }else if(stage==="typing"){
      stage="done";if(caret.parentNode)caret.parentNode.removeChild(caret);
      if(stamp)stamp.classList.add("is-ready");
      setTimeout(function(){stage="pressing";if(stamp)stamp.classList.add("is-pressed");setTimeout(seal,800);},1400);
    }
  }
  function seal(){
    if(sheet)sheet.hidden=true;
    if(env){env.hidden=false;void env.offsetWidth;env.classList.add("is-visible");}
    setTimeout(showSheet,4800);
  }
  if(env)env.addEventListener("click",showSheet);
  showSheet();
}
/* --- hardcover book carousel --- */
var figure=hero.querySelector(".ea-book");
function startBook(){
  if(!figure)return;
  var frame=figure.querySelector("[data-ea-book]");
  var slots=Array.prototype.slice.call(figure.querySelectorAll(".ea-book-slot"));
  var book3d=figure.querySelector(".ea-book-3d");
  var labelEl=figure.querySelector("[data-ea-book-label]"),topicsEl=figure.querySelector("[data-ea-book-topics]");
  var arrowEl=figure.querySelector("[data-ea-book-arrow]"),readEl=figure.querySelector("[data-ea-book-read]");
  var liveEl=figure.querySelector("[data-ea-book-live]");
  var index=0,open=false,hovered=false;
  function restTilt(nx,ny){
    if(!book3d)return;
    var ry=open?nx*3:-24+nx*14,rx=open?-ny*2:6-ny*7;
    book3d.style.transform="translateX("+(open?"50%":"0%")+") scale("+(open?1.2:1)+") rotateY("+ry.toFixed(1)+"deg) rotateX("+rx.toFixed(1)+"deg)";
  }
  restTilt(0,0);
  function caption(i){
    var slot=slots[i];if(!slot)return;
    var href=slot.getAttribute("data-href")||"#";
    if(arrowEl)arrowEl.href=href;
    if(readEl)readEl.href=href;
    if(labelEl)labelEl.textContent=slot.getAttribute("data-label")||"";
    if(topicsEl)topicsEl.textContent=slot.getAttribute("data-topics")||"Project";
    if(liveEl)liveEl.textContent=open?slot.getAttribute("data-title")||"":"";
  }
  function goTo(next){
    if(next===index||!slots.length)return;
    var prev=slots[index];
    index=(next+slots.length)%slots.length;
    var cur=slots[index];
    if(prev){prev.classList.remove("is-active");prev.classList.add("is-leaving");
      setTimeout(function(){prev.classList.remove("is-leaving");},950);}
    if(cur){cur.classList.add("is-active");}
    caption(index);
  }
  var cycleT=null;
  function cycle(){
    clearTimeout(cycleT);
    if(reduced)return;
    cycleT=setTimeout(function(){if(started&&onScreen&&!hovered&&!open)goTo(index+1);cycle();},3000);
  }
  function closeBook(advance){
    open=false;figure.classList.remove("is-open");
    if(frame)frame.setAttribute("aria-expanded","false");
    restTilt(0,0);
    if(liveEl)liveEl.textContent="";
    if(advance)setTimeout(function(){goTo(index+1);},650);
    cycle();
  }
  frame.addEventListener("click",function(){
    if(!open){open=true;figure.classList.add("is-open");frame.setAttribute("aria-expanded","true");restTilt(0,0);caption(index);}
    else closeBook(true);
  });
  frame.addEventListener("pointerenter",function(){hovered=true;});
  frame.addEventListener("pointerleave",function(){hovered=false;restTilt(0,0);});
  frame.addEventListener("pointermove",function(e){
    if(!fine||reduced)return;
    var r=frame.getBoundingClientRect();
    restTilt(((e.clientX-r.left)/r.width)*2-1,((e.clientY-r.top)/r.height)*2-1);
  });
  window.addEventListener("keydown",function(e){if(e.key==="Escape"&&open)closeBook(false);});
  caption(0);cycle();
}
/* --- ink cursor + spotlight + depth (fine pointer, no reduced motion) --- */
function startCursor(){
  if(!fine||reduced||!canvas)return;
  hero.classList.add("ea-has-cursor");
  var cursor=hero.querySelector("[data-ea-cursor]");
  var dot=hero.querySelector("[data-ea-dot]"),trail=hero.querySelector("[data-ea-trail]");
  var tx=0,ty=0,cx=0,cy=0,dx=0,dy=0,inside=false,raf=null;
  var spotR=0,spotTx=0,spotTy=0,spotX=0,spotY=0,spotOn=false;
  var comp=function(){return window.matchMedia("(min-width:1024px) and (min-aspect-ratio:5/4)").matches;};
  function loop(){
    cx+=(tx-cx)*0.2;cy+=(ty-cy)*0.2;dx+=(tx-dx)*0.08;dy+=(ty-dy)*0.08;
    spotX+=(spotTx-spotX)*0.18;spotY+=(spotTy-spotY)*0.18;
    var targetR=spotOn?145:0;spotR+=(targetR-spotR)*0.12;
    if(dot)dot.style.transform="translate("+cx.toFixed(1)+"px,"+cy.toFixed(1)+"px)";
    if(trail)trail.style.transform="translate("+dx.toFixed(1)+"px,"+dy.toFixed(1)+"px)";
    var firsts=hero.querySelectorAll("[data-ea-name-first],[data-ea-name-last]");
    for(var i=0;i<firsts.length;i++){var el=firsts[i];var m=el.hasAttribute("data-ea-name-last")?-9:-6;el.style.transform="translate("+(dx*0.02*m).toFixed(1)+"px,"+(dy*0.01*m*0.4).toFixed(1)+"px)";}
    var portrait=hero.querySelector("[data-ea-portrait]");
    if(portrait)portrait.style.transform="translateX("+(dx*0.028).toFixed(1)+"px)";
    if(comp()){
      canvas.style.setProperty("--ea-spot-x",spotX.toFixed(1)+"px");
      canvas.style.setProperty("--ea-spot-y",spotY.toFixed(1)+"px");
      canvas.style.setProperty("--ea-spot-r",spotR.toFixed(1)+"px");
      canvas.classList.toggle("ea-spot-on",spotR>1);
    }
    if(inside||Math.abs(spotR-targetR)>0.5||Math.abs(tx-cx)>0.5)raf=requestAnimationFrame(loop);
    else raf=null;
  }
  function kick(){if(!raf)raf=requestAnimationFrame(loop);}
  hero.addEventListener("pointermove",function(e){
    var rect=hero.getBoundingClientRect();
    tx=e.clientX-rect.left;ty=e.clientY-rect.top;
    if(cursor)cursor.classList.add("is-on");
    var mode=e.target.closest? (e.target.closest("[data-ea-book]")?"read":e.target.closest("a,button")?"link":"dot"):"dot";
    if(cursor){cursor.classList.toggle("is-link",mode==="link");cursor.classList.toggle("is-read",mode==="read");}
    if(comp()&&canvas){
      var cr=canvas.getBoundingClientRect();
      spotTx=e.clientX-cr.left;spotTy=e.clientY-cr.top;
      if(spotR<1){spotX=spotTx;spotY=spotTy;}
      spotOn=true;
    }
    if(!inside){inside=true;}
    kick();
  },{passive:true});
  hero.addEventListener("pointerleave",function(){
    inside=false;spotOn=false;
    if(cursor)cursor.classList.remove("is-on");
    kick();
  });
}
/* --- start: splash (export only) then entrance --- */
function start(){
  if(started)return;started=true;
  /* ea-started goes on <html>: the entrance CSS gates on .ea-js.ea-started
     (the head script puts ea-js on <html>). Putting it on the hero instead
     meant the animations never fired and the hero stayed invisible. */
  document.documentElement.classList.add("ea-started");
  fitName();startLetter();startBook();startCursor();
}
var splash=document.getElementById("ea-splash");
var seen=false;
try{seen=!!(window.sessionStorage&&sessionStorage.getItem("elias-splash"));}catch(e){/* file:// origins can throw */}
if(reduced||!splash){if(splash)splash.remove();start();}
else if(seen){splash.remove();start();}
else{
  var opened=false;
  var prevOverflow=document.documentElement.style.overflow;
  document.documentElement.style.overflow="hidden";
  function open(){
    if(opened)return;opened=true;
    window.removeEventListener("keydown",onKey);
    try{sessionStorage.setItem("elias-splash","1");}catch(e){}
    var r0=0,r1=Math.hypot(window.innerWidth,window.innerHeight)/2+24,t0=null;
    function anim(t){
      if(!t0)t0=t;var k=Math.min(1,(t-t0)/850);var e=k<0.5?4*k*k*k:1-Math.pow(-2*k+2,3)/2;
      var r=r0+(r1-r0)*e;
      splash.style.maskImage="radial-gradient(circle "+r.toFixed(1)+"px at 50% 50%, transparent "+Math.max(0,r-1).toFixed(1)+"px, #000 "+r.toFixed(1)+"px)";
      splash.style.webkitMaskImage=splash.style.maskImage;
      if(k<1)requestAnimationFrame(anim);
      else{document.documentElement.style.overflow=prevOverflow;splash.remove();start();}
    }
    requestAnimationFrame(anim);
  }
  splash.addEventListener("pointerdown",open);
  splash.addEventListener("keydown",function(e){if(e.key==="Enter"||e.key===" "){e.preventDefault();open();}});
  window.addEventListener("keydown",onKey);
  function onKey(){window.removeEventListener("keydown",onKey);open();}
  var done=false;
  /* shrink splash type that would overflow its 1000-unit viewBox */
  if(document.fonts&&document.fonts.ready)document.fonts.ready.then(function(){
    var texts=splash.querySelectorAll("text");
    for(var i=0;i<texts.length;i++){var el=texts[i];try{var len=el.getComputedTextLength();if(len>920){var fs=parseFloat(el.getAttribute("font-size")||"300");el.setAttribute("font-size",String(Math.max(60,Math.floor(fs*920/len))));}}catch(e){}}
  });
  Promise.race([document.fonts?document.fonts.ready:Promise.resolve(),new Promise(function(res){setTimeout(res,1200);})]).then(function(){
    if(done)return;done=true;
    splash.classList.add("is-tracing");
    setTimeout(open,1400);
  });
}
})();</script>`;

export const renderEliasHtml = (p: PortfolioData, opts: RenderOpts): string => {
  const name = p.name || "Portfolio";
  const description = p.bio ? p.bio.slice(0, 160) : `${name} — personal portfolio.`;
  const sections = visiblePortfolioSections(p).filter((id) => id !== "projects");
  return `<!doctype html><html lang="en"><head>${headHtml(p, opts, { title: `${name} — Portfolio`, description, path: "/" })}</head><body>
${inkFiltersSvg}
${heroHtml(p, opts)}
<main class="el-main">${sections.map((id) => sectionHtml(p, id)).join("")}</main>
${footerHtml(p, "index.html")}
${eliasScript}
</body></html>`;
};

export const renderEliasCaseStudyHtml = (p: PortfolioData, pr: PortfolioProject, opts: RenderOpts): string => {
  const description = (pr.summary || pr.problem || `${pr.title} — case study.`).slice(0, 160);
  const cover = pr.coverKey ? opts.assets[pr.coverKey] : undefined;
  const screenshots = pr.screenshotKeys.map((k) => opts.assets[k]).filter((u): u is string => Boolean(u));
  const others = p.projects.filter((x) => x.id !== pr.id).slice(0, 3);
  const links = visibleContactLinks(p);
  return `<!doctype html><html lang="en"><head>${headHtml(p, opts, { title: `${pr.title} — ${p.name}`, description, path: `/projects/${slugify(pr.title)}.html`, image: cover })}</head><body>
${navHtml(p, "../index.html", "../index.html#contact", true)}
<main><article class="el-article">
<p class="el-crumbs"><a href="../index.html">Portfolio</a> / <a href="../index.html#projects">Projects</a> / ${esc(pr.title)}</p>
<span class="el-eyebrow">Case study</span><h1>${esc(pr.title)}</h1>
<p class="el-lede">${esc(pr.summary || pr.problem || "")}</p>
${pr.stack.length ? `<ul class="el-pills" style="margin-top:24px">${pr.stack.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>` : ""}
${pr.liveUrl || pr.repoUrl ? `<p style="margin-top:28px;display:flex;flex-wrap:wrap;gap:12px">${pr.liveUrl ? inkButton("Live site", safeUrl(pr.liveUrl), true) : ""}${pr.repoUrl ? inkButton("Source code", safeUrl(pr.repoUrl), true) : ""}</p>` : ""}
${cover ? `<figure><img src="${esc(cover)}" alt="Cover image for ${esc(pr.title)}"><figcaption>${esc(pr.title)}</figcaption></figure>` : ""}
${pr.problem ? `<h2>Problem</h2><p>${highlightMetric(pr.problem)}</p>` : ""}
${pr.built ? `<h2>What I built</h2><p>${highlightMetric(pr.built)}</p>` : ""}
${pr.result ? `<h2>Result</h2><p>${highlightMetric(pr.result)}</p>` : ""}
${screenshots.map((u, i) => `<figure><img src="${esc(u)}" alt="Screenshot ${i + 1} of ${esc(pr.title)}" loading="lazy"></figure>`).join("")}
${others.length ? `<section class="el-more"><span class="el-eyebrow">More projects</span><ul>${others.map((o) => `<li><a href="${esc(slugify(o.title))}.html">${esc(o.title)}</a><span class="el-mono">${esc(o.stack.slice(0, 3).join(" / ") || "Case study")}</span></li>`).join("")}</ul></section>` : ""}
<div class="el-cta-box"><h2>Like what you see?</h2><p>${esc(p.ctaText || "Get in touch")} — ${esc(p.availability || "available for new projects.")}</p><p style="margin-top:20px;display:flex;flex-wrap:wrap;gap:12px">${links.map((l) => inkButton(l.label, safeUrl(l.url) || "../index.html", true)).join("")}</p></div>
</article></main>
${footerHtml(p, "../index.html")}
</body></html>`;
};
