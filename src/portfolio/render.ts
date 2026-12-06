import type { PortfolioData, PortfolioProject, PortfolioTheme } from "./types";
import { renderEliasCaseStudyHtml, renderEliasHtml } from "./render-elias";
import { renderDarkStudioCaseStudyHtml, renderDarkStudioHtml } from "./render-dark-studio";
import { renderBentoCaseStudyHtml, renderBentoHtml } from "./render-bento";

/**
 * Template 1: "Blog, light".
 *
 * Recreates Abrar's blog design (repo AbrarShuvo/blog) in a white/light colour
 * scheme: Plus Jakarta Sans, hairline cards with 24px radii, flat pill
 * buttons, "/ SECTION" slash labels, the 6-column bento grid, the sticky
 * header, the dark footer with the giant cropped wordmark, the rise entrance
 * animation, and the lemon CTA card. Accent defaults to the blog's real
 * violet (#5b29fe); the portfolio theme accent swaps the violet slots only.
 *
 * The same renderer produces the live-preview HTML (asset URLs are object
 * URLs / app font paths) and the exported static site (asset URLs are
 * relative file paths inside the ZIP). Nothing here fetches anything.
 */

export type AssetMap = Record<string, string>;

export type RenderOpts = {
  /** Base path for font files, e.g. "fonts" in the ZIP or "/fonts" in the app. */
  fontBase: string;
  /** key (photoKey / coverKey / screenshotKey) -> URL or relative path. */
  assets: AssetMap;
  /** Canonical origin for meta/JSON-LD, e.g. "https://username.github.io/portfolio". Empty = relative. */
  siteUrl?: string;
  /** Ink-splash intro on the home page (Template 2). The editor preview passes false; the exported site leaves it on. Defaults to true. */
  splash?: boolean;
};

export const esc = (s: string): string =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

export const slugify = (s: string): string =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60) || "project";

export const initials = (name: string): string => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "P";
  if (parts.length === 1) return (parts[0] ?? "P").slice(0, 2).toUpperCase();
  return `${(parts[0] ?? "P")[0] ?? "P"}${(parts[parts.length - 1] ?? "P")[0] ?? "P"}`.toUpperCase();
};

export const safeUrl = (url: string): string => {
  const u = url.trim();
  if (/^https?:\/\//i.test(u)) return u;
  if (/^mailto:/i.test(u)) return u;
  return "";
};

/** Favicon: initials on the accent colour, as an SVG data URI. */
export const faviconDataUri = (name: string, accent: string): string => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><rect width="64" height="64" rx="14" fill="${esc(accent)}"/><text x="32" y="42" font-family="Arial,sans-serif" font-size="28" font-weight="800" fill="#fff" text-anchor="middle">${esc(initials(name))}</text></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
};

const FONT_FILES: Record<PortfolioTheme["fonts"], { family: string; files: { file: string; weight: string; style?: string; family?: string }[]; body: string; display: string; mono?: string }> = {
  blog: {
    family: "Plus Jakarta Sans",
    files: [{ file: "plus-jakarta-sans-var.woff2", weight: "200 800" }],
    body: `"Plus Jakarta Sans", system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif`,
    display: `"Plus Jakarta Sans", system-ui, sans-serif`,
  },
  coach: {
    family: "Instrument Sans",
    files: [
      { file: "instrument-sans-latin-400-normal.woff2", weight: "400" },
      { file: "instrument-sans-latin-700-normal.woff2", weight: "700" },
      { file: "fraunces-latin-600-normal.woff2", weight: "600" },
    ],
    body: `"Instrument Sans", system-ui, sans-serif`,
    display: `"Fraunces", Georgia, serif`,
  },
  mono: {
    family: "JetBrains Mono",
    files: [{ file: "jetbrains-mono-latin-wght-normal.woff2", weight: "100 800" }],
    body: `"JetBrains Mono", ui-monospace, monospace`,
    display: `"JetBrains Mono", ui-monospace, monospace`,
  },
  // Template 2 ("Elias — Editorial"): three families — Inter 900 for the giant
  // display name, Figtree 300-600 for body, IBM Plex Mono for labels. The
  // template forces these; theme.accent/mode are ignored by its renderer.
  elias: {
    family: "Inter",
    files: [
      { file: "inter-latin-900-normal.woff2", weight: "900", family: "Inter" },
      { file: "figtree-latin-wght-normal.woff2", weight: "300 600", family: "Figtree" },
      { file: "ibm-plex-mono-latin-400-normal.woff2", weight: "400", family: "IBM Plex Mono" },
    ],
    body: `"Figtree", ui-sans-serif, system-ui, sans-serif`,
    display: `"Inter", ui-sans-serif, system-ui, sans-serif`,
    mono: `"IBM Plex Mono", ui-monospace, "Courier New", monospace`,
  },
};

export const fontFilesFor = (fonts: PortfolioTheme["fonts"]): string[] => FONT_FILES[fonts].files.map((f) => f.file);

/** @font-face rules for a font set. Shared by Template 1 and Template 2. */
export const fontFaces = (fonts: PortfolioTheme["fonts"], fontBase: string): string =>
  FONT_FILES[fonts].files
    .map(
      (f) =>
        `@font-face{font-family:"${f.family ?? FONT_FILES[fonts].family}";src:url("${fontBase}/${f.file}") format("woff2");font-weight:${f.weight};font-style:normal;font-display:swap}`,
    )
    .join("\n");

/** The blog's stylesheet, parameterised by theme. Light is the template default; dark follows the blog's dark tokens. */
export const portfolioCss = (theme: PortfolioTheme, fontBase: string): string => {
  const fonts = FONT_FILES[theme.fonts];
  const accent = theme.accent;
  const deep = theme.mode === "light" ? shade(accent, -18) : shade(accent, 18);
  const faces = fontFaces(theme.fonts, fontBase);
  const light = theme.mode === "light";
  const vars = light
    ? `--bg:#fdfdfc;--ink:#090909;--body:#1b1b1b;--muted:#6e6e6e;--hairline:#e5e5e5;--card:#ffffff;--lavender:#f3eef5;--grey-band:#f0f0f0;--dark:#141414;--dark-muted:#a6a6a6;--lemon:#fff84b;--orange:#ff531a;--link:${accent};--link-hover:${deep};--code-bg:#141414;--code-ink:#f0ecf8;`
    : `--bg:#141414;--ink:#fefefe;--body:#e8e8e8;--muted:#a6a6a6;--hairline:#2a2a2a;--card:#1e1e1e;--lavender:#221c2e;--grey-band:#1e1e1e;--dark:#0f0f0f;--dark-muted:#a6a6a6;--lemon:#fff84b;--orange:#ff531a;--link:${lighten(accent)};--link-hover:#c3b0ff;--code-bg:#0f0f0f;--code-ink:#f0ecf8;`;
  return `${faces}
:root{${vars}--violet:${accent};--violet-deep:${deep};--violet-soft:#a78bff;--font:${fonts.body};--font-display:${fonts.display}}
*{box-sizing:border-box}html{-webkit-text-size-adjust:100%}
body{margin:0;overflow-x:hidden;background:var(--bg);color:var(--body);font-family:var(--font);font-size:17px;line-height:1.65}
.rise{animation:rise .7s cubic-bezier(.2,.7,.3,1) both;animation-delay:var(--d,0s)}
@keyframes rise{from{opacity:0;transform:translateY(18px)}to{opacity:1;transform:translateY(0)}}
main{max-width:1200px;margin:0 auto;padding:2rem 1.25rem 4rem}
a{color:var(--link);text-underline-offset:2px}a:hover{color:var(--link-hover)}
:focus-visible{outline:3px solid var(--violet);outline-offset:2px;border-radius:4px}
h1,h2,h3{color:var(--ink);line-height:1.15;letter-spacing:-.02em;font-family:var(--font-display)}
h1{font-size:clamp(2.1rem,5vw,3.2rem);font-weight:800}
h2{font-size:1.5rem;margin-top:2.5rem;font-weight:700}
h3{font-size:1.2rem;font-weight:700}
img,svg,video{max-width:100%;height:auto}
hr{border:0;border-top:1px solid var(--hairline);margin:2.5rem 0}
.muted{color:var(--muted)}.small{font-size:.9rem}.narrow{max-width:68ch;margin-left:auto;margin-right:auto}
.eyebrow{display:inline-block;font-size:.8rem;font-weight:600;letter-spacing:.15em;text-transform:uppercase;color:var(--muted)}
.eyebrow::before{content:"/ ";color:var(--violet)}
.hero-accent{color:var(--violet)}
.btn{display:inline-flex;align-items:center;gap:.4rem;padding:.7rem 1.35rem;border-radius:999px;font-weight:600;font-size:.95rem;text-decoration:none;border:1px solid transparent;transition:transform .2s ease,filter .2s ease,background .2s ease,border-color .2s ease}
.btn:hover{transform:translateY(-2px)}
.btn-violet{background:var(--violet);color:#fff}.btn-violet:hover{color:#fff;filter:brightness(1.12)}
.btn-dark{background:var(--ink);color:var(--bg)}.btn-dark:hover{color:var(--bg);filter:brightness(1.15)}
.btn-outline{background:var(--card);border-color:var(--hairline);color:var(--ink)}.btn-outline:hover{color:var(--ink);border-color:var(--violet)}
.btn-white{background:#fff;color:var(--violet)}.btn-white:hover{color:var(--violet-deep)}
.site-header{position:sticky;top:0;z-index:50;background:var(--bg);max-width:1200px;margin:0 auto;padding:1rem 1.25rem;display:flex;flex-wrap:wrap;align-items:center;gap:.5rem 1.5rem}
.site-header .brand{display:inline-flex;align-items:center;gap:.6rem;font-weight:800;font-size:1.1rem;letter-spacing:-.02em;color:var(--ink);text-decoration:none}
.brand-mark{display:inline-flex;align-items:center;justify-content:center;width:34px;height:34px;border-radius:10px;background:var(--violet);color:#fff;font-size:1.05rem;font-weight:800}
.site-header nav{display:flex;align-items:center;gap:.25rem;margin-left:auto}
.site-header nav a.nav-link{padding:.45rem .7rem;color:var(--ink);text-decoration:none;font-size:.95rem;font-weight:500;transition:color .2s ease}
.site-header nav a.nav-link:hover{color:var(--violet)}
.site-header nav .btn{padding:.5rem 1.1rem;font-size:.9rem;white-space:nowrap}.site-header nav .btn .cta-short{display:none}
.site-footer{background:var(--dark);color:var(--dark-muted);margin-top:2rem}
.foot-in{max-width:1200px;margin:0 auto;padding:2.5rem 1.25rem 0;display:flex;flex-wrap:wrap;align-items:center;gap:.75rem 1.5rem}
.foot-in a{color:#e8e8e8;text-decoration:none}.foot-in a:hover{color:#fff}.foot-in .spacer{flex:1}
.foot-word-wrap{max-width:1200px;margin:2rem auto 0;padding:0 1.25rem;overflow:hidden}
.foot-word{display:block;margin-bottom:-.16em;font-size:clamp(3.2rem,12.5vw,10.5rem);font-weight:800;letter-spacing:-.03em;line-height:.8;text-transform:uppercase;color:#202020;white-space:nowrap;user-select:none}
.bento{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:1rem}
.span-2{grid-column:span 2}.span-3{grid-column:span 3}.span-4{grid-column:span 4}.span-6{grid-column:span 6}
.section-label{margin:2.5rem 0 0}
.hero{padding:1.5rem 0 0}
.hero h1{margin:.75rem 0 0;font-size:clamp(2.6rem,6.5vw,4.4rem);line-height:1.02;letter-spacing:-.03em}
.hero-rule{margin:1.75rem 0}
.hero-row{display:flex;flex-wrap:wrap;align-items:flex-start;justify-content:space-between;gap:1.5rem 2rem}
.hero .lead{font-size:1.1rem;max-width:56ch;margin:0;color:var(--body)}
.hero-cta{display:flex;flex-wrap:wrap;align-items:center;gap:1rem;flex:none}
.hero-photo{width:120px;height:120px;border-radius:50%;object-fit:cover;border:1px solid var(--hairline);flex:none}
.stats{display:flex;flex-wrap:wrap;gap:2.5rem;margin-top:2.5rem;padding-top:1.5rem;border-top:1px solid var(--hairline)}
.stat .stat-no{display:block;font-size:.8rem;font-weight:600;letter-spacing:.15em;color:var(--violet)}
.stat b{display:block;font-size:2.5rem;font-weight:800;letter-spacing:-.03em;line-height:1.1;color:var(--ink)}
.stat span:last-child{font-size:.95rem;color:var(--muted)}
.card{background:var(--card);border:1px solid var(--hairline);border-radius:24px}
.post-card{position:relative;padding:1.5rem;display:flex;flex-direction:column;gap:.5rem;text-decoration:none;color:var(--ink);transition:transform .25s ease,border-color .25s ease}
a.post-card:hover{transform:translateY(-4px);border-color:var(--violet);color:var(--ink)}
.post-card h2,.post-card h3{margin:0;font-size:1.3rem}
.post-card.featured h2{font-size:clamp(1.5rem,3vw,1.9rem)}
.post-card p{margin:0}.post-card .desc{color:var(--muted)}
.post-card .read-more{margin-top:auto;padding-top:.75rem;font-weight:600;color:var(--link)}
.post-card .read-more .arr{display:inline-block;transition:transform .25s ease}
a.post-card:hover .read-more .arr{transform:translateX(4px)}
/* Cover-less project tile: the same 16/9 slot as a cover image, filled with a
   subtle dotted pattern in the template's violet tint — never a big number
   on a flat block. Decorative only (aria-hidden); no text sits on it. */
.card-pattern{width:100%;border-radius:16px;border:1px solid var(--hairline);margin-bottom:.5rem;aspect-ratio:16/9;background-color:var(--card);background-image:radial-gradient(var(--violet-soft) 1.2px,transparent 1.7px);background-size:16px 16px;background-position:center}
.post-card.featured{background:var(--lavender);border-color:transparent}
.post-card.featured:hover{border-color:var(--violet)}
.mini-card{padding:1.5rem;display:flex;flex-direction:column;gap:.6rem}
.mini-card h2{margin:0;font-size:1.2rem}.mini-card p{margin:0;color:var(--muted)}
.mini-card .btns{display:flex;flex-wrap:wrap;gap:.6rem;margin-top:.4rem}
.cta-card{background:var(--lemon);border-color:transparent}
.cta-card h2{color:#090909}.cta-card p{color:#1b1b1b}.cta-card .eyebrow{color:#1b1b1b}
.tags{display:flex;flex-wrap:wrap;gap:.5rem;list-style:none;padding:0;margin:0}
.tags a,.tags span{display:inline-block;padding:.3rem .8rem;background:var(--card);border:1px solid var(--hairline);border-radius:999px;font-size:.85rem;text-decoration:none;color:var(--ink);transition:transform .2s ease,border-color .2s ease}
.tags a:hover{transform:translateY(-2px);border-color:var(--violet);color:var(--ink)}
.article-hero{padding:1rem 0 2rem;margin-bottom:2rem;border-bottom:1px solid var(--hairline)}
.article-hero h1{margin:.5rem 0 .75rem;font-size:clamp(1.9rem,4.5vw,2.8rem)}
.article-hero .tags{margin-top:1rem}
.crumbs{font-size:.9rem;color:var(--muted);margin-bottom:1rem}
.crumbs a{color:var(--muted)}
.prose h2{position:relative}
.prose h2::after{content:"";display:block;width:56px;height:3px;margin-top:.5rem;border-radius:99px;background:var(--violet)}
.prose ul,.prose ol{padding-left:1.4rem}.prose li+li{margin-top:.35rem}
.prose img{border-radius:16px;border:1px solid var(--hairline)}
.prose figure{margin:1.5rem 0}.prose figcaption{font-size:.9rem;color:var(--muted);margin-top:.5rem}
.related{margin-top:3rem}.related>h2{margin:0 0 1rem}
.cta-box{padding:1.75rem;margin-top:3rem;background:var(--dark);color:#fff;border-radius:24px}
.cta-box p{margin:0}.cta-box a{color:#fff}.cta-box .btn-white{color:var(--violet)}
.cta-box .btns{display:flex;flex-wrap:wrap;gap:.6rem;margin-top:1.1rem}
.timeline{list-style:none;padding:0;margin:0;display:flex;flex-direction:column;gap:1.25rem}
.timeline li{border-left:3px solid var(--violet);padding-left:1rem}
.timeline b{color:var(--ink)}.timeline .muted{font-size:.9rem}
.timeline ul{list-style:disc;padding-left:1.2rem;margin:.5rem 0 0}
.timeline ul li{border-left:0;padding-left:0}
.skip{position:absolute;left:-999px;top:0;background:var(--ink);color:var(--bg);padding:.5rem 1rem;z-index:100}
.skip:focus{left:0;top:.5rem}
.metric{background:var(--lemon);color:#090909;border-radius:4px;padding:0 .25rem;font-weight:600}
.cover-img{width:100%;border-radius:16px;border:1px solid var(--hairline);margin-bottom:.5rem;aspect-ratio:16/9;object-fit:cover}
@media (max-width:720px){.bento{grid-template-columns:minmax(0,1fr)}.span-2,.span-3,.span-4,.span-6{grid-column:span 1}.site-header nav{flex-wrap:wrap}.site-header nav a.nav-link{padding:.45rem .5rem}.site-header nav .btn .cta-long{display:none}.site-header nav .btn .cta-short{display:inline}.hero-row{flex-direction:column}.hero-accent{display:block}.stats{gap:1.5rem}.stat b{font-size:2rem}}
/* At phone widths the name and the headline share one <h1> with only a space
   between them, so they read as one run-on line ("Jordan RiveraData
   analyst…"); the block above breaks the headline onto its own line. The
   header has the same problem: brand + three nav links + CTA pill is wider
   than 390px, so the pill clips at the right edge — below 480px the nav
   links hide (same as Dark Studio) and the header is brand + CTA only. */
@media (max-width:480px){.site-header nav a.nav-link{display:none}}
@media (prefers-reduced-motion:reduce){.rise{animation:none}.btn,a.post-card,.tags a{transition:none}}`;
};

/** Darken (negative pct) or lighten (positive pct) a #rrggbb colour. */
export const shade = (hex: string, pct: number): string => {
  const n = parseInt(hex.slice(1), 16);
  const amt = Math.round(2.55 * pct);
  const r = Math.min(255, Math.max(0, (n >> 16) + amt));
  const g = Math.min(255, Math.max(0, ((n >> 8) & 0xff) + amt));
  const b = Math.min(255, Math.max(0, (n & 0xff) + amt));
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, "0")}`;
};

/** Lighten an accent for use as link text on the dark theme. */
export const lighten = (hex: string): string => shade(hex, 55);

const pad = (n: number): string => String(n).padStart(2, "0");

const linksOf = (p: PortfolioData): { label: string; url: string }[] => {
  const out: { label: string; url: string }[] = [];
  const c = p.contact;
  if (c.linkedin) out.push({ label: "LinkedIn", url: c.linkedin });
  if (c.github) out.push({ label: "GitHub", url: c.github });
  if (c.x) out.push({ label: "X", url: c.x });
  if (c.contra) out.push({ label: "Contra", url: c.contra });
  if (c.website) out.push({ label: "Website", url: c.website });
  if (c.resumeUrl) out.push({ label: "Resume", url: c.resumeUrl });
  return out;
};

/** Contact rows actually shown: email/phone only when their visibility toggle is on. */
export const visibleContactLinks = (p: PortfolioData): { label: string; url: string }[] => {
  const out = linksOf(p);
  if (p.contact.showEmail && p.contact.email) out.unshift({ label: "Email", url: `mailto:${p.contact.email}` });
  if (p.contact.showPhone && p.contact.phone) out.push({ label: "Phone", url: `tel:${p.contact.phone.replace(/[\s().-]/g, "")}` });
  return out;
};

const headerHtml = (p: PortfolioData, homeHref: string): string => {
  const links = visibleContactLinks(p);
  // Long custom CTA on wide screens; short "Get in touch" pill below 720px so
  // the header stays one clean row instead of a wrapped blob (390px).
  const cta = `<span class="cta-long">${esc(p.ctaText || "Get in touch")} →</span><span class="cta-short">Get in touch →</span>`;
  return `<a class="skip" href="#main">Skip to content</a>
<header class="site-header"><a class="brand" href="${esc(homeHref)}"><span class="brand-mark" aria-hidden="true">${esc(initials(p.name))}</span>${esc(p.name || "Portfolio")}</a>
<nav aria-label="Main"><a class="nav-link" href="${esc(homeHref)}#projects">Projects</a><a class="nav-link" href="${esc(homeHref)}#about">About</a><a class="nav-link" href="${esc(homeHref)}#contact">Contact</a>${p.contact.showEmail && p.contact.email ? `<a class="btn btn-violet" href="mailto:${esc(p.contact.email)}">${cta}</a>` : links.length ? `<a class="btn btn-violet" href="${esc(safeUrl(links[0]?.url ?? "") || homeHref)}">${cta}</a>` : ""}</nav></header>`;
};

const footerHtml = (p: PortfolioData, homeHref: string): string => {
  const links = visibleContactLinks(p);
  return `<footer class="site-footer"><div class="foot-in"><span>© ${new Date().getFullYear()} ${esc(p.name)}</span><span class="spacer"></span>${links.map((l) => `<a href="${esc(safeUrl(l.url) || homeHref)}">${esc(l.label)}</a>`).join("")}</div>
<div class="foot-word-wrap" aria-hidden="true"><span class="foot-word">${esc(p.name)}</span></div></footer>`;
};

export const jsonLd = (p: PortfolioData, siteUrl: string, photoUrl: string): Record<string, unknown>[] => {
  const person: Record<string, unknown> = {
    "@type": "Person",
    name: p.name,
    jobTitle: p.headline || undefined,
    description: p.bio || undefined,
    address: p.location || undefined,
    image: photoUrl || undefined,
    sameAs: linksOf(p).map((l) => l.url).filter(Boolean),
  };
  const site: Record<string, unknown> = { "@type": "WebSite", name: `${p.name} — Portfolio`, url: siteUrl || undefined };
  return [person, site];
};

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
<link rel="icon" href="${faviconDataUri(p.name, p.theme.accent)}"><meta name="theme-color" content="#fdfdfc">
<script type="application/ld+json">${JSON.stringify(ld).replace(/<\//g, "<\\/")}</script>
<style>${portfolioCss(p.theme, opts.fontBase)}</style>`;
};

/** Highlights the [metric] placeholder so a missing result is obvious, never hidden. */
export const highlightMetric = (s: string): string => esc(s).replace(/\[metric\]/g, `<span class="metric">[metric]</span>`);

/** One project card: the cover image when present, else the dotted-pattern slot — never a big number. */
const projectCard = (pr: PortfolioProject, opts: RenderOpts, opts2: { featured?: boolean; delay: string }): string => {
  const href = `projects/${slugify(pr.title)}.html`;
  const cover = pr.coverKey ? opts.assets[pr.coverKey] : undefined;
  const tags = pr.stack.slice(0, 3).join(", ");
  return `<a class="card post-card${opts2.featured ? " featured" : ""} span-${opts2.featured ? 4 : 3} rise" style="--d:${opts2.delay}" href="${esc(href)}">
${cover ? `<img class="cover-img" src="${esc(cover)}" alt="Cover image for ${esc(pr.title)}" loading="lazy">` : `<div class="card-pattern" aria-hidden="true"></div>`}
<span class="eyebrow">${esc(tags || "Project")}</span>
<${opts2.featured ? "h2" : "h3"}>${esc(pr.title)}</${opts2.featured ? "h2" : "h3"}>
<p class="desc">${esc(pr.summary || pr.problem || "Case study")}</p>
<p class="muted small">${pr.result ? highlightMetric(pr.result) : "Read the case study"}</p>
<span class="read-more">Read case study <span class="arr" aria-hidden="true">→</span></span></a>`;
};

export const renderPortfolioHtml = (p: PortfolioData, opts: RenderOpts): string => {
  // Template dispatcher: Templates 2, 3 and 4 render from their own files.
  // Template 1 below is byte-identical to before this change. (render.ts <->
  // render-elias.ts / render-dark-studio.ts / render-bento.ts import each
  // other; both only call the other's exports at render time, so the cycle
  // is safe.)
  if (p.template === "elias-editorial") return renderEliasHtml(p, opts);
  if (p.template === "dark-studio") return renderDarkStudioHtml(p, opts);
  if (p.template === "bento-glass") return renderBentoHtml(p, opts);
  const name = p.name || "Portfolio";
  const description = p.bio ? p.bio.slice(0, 160) : `${name} — personal portfolio.`;
  const photo = p.photoKey ? opts.assets[p.photoKey] : undefined;
  const projects = p.projects;
  const featured = projects[0];
  const rest = projects.slice(1);
  const skillCount = p.skills.reduce((n, g) => n + g.skills.length, 0);
  const hidden = new Set(p.hidden);
  const show = (id: string): boolean => !hidden.has(id as never);
  const stats = [
    { no: "001", b: pad(projects.length), label: "Projects" },
    { no: "002", b: pad(skillCount), label: "Skills" },
    { no: "003", b: pad(p.experience.length), label: "Roles" },
  ];
  const skillTags = p.skills.flatMap((g) => g.skills).slice(0, 12);
  const links = visibleContactLinks(p);
  return `<!doctype html><html lang="en"><head>${headHtml(p, opts, { title: `${name} — Portfolio`, description, path: "/" })}</head><body>
${headerHtml(p, "index.html")}
<main id="main"><div class="bento">
<section class="hero span-6 rise" aria-labelledby="portfolio-heading">
<span class="eyebrow">Portfolio</span>
<h1 id="portfolio-heading">${esc(name)}${p.headline ? ` <span class="hero-accent">${esc(p.headline)}</span>` : ""}</h1>
<hr class="hero-rule">
<div class="hero-row">
${photo ? `<img class="hero-photo" src="${esc(photo)}" alt="Photo of ${esc(p.name)}">` : ""}
<p class="lead">${p.bio ? esc(p.bio) : "Welcome to my portfolio."}</p>
<div class="hero-cta">${projects.length ? `<a class="btn btn-dark" href="#projects">See my work →</a>` : ""}${links.length ? `<a class="btn btn-outline" href="#contact">Get in touch</a>` : ""}</div>
</div>
<div class="stats" aria-label="Portfolio in numbers">${stats.map((s) => `<div class="stat"><span class="stat-no">${s.no}</span><b>${s.b}</b><span>${s.label}</span></div>`).join("")}</div>
</section>
${show("projects") ? `<div class="section-label span-6 rise" style="--d:.1s" id="projects"><span class="eyebrow">Projects</span></div>` : ""}
${show("projects") ? (projects.length === 0 ? `<p class="card mini-card span-6 rise" style="--d:.1s">No projects yet. Add one in the portfolio editor and it will show up here.</p>` : `${featured ? projectCard(featured, opts, { featured: true, delay: ".1s" }) : ""}
${show("about") && p.bio ? `<section class="card mini-card span-2 rise" style="--d:.2s" aria-labelledby="about-mini-heading"><span class="eyebrow">About</span><h2 id="about-mini-heading">Hi, I&rsquo;m ${esc(p.name.split(" ")[0] ?? p.name)}.</h2><p>${esc(p.bio.slice(0, 220))}</p><div class="btns"><a class="btn btn-outline" href="#about">More about me</a></div></section>` : ""}
${rest.map((pr, i) => projectCard(pr, opts, { delay: `${0.25 + i * 0.1}s` })).join("")}`) : ""}
${show("skills") && skillTags.length ? `<section class="card mini-card span-3 rise" style="--d:.35s" aria-labelledby="skills-heading"><span class="eyebrow">Skills</span><h2 id="skills-heading">What I use</h2><ul class="tags">${skillTags.map((t) => `<li><span>${esc(t)}</span></li>`).join("")}</ul></section>` : ""}
${show("services") && p.services.length ? `<section class="card mini-card span-3 rise" style="--d:.4s" aria-labelledby="services-heading"><span class="eyebrow">Services</span><h2 id="services-heading">What I do</h2><p>${esc(p.services.join(" · "))}</p></section>` : ""}
${show("testimonials") && p.testimonials.length ? `<section class="card mini-card span-3 rise" style="--d:.45s" aria-labelledby="testimonials-heading"><span class="eyebrow">Kind words</span><h2 id="testimonials-heading">What people say</h2>${p.testimonials.slice(0, 2).map((t) => `<blockquote><p>“${esc(t.quote)}”</p><p class="muted small">— ${esc(t.name)}, ${esc(t.role)}</p></blockquote>`).join("")}</section>` : ""}
${show("contact") ? `<section class="card mini-card cta-card span-3 rise" style="--d:.45s" aria-labelledby="cta-heading"><span class="eyebrow">Work with me</span><h2 id="cta-heading">${esc(p.ctaText || "Get in touch")}</h2><p>${p.availability ? esc(p.availability) : "Have a project in mind? Send me a short message."}</p><div class="btns">${links.map((l) => `<a class="btn ${l.label === "Email" ? "btn-dark" : "btn-outline"}" href="${esc(safeUrl(l.url) || "#")}">${esc(l.label)}</a>`).join("") || `<a class="btn btn-dark" href="#about">More about me</a>`}</div></section>` : ""}
</div>
${show("about") ? `<section id="about" class="narrow"><h2>About</h2>${p.bio ? `<p>${esc(p.bio)}</p>` : `<p>No bio yet.</p>`}${p.location ? `<p class="muted">Based in ${esc(p.location)}.</p>` : ""}
${show("experience") && p.experience.length ? `<h2>Experience</h2><ul class="timeline">${p.experience.map((e) => `<li><b>${esc(e.role)}</b> — ${esc(e.company)}<br><span class="muted">${esc(e.start)} – ${esc(e.end)}${e.location ? ` · ${esc(e.location)}` : ""}</span>${e.achievements.length ? `<ul>${e.achievements.map((a) => `<li>${esc(a)}</li>`).join("")}</ul>` : ""}</li>`).join("")}</ul>` : ""}
${show("education") && (p.education.length || p.certificates.length) ? `<h2>Education &amp; certificates</h2><ul>${p.education.map((e) => `<li><b>${esc(e.degree)}</b> — ${esc(e.school)} <span class="muted">(${esc(e.start)} – ${esc(e.end)})</span></li>`).join("")}${p.certificates.map((c) => `<li>${esc(c.name)} <span class="muted">— ${esc(c.issuer)}${c.year ? `, ${esc(c.year)}` : ""}</span></li>`).join("")}</ul>` : ""}
${p.languages.length ? `<h2>Languages</h2><p>${p.languages.map((l) => `${esc(l.name)}${l.level ? ` (${esc(l.level)})` : ""}`).join(", ")}</p>` : ""}
</section>` : ""}
</main>
${footerHtml(p, "index.html")}
</body></html>`;
};

export const renderCaseStudyHtml = (p: PortfolioData, pr: PortfolioProject, opts: RenderOpts): string => {
  if (p.template === "elias-editorial") return renderEliasCaseStudyHtml(p, pr, opts);
  if (p.template === "dark-studio") return renderDarkStudioCaseStudyHtml(p, pr, opts);
  if (p.template === "bento-glass") return renderBentoCaseStudyHtml(p, pr, opts);
  const description = (pr.summary || pr.problem || `${pr.title} — case study.`).slice(0, 160);
  const cover = pr.coverKey ? opts.assets[pr.coverKey] : undefined;
  const screenshots = pr.screenshotKeys.map((k) => opts.assets[k]).filter((u): u is string => Boolean(u));
  const others = p.projects.filter((x) => x.id !== pr.id).slice(0, 3);
  return `<!doctype html><html lang="en"><head>${headHtml(p, opts, { title: `${pr.title} — ${p.name}`, description, path: `/projects/${slugify(pr.title)}.html`, image: cover })}</head><body>
${headerHtml(p, "../index.html")}
<main id="main"><article class="narrow">
<div class="article-hero rise"><p class="crumbs"><a href="../index.html">Portfolio</a> / <a href="../index.html#projects">Projects</a> / ${esc(pr.title)}</p>
<span class="eyebrow">Case study</span><h1>${esc(pr.title)}</h1>
<p class="lead">${esc(pr.summary || pr.problem || "")}</p>
${pr.stack.length ? `<ul class="tags">${pr.stack.map((t) => `<li><span>${esc(t)}</span></li>`).join("")}</ul>` : ""}
${pr.liveUrl || pr.repoUrl ? `<p>${pr.liveUrl ? `<a class="btn btn-violet" href="${esc(safeUrl(pr.liveUrl))}">Live site →</a> ` : ""}${pr.repoUrl ? `<a class="btn btn-outline" href="${esc(safeUrl(pr.repoUrl))}">Source code</a>` : ""}</p>` : ""}</div>
${cover ? `<figure><img src="${esc(cover)}" alt="Cover image for ${esc(pr.title)}"><figcaption>${esc(pr.title)}</figcaption></figure>` : ""}
<div class="prose">
${pr.problem ? `<h2>Problem</h2><p>${highlightMetric(pr.problem)}</p>` : ""}
${pr.built ? `<h2>What I built</h2><p>${highlightMetric(pr.built)}</p>` : ""}
${pr.result ? `<h2>Result</h2><p>${highlightMetric(pr.result)}</p>` : ""}
${screenshots.map((u, i) => `<figure><img src="${esc(u)}" alt="Screenshot ${i + 1} of ${esc(pr.title)}" loading="lazy"></figure>`).join("")}
</div>
${others.length ? `<section class="related"><h2>More projects</h2><div class="bento">${others.map((o) => `<a class="card post-card span-2" href="${esc(slugify(o.title))}.html"><span class="eyebrow">${esc(o.stack.slice(0, 2).join(", ") || "Project")}</span><h3>${esc(o.title)}</h3><p class="desc">${esc(o.summary || "")}</p><span class="read-more">Read case study <span class="arr" aria-hidden="true">→</span></span></a>`).join("")}</div></section>` : ""}
<div class="cta-box"><h2 style="color:#fff;margin-top:0">Like what you see?</h2><p>${esc(p.ctaText || "Get in touch")} — ${esc(p.availability || "available for new projects.")}</p><div class="btns">${visibleContactLinks(p).map((l) => `<a class="btn btn-white" href="${esc(safeUrl(l.url) || "../index.html")}">${esc(l.label)}</a>`).join("")}</div></div>
</article></main>
${footerHtml(p, "../index.html")}
</body></html>`;
};

export const buildSitemapXml = (p: PortfolioData, siteUrl: string): string => {
  const base = siteUrl.replace(/\/$/, "");
  const urls = ["", ...p.projects.map((pr) => `/projects/${slugify(pr.title)}.html`)];
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${esc(`${base}${u || "/"}`)}</loc></url>`).join("\n")}\n</urlset>\n`;
};

export const buildRobotsTxt = (siteUrl: string): string =>
  `User-agent: *\nAllow: /\nSitemap: ${siteUrl.replace(/\/$/, "")}/sitemap.xml\n`;

export const buildReadmeTxt = (name: string): string => `Deploying your portfolio — 3 steps for each host
================================================
Your portfolio is a static site: index.html + assets + projects/*.html.
No build step, no server, no external requests. Upload the whole folder.

GitHub Pages
  1. Create a repo (e.g. ${name ? name.toLowerCase().replace(/[^a-z0-9]+/g, "-") : "portfolio"}) and upload ALL files in this folder to its main branch.
  2. Repo Settings -> Pages -> Source: "Deploy from a branch", Branch: main, Folder: / (root).
  3. Open https://<your-username>.github.io/<repo>/ — your site is live.

Vercel
  1. Go to vercel.com -> Add New -> Project -> import your repo, or drag this folder onto vercel.com/new.
  2. Keep the defaults (no build command, no framework). Deploy.
  3. Open the URL Vercel gives you.

Netlify
  1. Go to app.netlify.com -> Add new site -> Deploy manually, and drag this folder in.
  2. Wait for the deploy to finish.
  3. Open the URL Netlify gives you (change the site name under Site settings if you like).

Notes
- Edit your portfolio in AI CV Coach and download a fresh ZIP to update it.
- Your photos live in assets/ — keep them with index.html or images will break.
- sitemap.xml and robots.txt use relative URLs: after you pick your live
  domain, replace the leading "/" paths with your full site address.
- Nothing on this site phones home: no analytics, no trackers, no external fonts.
`;
