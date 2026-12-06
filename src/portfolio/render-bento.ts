import { esc, faviconDataUri, fontFaces, highlightMetric, initials, jsonLd, safeUrl, slugify, visibleContactLinks } from "./render";
import type { RenderOpts } from "./render";
import type { PortfolioData, PortfolioProject } from "./types";

/**
 * Template 4 — "Bento" (glass bento grid).
 *
 * Original design: a white canvas, glass tiles (translucent white panels
 * with a hairline border and backdrop blur), solid soft-colour tints for
 * accent tiles, violet as the single fixed accent, Plus Jakarta Sans
 * throughout (the "blog" font set, forced like Elias forces its own).
 * theme.accent/mode are ignored; there is no dark variant, no gradient text
 * anywhere, and no testimonials section even if the data has them.
 *
 * Static-first: the HTML renders complete without JS (the editor preview
 * iframe runs sandboxed, so its scripts are blocked). There is no inline
 * script at all — the only motion is a gentle rise on load, transform and
 * opacity only, static under prefers-reduced-motion.
 */

export const BENTO = {
  page: "#fdfdfc",
  /** Glass tile: white at 65% over the page — blends to #fefefe. */
  tile: "#fefefe",
  accent: "#5b29fe",
  ink: "#1a1714",
  muted: "#6b655f",
  /** Real blog tints: lavender, lemon, pale violet (from the blog's CSS). */
  lavender: "#f3eef5",
  lemon: "#fff84b",
  lilac: "#f0ecf8",
} as const;

/** Soft solid tints cycled over cover-less project tiles (never gradients). */
const TINTS = [BENTO.lavender, BENTO.lemon, BENTO.lilac] as const;

const pad = (n: number): string => String(n).padStart(2, "0");

/** The Bento stylesheet: self-hosted font faces + glass tiles + bento grid. Fixed tokens — theme.accent/mode are ignored. */
export const bentoCss = (_theme: PortfolioData["theme"], fontBase: string): string => `${fontFaces("blog", fontBase)}
:root{--bn-page:#fdfdfc;--bn-tile:rgba(255,255,255,.65);--bn-tile-solid:#fefefe;--bn-ink:#1a1714;--bn-muted:#6b655f;--bn-accent:#5b29fe;--bn-hair:rgba(26,23,20,.09);--bn-lavender:#f3eef5;--bn-lemon:#fff84b;--bn-lilac:#f0ecf8;--bn-font:"Plus Jakarta Sans",system-ui,-apple-system,"Segoe UI",Roboto,Helvetica,Arial,sans-serif}
*{box-sizing:border-box}html{-webkit-text-size-adjust:100%}
body{margin:0;overflow-x:hidden;background:var(--bn-page);color:var(--bn-ink);font-family:var(--bn-font);font-size:17px;line-height:1.65}
a{color:inherit;text-decoration:none}
button{font:inherit;color:inherit;background:none;border:0;padding:0}
:focus-visible{outline:3px solid var(--bn-accent);outline-offset:2px;border-radius:4px}
h1,h2,h3{color:var(--bn-ink);line-height:1.15;letter-spacing:-.02em}
img,svg{max-width:100%;height:auto}
.skip{position:absolute;left:-999px;top:0;background:var(--bn-ink);color:var(--bn-page);padding:.5rem 1rem;z-index:100}
.skip:focus{left:0;top:.5rem}
.bn-rise{animation:bn-rise .7s cubic-bezier(.2,.7,.3,1) both;animation-delay:var(--d,0s)}
@keyframes bn-rise{from{opacity:0;transform:translateY(18px)}to{opacity:1;transform:translateY(0)}}
@media (prefers-reduced-motion:reduce){.bn-rise{animation:none}}
.bn-wrap{max-width:1200px;margin:0 auto;padding:0 1.25rem 4rem}
.bn-eyebrow{display:inline-block;font-size:.8rem;font-weight:700;letter-spacing:.15em;text-transform:uppercase;color:var(--bn-muted)}
.bn-eyebrow::before{content:"/ ";color:var(--bn-accent)}
.bn-muted{color:var(--bn-muted)}
.bn-small{font-size:.9rem}
/* Header: brand left, links centre-right, violet CTA pill. */
.bn-header{position:sticky;top:0;z-index:50;background:rgba(253,253,252,.85);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);border-bottom:1px solid var(--bn-hair)}
.bn-header-in{max-width:1200px;margin:0 auto;padding:.9rem 1.25rem;display:flex;flex-wrap:wrap;align-items:center;gap:.5rem 1.5rem}
.bn-brand{display:inline-flex;align-items:center;gap:.6rem;font-weight:800;font-size:1.1rem;letter-spacing:-.02em;color:var(--bn-ink)}
.bn-brand-mark{display:inline-flex;align-items:center;justify-content:center;width:34px;height:34px;border-radius:10px;background:var(--bn-accent);color:#fff;font-size:1.05rem;font-weight:800}
.bn-header nav{display:flex;align-items:center;gap:.25rem;margin-left:auto}
.bn-header nav a.bn-nav-link{padding:.45rem .7rem;color:var(--bn-ink);font-size:.95rem;font-weight:500}
.bn-header nav a.bn-nav-link:hover{color:var(--bn-accent)}
.bn-btn{display:inline-flex;align-items:center;gap:.4rem;padding:.7rem 1.35rem;border-radius:999px;font-weight:600;font-size:.95rem;border:1px solid transparent;transition:transform .2s ease,filter .2s ease}
.bn-btn:hover{transform:translateY(-2px)}
.bn-btn-accent{background:var(--bn-accent);color:#fff}
.bn-btn-accent:hover{color:#fff;filter:brightness(1.12)}
.bn-btn-outline{background:var(--bn-tile-solid);border-color:var(--bn-hair);color:var(--bn-ink)}
.bn-header nav .bn-btn{padding:.5rem 1.1rem;font-size:.9rem;white-space:nowrap}
.bn-header nav .bn-btn .bn-cta-short{display:none}
/* The bento grid: 6 columns on desktop, one column on mobile. */
.bn-grid{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:1rem;margin-top:1.5rem}
.bn-span-2{grid-column:span 2}.bn-span-3{grid-column:span 3}.bn-span-4{grid-column:span 4}.bn-span-6{grid-column:span 6}
/* Glass tile: translucent white, hairline border, soft shadow. */
.bn-tile{background:var(--bn-tile);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);border:1px solid var(--bn-hair);border-radius:22px;padding:1.5rem;box-shadow:0 12px 32px -16px rgba(26,23,20,.18)}
.bn-tile h2{margin:.5rem 0 .75rem;font-size:1.35rem;font-weight:800}
.bn-tile h3{margin:0;font-size:1.15rem;font-weight:700}
.bn-tile p{margin:0 0 .75rem}
.bn-tile p:last-child{margin-bottom:0}
/* Solid soft tints for accent tiles — flat colour, never a gradient. */
.bn-tint-lavender{background:var(--bn-lavender)}
.bn-tint-lemon{background:var(--bn-lemon)}
.bn-tint-lilac{background:var(--bn-lilac)}
/* Hero tile: name, headline in solid violet, bio, availability, CTAs. */
.bn-hero{display:flex;flex-direction:column;justify-content:center;min-height:300px}
.bn-hero h1{margin:.75rem 0 .5rem;font-size:clamp(2.4rem,5.5vw,3.8rem);font-weight:800;line-height:1.02;letter-spacing:-.03em}
.bn-hero .bn-headline{font-size:clamp(1.15rem,2.4vw,1.5rem);font-weight:700;line-height:1.3;color:var(--bn-accent);margin:0 0 1rem}
.bn-hero .bn-bio{font-size:1.05rem;max-width:52ch;margin:0 0 1.25rem}
.bn-hero .bn-meta{font-size:.95rem;color:var(--bn-muted);margin:0 0 1.25rem}
.bn-hero .bn-cta-row{display:flex;flex-wrap:wrap;gap:.75rem}
/* Photo tile: the photo fills the tile, rounded to match. */
.bn-photo{padding:0;overflow:hidden;display:flex;min-height:340px}
.bn-photo img{width:100%;height:100%;min-height:340px;object-fit:cover;display:block}
/* Stats tile: three stacked numbers. */
.bn-stats{display:flex;flex-direction:column;justify-content:center;gap:1rem}
.bn-stat .bn-stat-no{display:block;font-size:.75rem;font-weight:700;letter-spacing:.15em;color:var(--bn-accent)}
.bn-stat b{display:block;font-size:2.25rem;font-weight:800;letter-spacing:-.03em;line-height:1.1}
.bn-stat span:last-child{font-size:.95rem;color:var(--bn-muted)}
/* Skills tile: grouped lists with pills. */
.bn-skill-group+.bn-skill-group{margin-top:1rem}
.bn-skill-group h3{font-size:1rem;margin:0 0 .5rem}
.bn-pills{display:flex;flex-wrap:wrap;gap:.5rem;list-style:none;padding:0;margin:0}
.bn-pills li{padding:.3rem .8rem;background:var(--bn-tile-solid);border:1px solid var(--bn-hair);border-radius:999px;font-size:.85rem}
/* Project tiles: cover image on top, or a solid tint with a subtle dotted
   pattern in the template's violet — never a big number on a flat block.
   The pattern is decorative only (the title/stack text sits on the tint,
   and the faint dots do not change its contrast). */
.bn-project{padding:0;overflow:hidden;display:flex;flex-direction:column;text-decoration:none;color:var(--bn-ink);transition:transform .25s ease}
a.bn-project:hover{transform:translateY(-4px)}
.bn-project-body{padding:1.5rem;display:flex;flex-direction:column;gap:.5rem;flex:1}
.bn-project-body h3{font-size:1.3rem}
.bn-project-body p{margin:0}
.bn-project .bn-desc{color:var(--bn-muted)}
.bn-project .bn-result{font-size:.95rem}
.bn-project .bn-read-more{margin-top:auto;padding-top:.75rem;font-weight:600;color:var(--bn-accent)}
.bn-project .bn-read-more .arr{display:inline-block;transition:transform .25s ease}
a.bn-project:hover .bn-read-more .arr{transform:translateX(4px)}
.bn-cover{width:100%;aspect-ratio:16/10;object-fit:cover;display:block}
.bn-no-cover{position:relative;min-height:180px;display:flex;flex-direction:column;justify-content:flex-end;padding:1.25rem;background-image:radial-gradient(rgb(91 41 254 / .14) 1.2px,transparent 1.7px);background-size:16px 16px}
.bn-no-cover .bn-no-cover-title{font-size:1.25rem;font-weight:800;line-height:1.15;letter-spacing:-.02em}
.bn-no-cover .bn-no-cover-stack{font-size:.85rem;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:var(--bn-muted);margin-top:.35rem}
/* Experience / education tiles: simple stacked entries. */
.bn-entry+.bn-entry{margin-top:1.1rem;padding-top:1.1rem;border-top:1px solid var(--bn-hair)}
.bn-entry b{color:var(--bn-ink)}
.bn-entry ul{list-style:disc;padding-left:1.2rem;margin:.5rem 0 0}
.bn-entry ul li+li{margin-top:.3rem}
/* Skills and contact tiles centre their content, so a short tile in a tall
   row does not leave a big empty field at its bottom. */
.bn-skills,.bn-contact{display:flex;flex-direction:column;justify-content:center}
/* Contact tile: solid violet, white text, links as outline pills. */
.bn-contact{background:var(--bn-accent);color:#fff;border-color:transparent}
.bn-contact h2{color:#fff}
.bn-contact p{color:rgba(255,255,255,.85)}
.bn-contact .bn-eyebrow{color:rgba(255,255,255,.75)}
.bn-contact .bn-eyebrow::before{color:#fff}
.bn-contact .bn-links{display:flex;flex-wrap:wrap;gap:.6rem;margin-top:1rem}
.bn-contact .bn-links a{padding:.5rem 1rem;border:1px solid rgba(255,255,255,.5);border-radius:999px;font-size:.9rem;font-weight:600;color:#fff}
.bn-contact .bn-links a:hover{background:rgba(255,255,255,.15)}
/* Section labels sit on the grid between tile rows. */
.bn-section-label{margin:2.5rem 0 0}
.bn-section-label h2{margin:.5rem 0 0;font-size:1.5rem;font-weight:800}
/* Footer: hairline, links, giant cropped wordmark in faint ink. */
.bn-footer{margin-top:3rem;border-top:1px solid var(--bn-hair)}
.bn-foot-in{max-width:1200px;margin:0 auto;padding:2rem 1.25rem 0;display:flex;flex-wrap:wrap;align-items:center;gap:.75rem 1.5rem;color:var(--bn-muted)}
.bn-foot-in a{color:var(--bn-ink)}
.bn-foot-in a:hover{color:var(--bn-accent)}
.bn-foot-in .spacer{flex:1}
.bn-foot-word-wrap{max-width:1200px;margin:1.5rem auto 0;padding:0 1.25rem;overflow:hidden}
.bn-foot-word{display:block;margin-bottom:-.16em;font-size:clamp(3.2rem,12.5vw,10.5rem);font-weight:800;letter-spacing:-.03em;line-height:.8;text-transform:uppercase;color:rgba(26,23,20,.07);white-space:nowrap;user-select:none}
/* Case study: hero tile, three tinted tiles, screenshots, more projects. */
.bn-article{margin-top:1.5rem}
.bn-crumbs{font-size:.9rem;color:var(--bn-muted);margin-bottom:1rem}
.bn-crumbs a{color:var(--bn-muted)}
.bn-crumbs a:hover{color:var(--bn-accent)}
.bn-article-hero h1{margin:.5rem 0 .75rem;font-size:clamp(1.9rem,4.5vw,2.8rem);font-weight:800}
.bn-article-hero .bn-lede{font-size:1.1rem;margin:0 0 1rem}
.bn-article-hero .bn-pills{margin-top:1rem}
.bn-article-hero .bn-cta-row{display:flex;flex-wrap:wrap;gap:.75rem;margin-top:1.25rem}
.bn-article figure{margin:1.5rem 0}
.bn-article figure img{width:100%;border-radius:22px;border:1px solid var(--bn-hair)}
.bn-article figcaption{font-size:.9rem;color:var(--bn-muted);margin-top:.5rem}
.bn-article h2{font-size:1.4rem;font-weight:800;margin:0 0 .75rem}
.bn-case-tile p{margin:0}
.bn-more-list{list-style:none;padding:0;margin:0;display:flex;flex-direction:column;gap:1rem}
.bn-more-list a{font-weight:700;font-size:1.1rem}
.bn-more-list a:hover{color:var(--bn-accent)}
.bn-more-list .bn-muted{font-size:.9rem}
@media (max-width:720px){
.bn-grid{grid-template-columns:minmax(0,1fr)}
.bn-span-2,.bn-span-3,.bn-span-4,.bn-span-6{grid-column:span 1}
.bn-hero,.bn-photo{min-height:0}
.bn-photo img{min-height:0;aspect-ratio:4/3}
.bn-header nav{flex-wrap:wrap}
.bn-header nav a.bn-nav-link{padding:.45rem .5rem}
.bn-header nav .bn-btn .bn-cta-long{display:none}
.bn-header nav .bn-btn .bn-cta-short{display:inline}
}`;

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
<link rel="icon" href="${faviconDataUri(p.name, BENTO.accent)}"><meta name="theme-color" content="${BENTO.page}">
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>
<style>${bentoCss(p.theme, opts.fontBase)}</style>`;
};

const headerHtml = (p: PortfolioData, homeHref: string): string => {
  const links = visibleContactLinks(p);
  const cta = `<span class="bn-cta-long">${esc(p.ctaText || "Get in touch")} →</span><span class="bn-cta-short">Get in touch →</span>`;
  const ctaHref = p.contact.showEmail && p.contact.email ? `mailto:${esc(p.contact.email)}` : links.length ? safeUrl(links[0]?.url ?? "") || homeHref : "";
  return `<a class="skip" href="#main">Skip to content</a>
<header class="bn-header"><div class="bn-header-in"><a class="bn-brand" href="${esc(homeHref)}"><span class="bn-brand-mark" aria-hidden="true">${esc(initials(p.name))}</span>${esc(p.name || "Portfolio")}</a>
<nav aria-label="Main"><a class="bn-nav-link" href="${esc(homeHref)}#projects">Projects</a><a class="bn-nav-link" href="${esc(homeHref)}#skills">Skills</a><a class="bn-nav-link" href="${esc(homeHref)}#contact">Contact</a>${ctaHref ? `<a class="bn-btn bn-btn-accent" href="${esc(ctaHref)}">${cta}</a>` : ""}</nav></div></header>`;
};

const footerHtml = (p: PortfolioData, homeHref: string): string => {
  const links = visibleContactLinks(p);
  return `<footer class="bn-footer"><div class="bn-foot-in"><span>© ${new Date().getFullYear()} ${esc(p.name)}</span><span class="spacer"></span>${links.map((l) => `<a href="${esc(safeUrl(l.url) || homeHref)}">${esc(l.label)}</a>`).join("")}</div>
<div class="bn-foot-word-wrap" aria-hidden="true"><span class="bn-foot-word">${esc(p.name)}</span></div></footer>`;
};

/** One project as a bento tile: cover image when present, else a solid soft-tint tile with a dotted pattern — never a grey placeholder box, never a big number. */
const projectTile = (pr: PortfolioProject, index: number, opts: RenderOpts, span: 3 | 2, delay: string): string => {
  const href = `projects/${slugify(pr.title)}.html`;
  const cover = pr.coverKey ? opts.assets[pr.coverKey] : undefined;
  const tags = pr.stack.slice(0, 3).join(", ");
  const tint = TINTS[index % TINTS.length]!;
  const tintClass = tint === BENTO.lavender ? "bn-tint-lavender" : tint === BENTO.lemon ? "bn-tint-lemon" : "bn-tint-lilac";
  return `<a class="bn-tile bn-project bn-span-${span} bn-rise" style="--d:${delay}" href="${esc(href)}">
${cover ? `<img class="bn-cover" src="${esc(cover)}" alt="Cover image for ${esc(pr.title)}" loading="lazy">` : `<div class="bn-no-cover ${tintClass}"><h3 class="bn-no-cover-title">${esc(pr.title)}</h3><span class="bn-no-cover-stack">${esc(tags || "Project")}</span></div>`}
<div class="bn-project-body">
${cover ? `<span class="bn-eyebrow">${esc(tags || "Project")}</span>
<h3>${esc(pr.title)}</h3>` : ""}
<p class="bn-desc">${esc(pr.summary || pr.problem || "Case study")}</p>
${pr.result ? `<p class="bn-result">${highlightMetric(pr.result)}</p>` : ""}
<span class="bn-read-more">Read case study <span class="arr" aria-hidden="true">→</span></span>
</div></a>`;
};

export const renderBentoHtml = (p: PortfolioData, opts: RenderOpts): string => {
  const name = p.name || "Portfolio";
  const description = p.bio ? p.bio.slice(0, 160) : `${name} — personal portfolio.`;
  const hidden = new Set(p.hidden);
  const show = (id: string): boolean => !hidden.has(id as never);
  const photo = p.photoKey ? opts.assets[p.photoKey] : undefined;
  const projects = p.projects;
  const skillGroups = p.skills.filter((g) => g.skills.length);
  const skillCount = p.skills.reduce((n, g) => n + g.skills.length, 0);
  const links = visibleContactLinks(p);
  const stats = [
    { no: "001", b: pad(projects.length), label: "Projects" },
    { no: "002", b: pad(skillCount), label: "Skills" },
    { no: "003", b: pad(p.experience.length), label: "Roles" },
  ];
  const meta = [p.location, p.availability].filter(Boolean).join(" · ");
  return `<!doctype html><html lang="en"><head>${headHtml(p, opts, { title: `${name} — Portfolio`, description, path: "/" })}</head><body>
${headerHtml(p, "index.html")}
<main id="main"><div class="bn-wrap"><div class="bn-grid">
<section class="bn-tile bn-hero bn-span-${photo ? 4 : 6} bn-rise" aria-labelledby="portfolio-heading">
<span class="bn-eyebrow">Portfolio</span>
<h1 id="portfolio-heading">${esc(name)}</h1>
${p.headline ? `<p class="bn-headline">${esc(p.headline)}</p>` : ""}
${p.bio ? `<p class="bn-bio">${esc(p.bio)}</p>` : ""}
${meta ? `<p class="bn-meta">${esc(meta)}</p>` : ""}
<div class="bn-cta-row">${projects.length ? `<a class="bn-btn bn-btn-accent" href="#projects">See my work →</a>` : ""}${links.length ? `<a class="bn-btn bn-btn-outline" href="#contact">Get in touch</a>` : ""}</div>
</section>
${photo ? `<div class="bn-tile bn-photo bn-span-2 bn-rise" style="--d:.1s"><img src="${esc(photo)}" alt="Photo of ${esc(p.name)}"></div>` : ""}
<section class="bn-tile bn-stats bn-span-2 bn-rise" style="--d:.15s" aria-label="Portfolio in numbers">${stats.map((s) => `<div class="bn-stat"><span class="bn-stat-no">${s.no}</span><b>${s.b}</b><span>${s.label}</span></div>`).join("")}</section>
${show("skills") && skillGroups.length ? `<section class="bn-tile bn-skills bn-span-2 bn-rise" style="--d:.2s" id="skills" aria-labelledby="skills-heading"><span class="bn-eyebrow">Skills</span><h2 id="skills-heading">What I use</h2>${skillGroups.map((g) => `<div class="bn-skill-group">${g.name.trim().toLowerCase() === "skills" ? "" : `<h3>${esc(g.name)}${g.level ? ` — ${esc(g.level)}` : ""}</h3>`}<ul class="bn-pills">${g.skills.map((s) => `<li>${esc(s)}</li>`).join("")}</ul></div>`).join("")}</section>` : ""}
${show("contact") ? `<section class="bn-tile bn-contact bn-span-2 bn-rise" style="--d:.25s" id="contact" aria-labelledby="contact-heading"><span class="bn-eyebrow">Work with me</span><h2 id="contact-heading">${esc(p.ctaText || "Get in touch")}</h2>${p.availability ? `<p>${esc(p.availability)}</p>` : `<p>Have a project in mind? Send me a short message.</p>`}${links.length ? `<div class="bn-links">${links.map((l) => `<a href="${esc(safeUrl(l.url) || "#")}">${esc(l.label)}</a>`).join("")}</div>` : ""}</section>` : ""}
${show("projects") ? `<div class="bn-section-label bn-span-6 bn-rise" style="--d:.3s" id="projects"><span class="bn-eyebrow">Projects</span><h2>Selected work</h2></div>` : ""}
${show("projects") ? (projects.length === 0 ? `<p class="bn-tile bn-span-6 bn-rise" style="--d:.3s">No projects yet. Add one in the portfolio editor and it will show up here.</p>` : projects.map((pr, i) => projectTile(pr, i, opts, 3, `${0.3 + i * 0.1}s`)).join("")) : ""}
${show("experience") && p.experience.length ? `<section class="bn-tile bn-span-3 bn-rise" style="--d:.35s" id="experience" aria-labelledby="experience-heading"><span class="bn-eyebrow">Experience</span><h2 id="experience-heading">Where I've worked</h2>${p.experience.map((e) => `<div class="bn-entry"><b>${esc(e.role)}</b> — ${esc(e.company)}<br><span class="bn-muted bn-small">${esc(e.start)} – ${esc(e.end)}${e.location ? ` · ${esc(e.location)}` : ""}</span>${e.achievements.length ? `<ul>${e.achievements.map((a) => `<li>${esc(a)}</li>`).join("")}</ul>` : ""}</div>`).join("")}</section>` : ""}
${show("education") && (p.education.length || p.certificates.length) ? `<section class="bn-tile bn-span-3 bn-rise" style="--d:.4s" id="education" aria-labelledby="education-heading"><span class="bn-eyebrow">Education</span><h2 id="education-heading">Education &amp; certificates</h2>${p.education.map((e) => `<div class="bn-entry"><b>${esc(e.degree)}</b> — ${esc(e.school)}<br><span class="bn-muted bn-small">${esc(e.start)} – ${esc(e.end)}</span>${e.details ? `<p class="bn-small" style="margin-top:.4rem">${esc(e.details)}</p>` : ""}</div>`).join("")}${p.certificates.map((c) => `<div class="bn-entry">${esc(c.name)}<br><span class="bn-muted bn-small">${esc(c.issuer)}${c.year ? `, ${esc(c.year)}` : ""}</span></div>`).join("")}${p.languages.length ? `<p class="bn-small" style="margin-top:1rem"><span class="bn-muted">Languages — </span>${p.languages.map((l) => `${esc(l.name)}${l.level ? ` (${esc(l.level)})` : ""}`).join(", ")}</p>` : ""}</section>` : ""}
${show("services") && p.services.length ? `<section class="bn-tile bn-span-6 bn-rise" style="--d:.45s" id="services" aria-labelledby="services-heading"><span class="bn-eyebrow">Services</span><h2 id="services-heading">What I do</h2><ul class="bn-pills">${p.services.map((s) => `<li>${esc(s)}</li>`).join("")}</ul></section>` : ""}
</div></div></main>
${footerHtml(p, "index.html")}
</body></html>`;
};

export const renderBentoCaseStudyHtml = (p: PortfolioData, pr: PortfolioProject, opts: RenderOpts): string => {
  const description = (pr.summary || pr.problem || `${pr.title} — case study.`).slice(0, 160);
  const cover = pr.coverKey ? opts.assets[pr.coverKey] : undefined;
  const screenshots = pr.screenshotKeys.map((k) => opts.assets[k]).filter((u): u is string => Boolean(u));
  const others = p.projects.filter((x) => x.id !== pr.id).slice(0, 3);
  const links = visibleContactLinks(p);
  const sections = [
    { key: "problem", title: "Problem", text: pr.problem, tint: "bn-tint-lavender" },
    { key: "built", title: "What I built", text: pr.built, tint: "bn-tint-lemon" },
    { key: "result", title: "Result", text: pr.result, tint: "bn-tint-lilac" },
  ].filter((s) => s.text);
  return `<!doctype html><html lang="en"><head>${headHtml(p, opts, { title: `${pr.title} — ${p.name}`, description, path: `/projects/${slugify(pr.title)}.html`, image: cover })}</head><body>
${headerHtml(p, "../index.html")}
<main id="main"><div class="bn-wrap"><article class="bn-article">
<section class="bn-tile bn-article-hero bn-rise">
<p class="bn-crumbs"><a href="../index.html">Portfolio</a> / <a href="../index.html#projects">Projects</a> / ${esc(pr.title)}</p>
<span class="bn-eyebrow">Case study</span><h1>${esc(pr.title)}</h1>
<p class="bn-lede">${esc(pr.summary || pr.problem || "")}</p>
${pr.stack.length ? `<ul class="bn-pills">${pr.stack.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>` : ""}
${pr.liveUrl || pr.repoUrl ? `<div class="bn-cta-row">${pr.liveUrl ? `<a class="bn-btn bn-btn-accent" href="${esc(safeUrl(pr.liveUrl))}">Live site →</a>` : ""}${pr.repoUrl ? `<a class="bn-btn bn-btn-outline" href="${esc(safeUrl(pr.repoUrl))}">Source code</a>` : ""}</div>` : ""}
</section>
${cover ? `<figure class="bn-rise" style="--d:.1s"><img src="${esc(cover)}" alt="Cover image for ${esc(pr.title)}"><figcaption>${esc(pr.title)}</figcaption></figure>` : ""}
${sections.length ? `<div class="bn-grid" style="margin-top:0">${sections.map((s, i) => `<section class="bn-tile bn-case-tile ${s.tint} bn-span-2 bn-rise" style="--d:${0.15 + i * 0.1}s"><h2>${s.title}</h2><p>${highlightMetric(s.text)}</p></section>`).join("")}</div>` : ""}
${screenshots.map((u, i) => `<figure class="bn-rise" style="--d:${0.2 + i * 0.05}s"><img src="${esc(u)}" alt="Screenshot ${i + 1} of ${esc(pr.title)}" loading="lazy"></figure>`).join("")}
${others.length ? `<section class="bn-rise" style="--d:.3s"><div class="bn-section-label" style="margin-top:2.5rem"><span class="bn-eyebrow">More projects</span><h2>Keep exploring</h2></div><div class="bn-grid" style="margin-top:1rem">${others.map((o) => `<div class="bn-tile bn-span-2"><ul class="bn-more-list"><li><a href="${esc(slugify(o.title))}.html">${esc(o.title)}</a><br><span class="bn-muted">${esc(o.stack.slice(0, 3).join(" / ") || "Case study")}</span></li></ul></div>`).join("")}</div></section>` : ""}
<section class="bn-tile bn-contact bn-rise" style="--d:.35s;margin-top:2.5rem"><span class="bn-eyebrow">Work with me</span><h2>Like what you see?</h2><p>${esc(p.ctaText || "Get in touch")} — ${esc(p.availability || "available for new projects.")}</p>${links.length ? `<div class="bn-links">${links.map((l) => `<a href="${esc(safeUrl(l.url) || "../index.html")}">${esc(l.label)}</a>`).join("")}</div>` : ""}</section>
</article></div></main>
${footerHtml(p, "../index.html")}
</body></html>`;
};
