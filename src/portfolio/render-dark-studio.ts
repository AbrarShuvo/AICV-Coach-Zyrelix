import { esc, faviconDataUri, fontFaces, highlightMetric, initials, jsonLd, safeUrl, slugify, visibleContactLinks } from "./render";
import type { RenderOpts } from "./render";
import type { PortfolioData, PortfolioProject } from "./types";
import { visiblePortfolioSections } from "./types";

/**
 * Template 3 — "Dark Studio".
 *
 * A black-canvas portfolio in the Framer-site register: white ink, muted
 * grey body, brand-green accent, hairline borders, 16–20px radii. Fixed
 * palette and forced "elias" font set (Inter 900 display, Figtree body,
 * IBM Plex Mono labels) — theme.accent/mode are ignored, like Elias.
 *
 * No testimonials section, no gradient text, no stock photos, no invented
 * content: everything comes from PortfolioData. Empty sections are hidden
 * cleanly; the hero and contact footer always render.
 *
 * Static-first: the HTML renders complete without JS (the editor preview
 * iframe runs sandboxed, so its scripts are blocked). The inline script
 * only enhances — an IntersectionObserver reveal (transform/opacity,
 * 600ms ease-out) gated behind a `ds-js` class the script itself adds,
 * so without JS everything is visible. Reduced motion and `?capture=1`
 * skip the reveal entirely.
 */

export const DARK_STUDIO = {
  bg: "#050505",
  surface: "#0a0a0a",
  card: "#111111",
  ink: "#ffffff",
  body: "#a3a3a3",
  muted: "#999999",
  accent: "#34d399",
  hairline: "rgba(255,255,255,0.08)",
} as const;

/** The Dark Studio stylesheet: self-hosted font faces + fixed dark tokens. */
export const darkStudioCss = (_theme: PortfolioData["theme"], fontBase: string): string => `${fontFaces("elias", fontBase)}
:root{--ds-bg:#050505;--ds-surface:#0a0a0a;--ds-card:#111111;--ds-ink:#ffffff;--ds-body:#a3a3a3;--ds-muted:#999999;--ds-accent:#34d399;--ds-hairline:rgba(255,255,255,.08);--ds-font-display:"Inter",ui-sans-serif,system-ui,sans-serif;--ds-font-body:"Figtree",ui-sans-serif,system-ui,sans-serif;--ds-font-mono:"IBM Plex Mono",ui-monospace,"Courier New",monospace}
*{box-sizing:border-box}html{-webkit-text-size-adjust:100%}
body{margin:0;overflow-x:hidden;background:var(--ds-bg);color:var(--ds-body);font-family:var(--ds-font-body);font-size:17px;line-height:1.65}
a{color:var(--ds-accent);text-decoration:none;text-underline-offset:3px}
a:hover{text-decoration:underline}
:focus-visible{outline:2px solid var(--ds-accent);outline-offset:3px;border-radius:4px}
h1,h2,h3{color:var(--ds-ink);line-height:1.12;letter-spacing:-.02em;font-family:var(--ds-font-display)}
img,svg{max-width:100%;height:auto}
.skip{position:absolute;left:-999px;top:0;background:var(--ds-ink);color:var(--ds-bg);padding:.5rem 1rem;z-index:100}
.skip:focus{left:0;top:.5rem}
.ds-wrap{max-width:1200px;margin:0 auto;padding:0 24px}
.ds-mono{font-family:var(--ds-font-mono)}
/* Header: sticky, blurred black, hairline bottom edge. */
.ds-header{position:sticky;top:0;z-index:50;background:rgba(5,5,5,.85);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);border-bottom:1px solid var(--ds-hairline)}
.ds-header-in{max-width:1200px;margin:0 auto;padding:16px 24px;display:flex;flex-wrap:wrap;align-items:center;gap:8px 24px}
.ds-brand{display:inline-flex;align-items:center;gap:12px;font-family:var(--ds-font-display);font-weight:800;font-size:1.05rem;letter-spacing:-.02em;color:var(--ds-ink)}
.ds-brand:hover{text-decoration:none}
.ds-brand-mark{display:inline-flex;align-items:center;justify-content:center;width:34px;height:34px;border-radius:10px;background:var(--ds-accent);color:#050505;font-size:1rem;font-weight:900}
.ds-nav{display:flex;align-items:center;gap:4px;margin-left:auto}
.ds-nav a{padding:8px 12px;color:var(--ds-body);font-size:.95rem;font-weight:500}
.ds-nav a:hover{color:var(--ds-ink);text-decoration:none}
.ds-nav .ds-cta{margin-left:8px;padding:9px 18px;border:1px solid var(--ds-accent);border-radius:999px;color:var(--ds-accent);font-weight:600;font-size:.9rem;white-space:nowrap}
.ds-nav .ds-cta:hover{background:var(--ds-accent);color:#050505;text-decoration:none}
/* Hero: giant left-aligned name, headline, bio, meta line, contact links. */
.ds-hero{padding:72px 0 64px}
.ds-name{margin:0;font-family:var(--ds-font-display);font-weight:900;font-size:clamp(3.4rem,10.5vw,8.25rem);line-height:.96;letter-spacing:-.04em;color:var(--ds-ink);overflow-wrap:break-word}
.ds-headline{margin:28px 0 0;max-width:22ch;font-size:clamp(1.4rem,3vw,1.9rem);font-weight:700;line-height:1.25;letter-spacing:-.02em;color:var(--ds-ink)}
.ds-bio{margin:20px 0 0;max-width:60ch;font-size:1.1rem;line-height:1.7}
.ds-meta{margin:28px 0 0;display:flex;flex-wrap:wrap;gap:8px 20px;font-family:var(--ds-font-mono);font-size:.8rem;letter-spacing:.12em;text-transform:uppercase;color:var(--ds-muted)}
.ds-meta .ds-dot{color:var(--ds-accent)}
.ds-links{margin:32px 0 0;display:flex;flex-wrap:wrap;gap:10px 28px;list-style:none;padding:0}
.ds-links a{font-family:var(--ds-font-mono);font-size:.9rem;letter-spacing:.06em}
.ds-links a .ds-arrow{color:var(--ds-accent)}
/* Sections. */
.ds-section{padding:56px 0;border-top:1px solid var(--ds-hairline)}
.ds-eyebrow{display:block;font-family:var(--ds-font-mono);font-size:.78rem;font-weight:400;letter-spacing:.2em;text-transform:uppercase;color:var(--ds-accent)}
.ds-h2{margin:12px 0 0;font-size:clamp(1.7rem,3.5vw,2.25rem);font-weight:800}
.ds-rule{width:48px;height:2px;margin:24px 0 0;border:0;background:var(--ds-accent)}
.ds-lede{margin:24px 0 0;max-width:62ch;font-size:1.15rem;line-height:1.7;color:var(--ds-body)}
/* Projects: large media tiles. First tile spans full width. */
.ds-projects{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:24px;margin-top:32px}
.ds-tile{display:flex;flex-direction:column;background:var(--ds-surface);border:1px solid var(--ds-hairline);border-radius:20px;overflow:hidden;color:var(--ds-body)}
.ds-tile:hover{text-decoration:none;border-color:rgba(255,255,255,.2)}
.ds-tile-featured{grid-column:1/-1}
.ds-tile-media{position:relative;aspect-ratio:16/9;overflow:hidden;background:var(--ds-card)}
.ds-tile-media img{width:100%;height:100%;object-fit:cover;display:block}
/* Cover-less tile media: the title and stack sit on a dark tile with a
   subtle dotted pattern in the template's green — never a big number on a
   flat block. Decorative only; the faint dots do not change text contrast. */
.ds-tile-blank{position:absolute;inset:0;display:flex;flex-direction:column;justify-content:flex-end;gap:8px;padding:28px;background-image:radial-gradient(rgb(52 211 153 / .16) 1.2px,transparent 1.7px);background-size:18px 18px}
.ds-tile-blank .ds-tile-title{color:var(--ds-ink)}
.ds-tile-body{padding:24px 28px 28px;display:flex;flex-direction:column;gap:10px;flex:1}
.ds-tile-title{margin:0;font-size:1.45rem;font-weight:800;color:var(--ds-ink)}
.ds-tile-featured .ds-tile-title{font-size:clamp(1.6rem,3vw,2rem)}
.ds-tile-summary{margin:0}
.ds-tile-stack{font-family:var(--ds-font-mono);font-size:.8rem;letter-spacing:.08em;text-transform:uppercase;color:var(--ds-muted)}
.ds-tile-more{margin-top:auto;padding-top:8px;font-weight:600;color:var(--ds-accent)}
/* Experience timeline: date column + content, hairline rows. */
.ds-timeline{list-style:none;padding:0;margin:32px 0 0;display:flex;flex-direction:column}
.ds-timeline>li{display:grid;grid-template-columns:170px minmax(0,1fr);gap:8px 28px;padding:28px 0;border-top:1px solid var(--ds-hairline)}
.ds-timeline>li:last-child{border-bottom:1px solid var(--ds-hairline)}
.ds-dates{font-family:var(--ds-font-mono);font-size:.82rem;letter-spacing:.06em;color:var(--ds-muted);padding-top:4px}
.ds-role{margin:0;font-size:1.2rem;font-weight:700;color:var(--ds-ink)}
.ds-role span{color:var(--ds-muted);font-weight:500}
.ds-ach{list-style:disc;padding-left:1.2rem;margin:12px 0 0;display:flex;flex-direction:column;gap:6px}
/* Skills: one row per group — mono label + pills. */
.ds-skill-groups{margin:32px 0 0;display:flex;flex-direction:column;gap:28px}
.ds-skill-group h3{margin:0 0 14px;font-family:var(--ds-font-mono);font-size:.82rem;font-weight:400;letter-spacing:.18em;text-transform:uppercase;color:var(--ds-muted)}
.ds-pills{display:flex;flex-wrap:wrap;gap:10px;list-style:none;padding:0;margin:0}
.ds-pills li{padding:8px 16px;border:1px solid var(--ds-hairline);border-radius:999px;font-size:.95rem;color:var(--ds-ink);background:var(--ds-surface)}
/* Education / certificates / services: plain rows. */
.ds-rows{list-style:none;padding:0;margin:32px 0 0;display:flex;flex-direction:column}
.ds-rows>li{padding:20px 0;border-top:1px solid var(--ds-hairline)}
.ds-rows>li:last-child{border-bottom:1px solid var(--ds-hairline)}
.ds-rows b{color:var(--ds-ink);font-weight:700}
.ds-rows .ds-sub{margin-top:6px;font-family:var(--ds-font-mono);font-size:.85rem;letter-spacing:.04em;color:var(--ds-muted)}
.ds-rows p{margin:8px 0 0}
.ds-services{list-style:none;padding:0;margin:32px 0 0;display:flex;flex-direction:column}
.ds-services li{padding:16px 0;border-top:1px solid var(--ds-hairline);font-size:1.15rem;font-weight:600;color:var(--ds-ink)}
.ds-services li:last-child{border-bottom:1px solid var(--ds-hairline)}
/* Contact footer: giant name, CTA, links, copyright. */
.ds-foot{border-top:1px solid var(--ds-hairline);padding:64px 0 0}
.ds-foot-cta{margin:0;font-family:var(--ds-font-display);font-weight:800;font-size:clamp(1.8rem,4vw,2.6rem);letter-spacing:-.03em;line-height:1.1;color:var(--ds-ink)}
.ds-foot-cta em{font-style:normal;color:var(--ds-accent)}
.ds-foot-avail{margin:16px 0 0;max-width:56ch}
.ds-foot-btns{margin-top:28px;display:flex;flex-wrap:wrap;gap:12px}
.ds-btn{display:inline-flex;align-items:center;gap:8px;padding:12px 24px;border-radius:999px;font-weight:600;font-size:.95rem;border:1px solid var(--ds-accent);color:var(--ds-accent)}
.ds-btn:hover{background:var(--ds-accent);color:#050505;text-decoration:none}
.ds-btn-solid{background:var(--ds-accent);color:#050505}
.ds-btn-solid:hover{background:#4ee2a8;color:#050505}
.ds-foot-word{display:block;margin:48px 0 0;font-family:var(--ds-font-display);font-weight:900;font-size:clamp(3rem,12vw,9rem);line-height:.85;letter-spacing:-.04em;color:var(--ds-ink);white-space:nowrap;overflow:hidden;text-transform:uppercase}
.ds-foot-base{padding:24px 0 32px;display:flex;flex-wrap:wrap;gap:8px 24px;font-size:.9rem;color:var(--ds-muted)}
.ds-foot-base .spacer{flex:1}
/* The [metric] placeholder stays visible (never hidden) — green chip on black. */
.metric{background:var(--ds-accent);color:#050505;border-radius:4px;padding:0 .25rem;font-weight:600}
/* Case study. */
.ds-article{max-width:800px;margin:0 auto;padding:56px 24px 64px}
.ds-crumbs{font-size:.9rem;color:var(--ds-muted);margin:0 0 24px}
.ds-crumbs a{color:var(--ds-muted)}
.ds-article h1{margin:12px 0 0;font-size:clamp(2rem,5vw,3rem);font-weight:900;letter-spacing:-.03em}
.ds-article .ds-lede{font-size:1.2rem}
.ds-article h2{margin:48px 0 0;font-size:1.5rem;font-weight:800}
.ds-article h2::after{content:"";display:block;width:48px;height:2px;margin-top:12px;background:var(--ds-accent)}
.ds-article p{margin:16px 0 0}
.ds-article figure{margin:32px 0 0}
.ds-article figure img{width:100%;border-radius:16px;border:1px solid var(--ds-hairline);display:block}
.ds-article figcaption{margin-top:10px;font-size:.9rem;color:var(--ds-muted)}
.ds-more{margin-top:64px}
.ds-more ul{list-style:none;padding:0;margin:24px 0 0;display:flex;flex-direction:column}
.ds-more li{padding:20px 0;border-top:1px solid var(--ds-hairline)}
.ds-more li:last-child{border-bottom:1px solid var(--ds-hairline)}
.ds-more a{display:block;font-size:1.2rem;font-weight:700;color:var(--ds-ink)}
.ds-more a:hover{color:var(--ds-accent);text-decoration:none}
.ds-more .ds-sub{margin-top:6px;font-family:var(--ds-font-mono);font-size:.85rem;color:var(--ds-muted)}
.ds-cta-box{margin-top:64px;padding:32px;background:var(--ds-card);border:1px solid var(--ds-hairline);border-radius:20px}
.ds-cta-box h2{margin:0}
.ds-cta-box h2::after{display:none}
.ds-cta-box p{margin:12px 0 0}
.ds-cta-box .ds-foot-btns{margin-top:24px}
/* Scroll reveal: JS-gated — without .ds-js everything is visible. */
.ds-js .ds-reveal{opacity:0;transform:translateY(16px);transition:opacity .6s ease-out,transform .6s ease-out}
.ds-js .ds-reveal.in{opacity:1;transform:none}
@media (prefers-reduced-motion:reduce){.ds-js .ds-reveal{opacity:1;transform:none;transition:none}}
@media (max-width:720px){
  .ds-wrap{padding:0 20px}
  .ds-hero{padding:48px 0 40px}
  .ds-projects{grid-template-columns:minmax(0,1fr)}
  .ds-timeline>li{grid-template-columns:minmax(0,1fr);gap:4px}
  .ds-nav a{display:none}
  .ds-nav .ds-cta{display:inline-flex}
  .ds-foot-word{white-space:normal;overflow-wrap:break-word}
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
<link rel="icon" href="${faviconDataUri(p.name, DARK_STUDIO.accent)}"><meta name="theme-color" content="#050505">
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>
<style>${darkStudioCss(p.theme, opts.fontBase)}</style>`;
};

const navHtml = (p: PortfolioData, homeHref: string): string => {
  const hidden = new Set(p.hidden);
  const show = (id: string): boolean => !hidden.has(id as never);
  const links = visibleContactLinks(p);
  const ctaHref = p.contact.showEmail && p.contact.email ? `mailto:${esc(p.contact.email)}` : links[0] ? safeUrl(links[0].url) || homeHref : homeHref;
  const item = (label: string, href: string): string => `<a href="${esc(href)}">${esc(label)}</a>`;
  return `<a class="skip" href="#main">Skip to content</a>
<header class="ds-header"><div class="ds-header-in"><a class="ds-brand" href="${esc(homeHref)}"><span class="ds-brand-mark" aria-hidden="true">${esc(initials(p.name))}</span>${esc(p.name || "Portfolio")}</a>
<nav class="ds-nav" aria-label="Main">${show("projects") && p.projects.length ? item("Projects", `${homeHref}#projects`) : ""}${show("about") && p.bio ? item("About", `${homeHref}#about`) : ""}${show("experience") && p.experience.length ? item("Experience", `${homeHref}#experience`) : ""}${show("contact") ? item("Contact", `${homeHref}#contact`) : ""}<a class="ds-cta" href="${esc(ctaHref)}">${esc(p.ctaText || "Get in touch")} →</a></nav></div></header>`;
};

const footerHtml = (p: PortfolioData, homeHref: string): string => {
  const links = visibleContactLinks(p);
  const cta = p.ctaText || "Get in touch";
  const words = cta.trim().split(/\s+/);
  const head = words.length > 1 ? `${esc(words.slice(0, -1).join(" "))} <em>${esc(words[words.length - 1] ?? "")}</em>` : esc(cta);
  const href = p.contact.showEmail && p.contact.email ? `mailto:${esc(p.contact.email)}` : links[0] ? safeUrl(links[0].url) || "#contact" : "#contact";
  return `<footer class="ds-foot" id="contact"><div class="ds-wrap">
<p class="ds-foot-cta">${head}</p>
${p.availability ? `<p class="ds-foot-avail">${esc(p.availability)}</p>` : ""}
<div class="ds-foot-btns">${links.length ? links.map((l) => `<a class="ds-btn${l.label === "Email" ? " ds-btn-solid" : ""}" href="${esc(safeUrl(l.url) || homeHref)}">${esc(l.label)} →</a>`).join("") : `<a class="ds-btn ds-btn-solid" href="${esc(href)}">${esc(cta)} →</a>`}</div>
<span class="ds-foot-word" aria-hidden="true">${esc(p.name)}</span>
<div class="ds-foot-base"><span>© ${new Date().getFullYear()} ${esc(p.name)}</span><span class="spacer"></span>${p.location ? `<span>Based in ${esc(p.location)}</span>` : ""}</div>
</div></footer>`;
};

/** One project tile. No cover → a dark tile with a dotted pattern, title and stack (never a grey placeholder, never a big number). */
const projectTile = (pr: PortfolioProject, index: number, opts: RenderOpts): string => {
  const href = `projects/${slugify(pr.title)}.html`;
  const cover = pr.coverKey ? opts.assets[pr.coverKey] : undefined;
  return `<a class="ds-tile${index === 0 ? " ds-tile-featured" : ""} ds-reveal" href="${esc(href)}">
<div class="ds-tile-media">${cover ? `<img src="${esc(cover)}" alt="Cover image for ${esc(pr.title)}" loading="lazy">` : `<div class="ds-tile-blank"><span class="ds-tile-title">${esc(pr.title)}</span><span class="ds-tile-stack">${esc(pr.stack.slice(0, 3).join(" / ") || "Case study")}</span></div>`}</div>
<div class="ds-tile-body">
${cover ? `<h3 class="ds-tile-title">${esc(pr.title)}</h3>` : ""}
<p class="ds-tile-summary">${esc(pr.summary || pr.problem || "Case study")}</p>
${cover && pr.stack.length ? `<p class="ds-tile-stack">${esc(pr.stack.slice(0, 3).join(" / "))}</p>` : ""}
${pr.result ? `<p class="ds-tile-summary">${highlightMetric(pr.result)}</p>` : ""}
<span class="ds-tile-more">Read case study →</span>
</div></a>`;
};

const SECTION_NO: Record<string, string> = { about: "01", skills: "02", experience: "03", projects: "04", education: "05", services: "06", contact: "07" };

const sectionHtml = (p: PortfolioData, id: string, opts: RenderOpts): string => {
  const no = SECTION_NO[id] ?? "00";
  switch (id) {
    case "about": {
      if (!p.bio && !p.location) return "";
      return `<section class="ds-section ds-reveal" id="about"><span class="ds-eyebrow">${no} / About</span><h2 class="ds-h2">About</h2><hr class="ds-rule">${p.bio ? `<p class="ds-lede">${esc(p.bio)}</p>` : ""}${p.location && !p.bio ? `<p class="ds-lede">Based in ${esc(p.location)}.</p>` : ""}</section>`;
    }
    case "skills": {
      if (!p.skills.some((g) => g.skills.length)) return "";
      return `<section class="ds-section ds-reveal" id="skills"><span class="ds-eyebrow">${no} / Skills</span><h2 class="ds-h2">What I use</h2><hr class="ds-rule"><div class="ds-skill-groups">${p.skills.filter((g) => g.skills.length).map((g) => `<div class="ds-skill-group"><h3>${esc(g.name)}${g.level ? ` — ${esc(g.level)}` : ""}</h3><ul class="ds-pills">${g.skills.map((s) => `<li>${esc(s)}</li>`).join("")}</ul></div>`).join("")}</div></section>`;
    }
    case "experience": {
      if (!p.experience.length) return "";
      return `<section class="ds-section ds-reveal" id="experience"><span class="ds-eyebrow">${no} / Experience</span><h2 class="ds-h2">Experience</h2><hr class="ds-rule"><ul class="ds-timeline">${p.experience.map((e) => `<li><span class="ds-dates">${esc(e.start)} – ${esc(e.end)}</span><div><p class="ds-role">${esc(e.role)} <span>— ${esc(e.company)}${e.location ? ` · ${esc(e.location)}` : ""}</span></p>${e.achievements.length ? `<ul class="ds-ach">${e.achievements.map((a) => `<li>${esc(a)}</li>`).join("")}</ul>` : ""}</div></li>`).join("")}</ul></section>`;
    }
    case "projects": {
      if (!p.projects.length) return "";
      return `<section class="ds-section" id="projects"><span class="ds-eyebrow">${no} / Projects</span><h2 class="ds-h2">Selected work</h2><hr class="ds-rule"><div class="ds-projects">${p.projects.map((pr, i) => projectTile(pr, i, opts)).join("")}</div></section>`;
    }
    case "education": {
      if (!p.education.length && !p.certificates.length) return "";
      return `<section class="ds-section ds-reveal" id="education"><span class="ds-eyebrow">${no} / Education</span><h2 class="ds-h2">Education &amp; certificates</h2><hr class="ds-rule"><ul class="ds-rows">${p.education.map((e) => `<li><b>${esc(e.degree)}</b> — ${esc(e.school)}<div class="ds-sub">${esc(e.start)} – ${esc(e.end)}</div>${e.details ? `<p>${esc(e.details)}</p>` : ""}</li>`).join("")}${p.certificates.map((c) => `<li><b>${esc(c.name)}</b><div class="ds-sub">${esc(c.issuer)}${c.year ? `, ${esc(c.year)}` : ""}</div></li>`).join("")}</ul>${p.languages.length ? `<p style="margin-top:28px"><span class="ds-mono">Languages — </span>${p.languages.map((l) => `${esc(l.name)}${l.level ? ` (${esc(l.level)})` : ""}`).join(", ")}</p>` : ""}</section>`;
    }
    case "services": {
      if (!p.services.length) return "";
      return `<section class="ds-section ds-reveal" id="services"><span class="ds-eyebrow">${no} / Services</span><h2 class="ds-h2">What I do</h2><hr class="ds-rule"><ul class="ds-services">${p.services.map((s) => `<li>${esc(s)}</li>`).join("")}</ul></section>`;
    }
    // No testimonials section in this template, ever — even when the data has them.
    case "testimonials":
    case "contact":
    default:
      return "";
  }
};

/** One small inline script: IntersectionObserver reveal only. No user data inside — it reads the DOM. */
const darkStudioScript = `<script>(function(){"use strict";
var reduced=window.matchMedia("(prefers-reduced-motion: reduce)").matches||/[?&]capture=1/.test(location.search);
if(reduced)return;
document.documentElement.classList.add("ds-js");
var els=Array.prototype.slice.call(document.querySelectorAll(".ds-reveal"));
if(!("IntersectionObserver" in window)){els.forEach(function(e){e.classList.add("in");});return;}
var io=new IntersectionObserver(function(entries){entries.forEach(function(en){if(en.isIntersecting){en.target.classList.add("in");io.unobserve(en.target);}});},{threshold:0.08,rootMargin:"0px 0px -40px 0px"});
els.forEach(function(e){io.observe(e);});
})();</script>`;

export const renderDarkStudioHtml = (p: PortfolioData, opts: RenderOpts): string => {
  const name = p.name || "Portfolio";
  const description = p.bio ? p.bio.slice(0, 160) : `${name} — personal portfolio.`;
  const links = visibleContactLinks(p);
  const sections = visiblePortfolioSections(p).filter((id) => id !== "testimonials" && id !== "contact");
  const meta: string[] = [];
  if (p.location) meta.push(esc(p.location));
  if (p.availability) meta.push(esc(p.availability));
  return `<!doctype html><html lang="en"><head>${headHtml(p, opts, { title: `${name} — Portfolio`, description, path: "/" })}</head><body>
${navHtml(p, "index.html")}
<main id="main"><div class="ds-wrap">
<section class="ds-hero" aria-labelledby="portfolio-heading">
<h1 class="ds-name" id="portfolio-heading">${esc(name)}</h1>
${p.headline ? `<p class="ds-headline">${esc(p.headline)}</p>` : ""}
${p.bio ? `<p class="ds-bio">${esc(p.bio)}</p>` : ""}
${meta.length ? `<p class="ds-meta"><span><span class="ds-dot" aria-hidden="true">●</span> ${meta.join(`</span><span><span class="ds-dot" aria-hidden="true">●</span> `)}</span></p>` : ""}
${links.length ? `<ul class="ds-links">${links.map((l) => `<li><a href="${esc(safeUrl(l.url) || "#")}">${esc(l.label)} <span class="ds-arrow" aria-hidden="true">↗</span></a></li>`).join("")}</ul>` : ""}
</section>
${sections.map((id) => sectionHtml(p, id, opts)).join("")}
</div></main>
${footerHtml(p, "index.html")}
${darkStudioScript}
</body></html>`;
};

export const renderDarkStudioCaseStudyHtml = (p: PortfolioData, pr: PortfolioProject, opts: RenderOpts): string => {
  const description = (pr.summary || pr.problem || `${pr.title} — case study.`).slice(0, 160);
  const cover = pr.coverKey ? opts.assets[pr.coverKey] : undefined;
  const screenshots = pr.screenshotKeys.map((k) => opts.assets[k]).filter((u): u is string => Boolean(u));
  const others = p.projects.filter((x) => x.id !== pr.id).slice(0, 3);
  const links = visibleContactLinks(p);
  return `<!doctype html><html lang="en"><head>${headHtml(p, opts, { title: `${pr.title} — ${p.name}`, description, path: `/projects/${slugify(pr.title)}.html`, image: cover })}</head><body>
${navHtml(p, "../index.html")}
<main><article class="ds-article">
<p class="ds-crumbs"><a href="../index.html">Portfolio</a> / <a href="../index.html#projects">Projects</a> / ${esc(pr.title)}</p>
<span class="ds-eyebrow">Case study</span><h1>${esc(pr.title)}</h1>
<p class="ds-lede">${esc(pr.summary || pr.problem || "")}</p>
${pr.stack.length ? `<ul class="ds-pills" style="margin-top:24px">${pr.stack.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>` : ""}
${pr.liveUrl || pr.repoUrl ? `<p style="margin-top:28px;display:flex;flex-wrap:wrap;gap:12px">${pr.liveUrl ? `<a class="ds-btn ds-btn-solid" href="${esc(safeUrl(pr.liveUrl))}">Live site →</a>` : ""}${pr.repoUrl ? `<a class="ds-btn" href="${esc(safeUrl(pr.repoUrl))}">Source code</a>` : ""}</p>` : ""}
${cover ? `<figure><img src="${esc(cover)}" alt="Cover image for ${esc(pr.title)}"><figcaption>${esc(pr.title)}</figcaption></figure>` : ""}
${pr.problem ? `<h2>Problem</h2><p>${highlightMetric(pr.problem)}</p>` : ""}
${pr.built ? `<h2>What I built</h2><p>${highlightMetric(pr.built)}</p>` : ""}
${pr.result ? `<h2>Result</h2><p>${highlightMetric(pr.result)}</p>` : ""}
${screenshots.map((u, i) => `<figure><img src="${esc(u)}" alt="Screenshot ${i + 1} of ${esc(pr.title)}" loading="lazy"></figure>`).join("")}
${others.length ? `<section class="ds-more"><span class="ds-eyebrow">More projects</span><ul>${others.map((o) => `<li><a href="${esc(slugify(o.title))}.html">${esc(o.title)}</a><div class="ds-sub">${esc(o.stack.slice(0, 3).join(" / ") || "Case study")}</div></li>`).join("")}</ul></section>` : ""}
<div class="ds-cta-box"><h2>Like what you see?</h2><p>${esc(p.ctaText || "Get in touch")} — ${esc(p.availability || "available for new projects.")}</p><div class="ds-foot-btns">${links.map((l) => `<a class="ds-btn" href="${esc(safeUrl(l.url) || "../index.html")}">${esc(l.label)} →</a>`).join("")}</div></div>
</article></main>
${footerHtml(p, "../index.html")}
${darkStudioScript}
</body></html>`;
};
