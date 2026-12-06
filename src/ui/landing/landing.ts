import { h } from "../dom";
import { icon, brandMark } from "../icons";
import type { IconName } from "../icons";
import { createSheet } from "../sheet";
import { openPopover } from "../popover";
import { payloadView } from "../ledger-sheet";
import { renderPreviewInner } from "../preview";
import { buildCvCard, buildPfCard, LANDING_CV_IDS, LANDING_PF_IDS, observeCardFit } from "../template-cards";
import type { GalleryTab } from "../template-cards";
import { themeToggle } from "../theme-toggle";
import { countBetween, countUp, onceVisible, reducedMotion } from "../motion";
import { runSampleAtsCheck } from "./sample-ats";
import { SAMPLE_LEDGER } from "../../data/sample-ledger";
import { sampleCv } from "../../cv/sample";
import { TEMPLATE_ORDER } from "../../cv/templates";
import { PORTFOLIO_TEMPLATES } from "../../portfolio/types";
import type { PortfolioData, PortfolioTemplateId } from "../../portfolio/types";
import type { TemplateId } from "../../cv/design";
import { loadDesign } from "../../cv/design";
import { loadPortfolio } from "../../portfolio/storage";
import type { AtsReport } from "../../cv/ats";
import type { RunResult } from "../tailor";
import { renderPortfolioHtml } from "../../portfolio/render";
import { samplePortfolio } from "../../portfolio/sample";

export type LandingDeps = {
  /** Open the editor, optionally loading the sample CV first (and a template). */
  openEditor: (opts?: { sample?: boolean; template?: TemplateId }) => void;
  /** Open the portfolio editor. */
  openPortfolio: () => void;
  /** Open the full templates page (/#/templates), optionally on one tab. */
  openTemplates: (tab?: GalleryTab) => void;
  run: (input: string) => Promise<RunResult>;
  openLedger: (entryId?: string) => void;
};

const scrollToId = (id: string): void => {
  document.getElementById(id)?.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth", block: "start" });
};

const bytes = (s: string): number => new TextEncoder().encode(s).length;

/** Section heads in Framer's rhythm: headline left, small button right.
 *  The button is optional: sections without a link (e.g. the ledger, while
 *  the repo is private) render the head without one. */
const featureHead = (id: string, title: string, lead: string, btnLabel?: string, onBtn?: () => void): HTMLElement =>
  h(
    "div",
    { class: "feature-head" },
    h("div", { class: "feature-head-copy" }, h("h2", { id }, title), h("p", { class: "lead sm" }, lead)),
    btnLabel && onBtn ? h("button", { type: "button", class: "btn", onclick: onBtn }, btnLabel, icon("arrow-right")) : null,
  );

/* ---------------- Nav ---------------- */
/** Scroll spy: every landing section maps to the nav menu it belongs to.
 *  Product covers the feature sections; Templates covers the gallery and
 *  the portfolio spotlight. Hero, FAQ and footer map to nothing, so the
 *  highlight clears when no mapped section is in view. Keys are in
 *  document order, so the first section in view wins at a boundary. */
const SECTION_TO_NAV: Record<string, string | undefined> = {
  portfolio: "templates",
  templates: "templates",
  tailor: "how",
  ats: "how",
  privacy: "how",
  "cover-letter": "how",
  how: "how",
};

type RichItem = { id?: string; href?: string; icon: IconName; title: string; desc: string; onClick?: () => void };

const richMenu = (items: RichItem[], close: () => void): HTMLElement =>
  h(
    "div",
    { class: "nav-menu-rich", role: "menu" },
    ...items.map((it) =>
      h(
        "button",
        {
          type: "button",
          class: "nav-menu-rich-item menu-item",
          role: "menuitem",
          onclick: () => {
            close();
            if (it.onClick) it.onClick();
            else if (it.id) scrollToId(it.id);
          },
        },
        h("span", { class: "nav-menu-rich-icon", "aria-hidden": "true" }, icon(it.icon)),
        h("span", { class: "nav-menu-rich-text" }, h("span", { class: "nav-menu-rich-title" }, it.title), h("span", { class: "nav-menu-rich-desc" }, it.desc)),
      ),
    ),
  );

const createNav = (deps: LandingDeps): { el: HTMLElement; menuEl: HTMLElement } => {
  const { openEditor, openTemplates } = deps;
  const menu = createSheet("Menu", { full: true });
  const closeThen = (fn: () => void) => (): void => {
    menu.close();
    fn();
  };
  menu.body.append(
    h(
      "nav",
      { class: "sheet-nav", "aria-label": "Mobile" },
      h("button", { type: "button", class: "sheet-link sheet-link-head", onclick: closeThen(() => scrollToId("tailor")) }, "Tailor to a job"),
      h("button", { type: "button", class: "sheet-link sheet-link-sub", onclick: closeThen(() => scrollToId("ats")) }, "ATS view"),
      h("button", { type: "button", class: "sheet-link sheet-link-sub", onclick: closeThen(() => scrollToId("privacy")) }, "Privacy ledger"),
      h("button", { type: "button", class: "sheet-link sheet-link-sub", onclick: closeThen(() => scrollToId("cover-letter")) }, "Cover letter"),
      h("button", { type: "button", class: "sheet-link", onclick: closeThen(() => openTemplates("cv")) }, "CV templates"),
      h("button", { type: "button", class: "sheet-link", onclick: closeThen(() => openTemplates("portfolio")) }, "Portfolio templates"),
      h("button", { type: "button", class: "sheet-link", onclick: closeThen(() => scrollToId("how")) }, "How it works"),
      h("button", { type: "button", class: "btn btn-primary btn-lg", onclick: closeThen(() => openEditor({ sample: true })) }, "Start free", icon("arrow-right")),
      h("button", { type: "button", class: "btn btn-lg", onclick: closeThen(() => openEditor()) }, "Open editor"),
    ),
  );

  const dropdown = (label: string, items: RichItem[], section?: string): HTMLElement => {
    const btn = h("button", { type: "button", class: "nav-link", "aria-haspopup": "menu", "aria-expanded": "false", "data-section": section }, label, icon("chevron-down"));
    btn.addEventListener("click", (e: Event) => {
      openPopover(btn, richMenu(items, () => undefined), { align: "start", menu: true, focus: (e as MouseEvent).detail === 0 });
    });
    return btn;
  };

  const productItems: RichItem[] = [
    { id: "tailor", icon: "wand-sparkles", title: "Tailor to a job", desc: "Match your bullets to the job post" },
    { id: "ats", icon: "circle-check", title: "ATS view", desc: "See what a parser reads from your PDF" },
    { id: "privacy", icon: "shield-check", title: "Privacy ledger", desc: "Every AI call, on the record" },
    { id: "cover-letter", icon: "pencil", title: "Cover letter", desc: "A short letter in your voice" },
    { id: "how", icon: "list", title: "How it works", desc: "Three steps, all in your browser" },
  ];
  const templatesItems: RichItem[] = [
    { icon: "layers", title: "CV templates", desc: "Nine templates, one ATS-safe core", onClick: () => openTemplates("cv") },
    { icon: "monitor", title: "Portfolio templates", desc: "Your CV as a website", onClick: () => openTemplates("portfolio") },
    { icon: "list", title: "All templates", desc: "Everything in one grid", onClick: () => openTemplates("all") },
  ];

  const header = h(
    "header",
    { class: "nav" },
    h(
      "div",
      { class: "nav-inner wrap" },
      h("a", { class: "brand-btn", href: "#/", "aria-label": "AI CV Coach, top of page" }, brandMark(), h("span", { class: "wordmark" }, "AI CV Coach")),
      h("nav", { class: "nav-links", "aria-label": "Primary" }, dropdown("Product", productItems, "how"), dropdown("Templates", templatesItems, "templates"), themeToggle(), h("button", { type: "button", class: "nav-link nav-open", onclick: () => openEditor() }, "Open editor"), h("button", { type: "button", class: "btn btn-pill btn-primary", onclick: () => openEditor({ sample: true }) }, "Start free")),
      h("div", { class: "nav-mobile" }, themeToggle(), h("button", { type: "button", class: "btn btn-quiet btn-icon", "aria-label": "Open menu", onclick: menu.open }, icon("menu"))),
    ),
  );

  // The menu sheet must NOT live inside the header: .nav has backdrop-filter,
  // which makes it the containing block for fixed-position descendants, so the
  // sheet (position: fixed; top: 0; bottom: 0) would stretch to the 64px
  // header instead of the viewport and its links would be clipped. It is
  // returned separately (see the return below) and mounted at the view root
  // by createLanding.

  // Blur and a hairline border after 8px of scroll; the link for the section in view gets an underline.
  const onScroll = (): void => {
    header.classList.toggle("scrolled", window.scrollY > 8);
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  if (typeof IntersectionObserver !== "undefined") {
    // Track every mapped section in view. The old code only reacted to
    // entries arriving, so the highlight stuck on the last section seen
    // ("Templates" through ATS/ledger, "Product" at FAQ/footer). Exits
    // now clear it, and unmapped sections (hero, FAQ, footer) clear it too.
    const visible = new Set<string>();
    const spy = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.isIntersecting) visible.add(e.target.id);
        else visible.delete(e.target.id);
      }
      let nav: string | undefined;
      for (const id of Object.keys(SECTION_TO_NAV)) {
        if (visible.has(id)) { nav = SECTION_TO_NAV[id]; break; }
      }
      for (const l of header.querySelectorAll<HTMLElement>(".nav-link[data-section]")) {
        if (nav !== undefined && l.getAttribute("data-section") === nav) l.setAttribute("aria-current", "true");
        else l.removeAttribute("aria-current");
      }
    }, { rootMargin: "-40% 0px -55% 0px" });
    queueMicrotask(() => Object.keys(SECTION_TO_NAV).forEach((id) => { const t = document.getElementById(id); if (t) spy.observe(t); }));
  }
  return { el: header, menuEl: menu.el };
};

/* ---------------- Hero ---------------- */
/** The demo bullet: the real first bullet of the sample CV, improved by the
 *  scripted loop below. The improved line is the one the sample ledger
 *  shows being sent (with the name and email already removed). */
const DEMO_OLD = "was responsible for making reports for the sales team every week";
const DEMO_NEW = "Produced weekly sales reports for the team, improving results by [metric]";
const DEMO_PAYLOAD = `CV:\n[NAME]\n[EMAIL] | [PHONE]\n- ${DEMO_OLD}\n\nJOB DESCRIPTION:\nData analyst. SQL, dashboards, stakeholder reporting.`;
/** 12s loop: select → Improve → strike + type → ledger → score ticks up. */
const DEMO_LOOP_MS = 12000;
/** Desktop: the CV page renders at 66% of the centre column and sits
 *  centred on the dark canvas, like a document in a design tool. Mobile
 *  (<640px) shows the page full width instead (see fitDemoPaper). */
const DEMO_PAGE_FRACTION = 0.66;
/** Cursor stops for the loop, as fractions of the demo body: over the
 *  bullet, the Improve button, the rewritten line, the ledger line, then
 *  the match score. The cursor glides between them (transform only) so
 *  the loop reads like a screen recording. */
const CURSOR_STOPS: Array<[number, number, number]> = [
  [0, 0.38, 0.72],
  [1500, 0.9, 0.14],
  [3000, 0.38, 0.8],
  [6000, 0.9, 0.48],
  [9500, 0.9, 0.74],
];

const createHero = (deps: LandingDeps): { el: HTMLElement; start: () => void } => {
  const paper = h("div", { class: "paper demo-paper", "aria-label": "Sample CV for Jordan Rivera" });
  renderPreviewInner(paper, sampleCv());
  const bulletLi = [...paper.querySelectorAll("li")].find((li) => li.textContent?.includes(DEMO_OLD)) ?? null;
  const newLi = h("li", { class: "demo-new", hidden: true });
  if (bulletLi) {
    bulletLi.classList.add("demo-target");
    bulletLi.after(newLi);
  }

  const improveBtn = h("button", { type: "button", class: "btn btn-primary btn-sm" }, "Improve");
  const statusLine = h("p", { class: "demo-status muted" }, "Select a bullet to improve");
  const ledgerLine = h("p", { class: "demo-ledger mono", hidden: true });
  const scoreNum = h("span", { class: "demo-score-num" }, "67");
  const railItems = ["Experience", "Education", "Skills", "Projects"].map((s, i) =>
    h("li", { class: i === 0 ? "demo-rail-item active" : "demo-rail-item" }, s),
  );
  const paperWrap = h("div", { class: "demo-paper-wrap" }, paper);
  // A visible cursor that moves through the loop steps (desktop only; the
  // mobile floating card makes the desktop fractions meaningless under
  // 640px, so the cursor hides there (see landing.css).
  const cursor = h("span", { class: "demo-cursor", "aria-hidden": "true" }, icon("mouse-pointer-2"));
  const demoBody = h(
    "div",
    { class: "demo-body" },
    h("div", { class: "demo-rail", "aria-hidden": "true" }, h("ul", null, ...railItems)),
    paperWrap,
    h(
      "div",
      { class: "demo-ai" },
      h("p", { class: "demo-ai-label" }, "AI rewrite"),
      improveBtn,
      statusLine,
      ledgerLine,
      h("div", { class: "demo-match" }, h("p", { class: "demo-ai-label" }, "Job match"), h("p", { class: "demo-score" }, scoreNum, h("span", { class: "demo-score-den" }, "%")), h("p", { class: "muted small" }, "4 of 6 keywords found")),
    ),
    cursor,
  );
  const demoFrame = h(
    "div",
    { class: "hero-frame demo-frame" },
    h("div", { class: "hero-frame-bar" }, h("span", { class: "frame-title" }, "Jordan Rivera's CV")),
    demoBody,
  );

  // Scale the A4 paper into the centre column; show down to the demo bullet.
  // Desktop centres a smaller page on the dark canvas; mobile shows it full
  // width. The wrap's padding is part of its border-box height, and the
  // crop height is a visual (already scaled) distance, so it is capped
  // against the scaled paper height. The old formula multiplied the
  // already-scaled distance by the scale again, which at the new smaller
  // scale would have clipped the rewritten line itself.
  const fitDemoPaper = (): void => {
    const wrapStyle = getComputedStyle(paperWrap);
    const padX = parseFloat(wrapStyle.paddingLeft) + parseFloat(wrapStyle.paddingRight);
    const padY = parseFloat(wrapStyle.paddingTop) + parseFloat(wrapStyle.paddingBottom);
    const w = paperWrap.clientWidth - padX;
    if (w <= 0) return;
    const mobile = window.matchMedia("(max-width: 639px)").matches;
    const scale = (w * (mobile ? 1 : DEMO_PAGE_FRACTION)) / 595;
    paper.style.setProperty("--demo-scale", String(scale));
    const paperRect = paper.getBoundingClientRect();
    const bulletRect = bulletLi?.getBoundingClientRect();
    const bottom = bulletRect ? bulletRect.bottom - paperRect.top + 72 : paper.scrollHeight * scale;
    paperWrap.style.height = `${Math.min(paper.scrollHeight * scale, bottom) + padY}px`;
  };

  let clock = 0;
  let paused = false;
  let visible = false;
  let scoreTicked = false;

  /** Every visual state derives from the clock, so pausing and resuming are exact. */
  const render = (t: number): void => {
    const improving = t >= 1500 && t < 3000;
    const struck = t >= 3000;
    const typed = t < 3000 ? 0 : Math.min(DEMO_NEW.length, Math.floor((t - 3000) / 40));
    if (bulletLi) {
      bulletLi.classList.toggle("demo-selected", t < 3000);
      bulletLi.classList.toggle("demo-old", struck);
    }
    newLi.hidden = typed === 0;
    if (typed > 0) newLi.textContent = DEMO_NEW.slice(0, typed);
    improveBtn.classList.toggle("is-busy", improving);
    improveBtn.textContent = improving ? "Improving…" : "Improve";
    statusLine.textContent = t < 1500 ? "Select a bullet to improve" : improving ? "Rewriting the bullet…" : t < 6000 ? "Review the change below" : t < 9500 ? "Sent. Name and email removed first." : "Done. Review the change";
    ledgerLine.hidden = t < 6000;
    if (t >= 6000 && ledgerLine.childElementCount === 0) {
      ledgerLine.append(
        h("span", { class: "tag cloud" }, "Sent to AI"),
        h("span", null, ` ${bytes(DEMO_PAYLOAD).toLocaleString("en-US")} bytes, name and email removed`),
      );
    }
    if (t >= 7500 && !scoreTicked) {
      scoreTicked = true;
      countUp(scoreNum, 71);
    }
    if (t < 7500) {
      scoreTicked = false;
      scoreNum.textContent = "67";
    }
    // Glide the cursor to the stop for this step (transform only).
    const stop = [...CURSOR_STOPS].reverse().find(([at]) => t >= at) ?? CURSOR_STOPS[0]!;
    const bw = demoBody.clientWidth;
    const bh = demoBody.clientHeight;
    if (bw > 0 && bh > 0) {
      cursor.style.transform = `translate(${Math.round(stop[1] * bw)}px, ${Math.round(stop[2] * bh)}px)`;
    }
  };

  const tick = (): void => {
    if (paused || !visible) return;
    clock = (clock + 100) % DEMO_LOOP_MS;
    render(clock);
  };

  let started = false;
  const start = (): void => {
    if (started) return;
    started = true;
    fitDemoPaper();
    render(0);
    if (typeof ResizeObserver !== "undefined") new ResizeObserver(() => fitDemoPaper()).observe(paperWrap);
    if (typeof IntersectionObserver !== "undefined") {
      new IntersectionObserver((entries) => {
        for (const e of entries) visible = e.isIntersecting;
      }).observe(demoFrame);
    } else visible = true;
    if (reducedMotion()) {
      // Static final frame: the improved line, the ledger line, score 71.
      clock = DEMO_LOOP_MS - 1;
      render(clock);
      return;
    }
    window.setInterval(tick, 100);
    demoFrame.addEventListener("mouseenter", () => { paused = true; });
    demoFrame.addEventListener("mouseleave", () => { paused = false; });
    // The Improve button jumps the loop to the rewrite step.
    improveBtn.addEventListener("click", () => {
      clock = 1500;
      render(clock);
    });
  };

  const el = h(
    "section",
    { class: "hero hero-new wrap", "aria-labelledby": "hero-title" },
    h(
      "div",
      { class: "hero-copy" },
      h("h1", { id: "hero-title", class: "hero-enter", "data-stagger": "1" }, h("span", { class: "h1-line" }, "Rewrite your CV without sending"), h("span", { class: "h1-line" }, h("em", { class: "em" }, "your name"), " to the AI.")),
      h("p", { class: "lead hero-enter", "data-stagger": "2" }, "Sharper bullets, and a PDF that applicant tracking systems can read. Your name and contact details are removed before anything goes to the AI."),
      h(
        "div",
        { class: "hero-cta-row hero-enter", "data-stagger": "3" },
        h("div", { class: "hero-cta" }, h("button", { type: "button", class: "btn btn-pill btn-primary btn-lg", onclick: () => deps.openEditor({ sample: true }) }, "Start free", h("span", { class: "nudge" }, icon("arrow-right"))), h("button", { type: "button", class: "btn btn-lg link-like", onclick: () => deps.openEditor() }, "Open editor")),
        h("p", { class: "hero-note" }, "Free. No sign-up. Your CV stays in this browser."),
      ),
    ),
    h("div", { class: "hero-demo hero-enter", "data-stagger": "2" }, demoFrame, h("p", { class: "sample-note" }, "Jordan Rivera is a made-up person. Every demo on this page uses the same sample.")),
  );
  return { el, start };
};

/* ---------------- Proof strip ---------------- */
/** Honest stats, styled like Framer's logo row: centred, muted, spacious.
 *  Every number is computed from the code (template counts) or from the
 *  real sample ATS run. Nothing is invented. */
const createProof = (): HTMLElement => {
  const num = h("span", { class: "stat-num" }, "0");
  const label = h("span", { class: "stat-label" }, "ATS checks passed on the sample CV, run in your browser");
  const stat1 = h("button", { type: "button", class: "stat stat-button", "aria-haspopup": "dialog", "aria-expanded": "false" }, h("span", { class: "stat-value mono" }, num, h("span", { class: "stat-den" }, "/9")), label);
  let report: AtsReport | undefined;
  let inView = false;

  stat1.addEventListener("click", (e) => {
    const rows = report?.checks ?? [];
    openPopover(
      stat1,
      h(
        "div",
        null,
        h("h3", null, "The nine checks"),
        rows.length
          ? h("ul", { class: "mini-checks" }, ...rows.map((c) => h("li", null, h("span", { class: c.status === "pass" ? "dot local" : "dot warn", "aria-hidden": "true" }), `${c.label}`, h("span", { class: "sr-only" }, c.status === "pass" ? ": passed" : ": needs attention"))))
          : h("p", { class: "muted" }, "Still running. Text layer, standard headings, name, email, phone, dates, odd characters, single column, and length."),
      ),
      { align: "start", focus: (e as MouseEvent).detail === 0 },
    );
  });

  const show = (): void => {
    if (report && inView) countUp(num, report.passed);
  };
  let started = false;
  const compute = (): void => {
    if (started) return;
    started = true;
    runSampleAtsCheck()
      .then((r) => {
        report = r;
        show();
      })
      .catch(() => {
        num.textContent = "9";
        label.textContent = "checks run on every CV. Could not run the sample check just now";
      });
  };
  onceVisible(stat1, () => {
    inView = true;
    compute();
    show();
  }, 0.4);

  const templateCount = TEMPLATE_ORDER.length + PORTFOLIO_TEMPLATES.length;
  const el = h(
    "section",
    { class: "proof", "aria-label": "Proof" },
    h(
      "div",
      { class: "wrap proof-grid" },
      stat1,
      h("div", { class: "stat" }, h("span", { class: "stat-value mono" }, h("span", { class: "stat-num" }, "0")), h("span", { class: "stat-label" }, "CV copies stored on our servers. There's no database, and AI text isn't logged.")),
      h("div", { class: "stat" }, h("span", { class: "stat-value mono" }, h("span", { class: "stat-num" }, String(templateCount))), h("span", { class: "stat-label" }, "CV and portfolio templates, all built from your own details.")),
      h("div", { class: "stat" }, h("span", { class: "stat-value" }, icon("file-text"), h("span", { class: "stat-word" }, "Real-text PDF")), h("span", { class: "stat-label" }, "Real text you can select and search.")),
    ),
  );
  return el;
};

/* ---------------- Spotlight: your CV, as a website ---------------- */
/** The biggest section: a large framed browser window showing a real
 *  generated portfolio, auto-scrolling slowly once, with a small floating
 *  control panel beside it that visibly changes the site once through the
 *  templates (template → accent → dark/light). Pauses on hover; static
 *  under reduced motion. */
/** The loop's states derive from the template registry, so a template that
 *  does not exist yet never appears in the cycle. Blog Light is the only
 *  template that respects accent/mode, so it gets two states. */
const SPOTLIGHT_STATES: Array<{ template: PortfolioTemplateId; accent: string; mode: "light" | "dark" }> = (() => {
  const states: Array<{ template: PortfolioTemplateId; accent: string; mode: "light" | "dark" }> = [
    { template: "abrar-blog-light", accent: "#5b29fe", mode: "light" },
    { template: "abrar-blog-light", accent: "#0f5132", mode: "dark" },
  ];
  for (const t of PORTFOLIO_TEMPLATES) {
    if (t.id === "abrar-blog-light") continue;
    states.push({ template: t.id, accent: "#0f5132", mode: (t.id as string) === "dark-studio" ? "dark" : "light" });
  }
  return states;
})();
const SPOTLIGHT_STEP_MS = 4000;
/** The framed portfolio is traversed top to bottom in about a minute
 *  (60s at 60fps); the exact px/frame speed is derived from the framed
 *  document's height on load, so every template is fully traversed. */
const SPOTLIGHT_TRAVERSE_FRAMES = 60 * 60;

const createSpotlight = (deps: LandingDeps): { el: HTMLElement; start: () => void } => {
  const frame = h("iframe", { class: "spotlight-frame", title: "Sample portfolio website", srcdoc: "", sandbox: "allow-same-origin" }) as HTMLIFrameElement;
  const frameTitle = h("span", { class: "frame-title" }, "Blog, light");
  const frameWrap = h("div", { class: "hero-frame spotlight-frame-wrap" }, h("div", { class: "hero-frame-bar" }, frameTitle), frame);
  const templateRow = h("div", { class: "spotlight-control-row" });
  const accentRow = h("div", { class: "spotlight-control-row" });
  const modeRow = h("div", { class: "spotlight-control-row" });
  const panel = h(
    "div",
    { class: "spotlight-panel", "aria-label": "Portfolio controls" },
    h("p", { class: "spotlight-panel-label" }, "Template"),
    templateRow,
    h("p", { class: "spotlight-panel-label" }, "Accent"),
    accentRow,
    h("p", { class: "spotlight-panel-label" }, "Mode"),
    modeRow,
  );

  let state = 0;
  let paused = false;
  let visible = false;
  let scrollRaf = 0;
  /** Scroll position inside the framed portfolio, kept across template
   *  switches (see the load listener below). */
  let savedScroll = 0;
  /** px per animation frame; re-derived from the framed height on load. */
  let scrollSpeed = 0.4;

  const renderState = (i: number): void => {
    const s = SPOTLIGHT_STATES[i]!;
    frameTitle.textContent = PORTFOLIO_TEMPLATES.find((t) => t.id === s.template)?.name ?? s.template;
    const p = { ...samplePortfolio(), template: s.template, theme: { ...samplePortfolio().theme, accent: s.accent, mode: s.mode } };
    frameWrap.classList.add("spotlight-fading");
    window.setTimeout(() => {
      frame.srcdoc = renderPortfolioHtml(p, { fontBase: "/fonts", assets: {}, splash: false });
      frameWrap.classList.remove("spotlight-fading");
    }, 300);
    for (const [j, t] of PORTFOLIO_TEMPLATES.entries()) {
      const btn = templateRow.children[j] as HTMLButtonElement | undefined;
      btn?.setAttribute("aria-pressed", String(t.id === s.template));
    }
    for (const [j, a] of ["#5b29fe", "#0f5132", "#c2410c"].entries()) {
      const btn = accentRow.children[j] as HTMLButtonElement | undefined;
      btn?.setAttribute("aria-pressed", String(a === s.accent));
    }
    for (const [j, m] of ["light", "dark"].entries()) {
      const btn = modeRow.children[j] as HTMLButtonElement | undefined;
      btn?.setAttribute("aria-pressed", String(m === s.mode));
    }
  };

  for (const t of PORTFOLIO_TEMPLATES) {
    const btn = h("button", { type: "button", class: "spotlight-chip", "aria-pressed": "false", onclick: () => { state = SPOTLIGHT_STATES.findIndex((s) => s.template === t.id); if (state < 0) state = 0; renderState(state); } }, t.name);
    templateRow.append(btn);
  }
  for (const a of ["#5b29fe", "#0f5132", "#c2410c"]) {
    const btn = h("button", { type: "button", class: "spotlight-dot", style: `background:${a}`, "aria-label": `Accent ${a}`, "aria-pressed": "false", onclick: () => {
      const s = SPOTLIGHT_STATES[state]!;
      const next = SPOTLIGHT_STATES.findIndex((x) => x.template === s.template && x.accent === a);
      state = next >= 0 ? next : state;
      renderState(state);
    } });
    accentRow.append(btn);
  }
  for (const m of ["light", "dark"] as const) {
    const btn = h("button", { type: "button", class: "spotlight-chip", "aria-pressed": "false", onclick: () => {
      const s = SPOTLIGHT_STATES[state]!;
      const next = SPOTLIGHT_STATES.findIndex((x) => x.template === s.template && x.mode === m);
      state = next >= 0 ? next : state;
      renderState(state);
    } }, m === "light" ? "Light" : "Dark");
    modeRow.append(btn);
  }

  // A template switch reloads the framed document, which resets its scroll
  // to the top. Without this the frame would only ever show the hero: at
  // 0.4px/frame it advances ~96px in the 4s before the next switch, while
  // the sample portfolio is seven sections plus a footer. Restore the saved
  // position (clamped to the new template's height) and re-derive the speed
  // so the whole portfolio is traversed in about a minute.
  frame.addEventListener("load", () => {
    const doc = frame.contentDocument?.documentElement;
    if (!doc) return;
    const max = doc.scrollHeight - doc.clientHeight;
    if (max <= 0) return;
    doc.scrollTop = Math.min(savedScroll, max);
    scrollSpeed = max / SPOTLIGHT_TRAVERSE_FRAMES;
  });

  // Slow auto-scroll through the framed site, once, then it rests at the
  // bottom. The next frame is always scheduled first, so hovering (pause)
  // can never kill the scroll. It resumes on mouseleave.
  const autoScroll = (): void => {
    scrollRaf = window.requestAnimationFrame(autoScroll);
    if (paused || !visible || reducedMotion()) return;
    const doc = frame.contentDocument?.documentElement;
    if (!doc) return;
    const max = doc.scrollHeight - doc.clientHeight;
    if (max <= 0) return;
    const next = doc.scrollTop + scrollSpeed;
    if (next >= max) {
      doc.scrollTop = max;
      savedScroll = max;
      window.cancelAnimationFrame(scrollRaf);
      scrollRaf = 0;
      return;
    }
    doc.scrollTop = next;
    savedScroll = doc.scrollTop;
  };

  let started = false;
  const start = (): void => {
    if (started) return;
    started = true;
    renderState(0);
    if (reducedMotion()) return;
    if (typeof IntersectionObserver !== "undefined") {
      new IntersectionObserver((entries) => {
        for (const e of entries) {
          visible = e.isIntersecting;
          if (visible && !scrollRaf) scrollRaf = window.requestAnimationFrame(autoScroll);
        }
      }).observe(frameWrap);
    } else visible = true;
    const cycle = window.setInterval(() => {
      if (paused || !visible) return;
      if (state >= SPOTLIGHT_STATES.length - 1) {
        window.clearInterval(cycle);
        return;
      }
      state += 1;
      renderState(state);
    }, SPOTLIGHT_STEP_MS);
    frameWrap.addEventListener("mouseenter", () => { paused = true; });
    frameWrap.addEventListener("mouseleave", () => { paused = false; });
    panel.addEventListener("mouseenter", () => { paused = true; });
    panel.addEventListener("mouseleave", () => { paused = false; });
    scrollRaf = window.requestAnimationFrame(autoScroll);
  };

  const el = h(
    "section",
    { class: "section spotlight reveal", id: "portfolio", "aria-labelledby": "portfolio-title" },
    h(
      "div",
      { class: "wrap" },
      h("h2", { id: "portfolio-title", class: "spotlight-title" }, "Your CV, as a website."),
      h("p", { class: "lead sm" }, "Turn the same details into a one-page portfolio. Edit it, download it as a ZIP and host it where you like. It only goes online if you put it there."),
      h("div", { class: "spotlight-stage" }, frameWrap, panel),
      h("div", { class: "hero-cta" }, h("button", { type: "button", class: "btn btn-primary", onclick: () => deps.openPortfolio() }, "Build your portfolio", h("span", { class: "nudge" }, icon("arrow-right")))),
    ),
  );
  return { el, start };
};

/* ---------------- Templates gallery ---------------- */
/** Portfolio thumbnail sizing for the portfolio start-page switcher
 *  (portfolio.ts imports this): the 700px slice, scaled to the thumb.
 *  The landing + templates-page grids use fitPfThumbFixed (template-cards.ts)
 *  instead, which sizes to the fixed 4:3 aspect ratio. */
const PF_THUMB_WIDTH = 1200;
const PF_THUMB_SLICE = 700;

export const fitPfThumb = (thumb: HTMLElement, frame: HTMLIFrameElement): void => {
  const w = thumb.clientWidth;
  if (w <= 0) return;
  const scale = w / PF_THUMB_WIDTH;
  frame.style.setProperty("--pf-scale", String(scale));
  const docH = frame.contentDocument?.documentElement.scrollHeight ?? PF_THUMB_SLICE;
  frame.style.height = `${Math.max(docH, PF_THUMB_SLICE)}px`;
  thumb.style.height = `${PF_THUMB_SLICE * scale}px`;
};

/** Landing gallery (Stage 4): at most 8 cards: LANDING_CV_IDS +
 *  LANDING_PF_IDS (see template-cards.ts for the mix and why the tab
 *  counts divide evenly). The fourth CV slot follows the persisted
 *  template when it isn't featured, so the gallery always shows the
 *  template in use. Same card design as the full templates page:
 *  fixed-aspect real thumbnails, name + small tag only, no long
 *  descriptions, no orange creative notes on the cards (the warning is a
 *  tooltip on the creative card's icon), hover lift + Preview / Use
 *  template, and a "View all templates" link to /#/templates. */
const createTemplatesSection = (deps: LandingDeps): { el: HTMLElement; setTab: (tab: "all" | "cv" | "portfolio") => void } => {
  const grid = h("div", { class: "gallery-grid templates-grid" });
  const cvCards: HTMLElement[] = [];
  const pfCards: HTMLElement[] = [];
  const fits: Array<() => void> = [];

  const cbs = {
    onPreviewCv: (id: TemplateId) => deps.openEditor({ sample: true, template: id }),
    onUseCv: (id: TemplateId) => deps.openEditor({ template: id }),
    onPreviewPf: (_id: PortfolioTemplateId, p: PortfolioData) => {
      const url = URL.createObjectURL(new Blob([renderPortfolioHtml(p, { fontBase: "/fonts", assets: {}, splash: true })], { type: "text/html" }));
      window.open(url, "_blank", "noopener");
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    },
    onUsePf: () => deps.openPortfolio(),
  };

  // The fourth CV slot follows the persisted template when it isn't one of
  // the featured four, so the gallery always shows the template in use
  // (e.g. Mono Poster) instead of silently hiding it. The grid stays at
  // 8 cards. A 9th would orphan at 4 columns (see templates-stage4.test.ts).
  const persistedCv = loadDesign().template;
  const cvIds = LANDING_CV_IDS.includes(persistedCv)
    ? LANDING_CV_IDS
    : [...LANDING_CV_IDS.slice(0, 3), persistedCv];
  for (const id of cvIds) {
    const { card, fit } = buildCvCard(id, cbs, persistedCv === id);
    observeCardFit(card, fit);
    cvCards.push(card);
    fits.push(fit);
    grid.append(card);
  }

  for (const t of PORTFOLIO_TEMPLATES.filter((x) => LANDING_PF_IDS.includes(x.id))) {
    const { card, fit } = buildPfCard(t, cbs, loadPortfolio()?.template === t.id);
    observeCardFit(card, fit);
    pfCards.push(card);
    fits.push(fit);
    grid.append(card);
  }

  const fitAll = (): void => {
    for (const fit of fits) fit();
  };

  const tabs = h(
    "div",
    { class: "gallery-tabs", role: "tablist", "aria-label": "Template types" },
    ...(["all", "cv", "portfolio"] as const).map((tab) =>
      h("button", { type: "button", class: "gallery-tab", role: "tab", "aria-selected": String(tab === "all"), "data-tab": tab, onclick: () => setTab(tab) }, tab === "all" ? "All" : tab === "cv" ? "CV" : "Portfolio"),
    ),
  );

  const setTab = (tab: "all" | "cv" | "portfolio"): void => {
    for (const b of tabs.querySelectorAll<HTMLElement>(".gallery-tab")) b.setAttribute("aria-selected", String(b.getAttribute("data-tab") === tab));
    for (const c of cvCards) c.hidden = tab === "portfolio";
    for (const c of pfCards) c.hidden = tab === "cv";
    if (typeof requestAnimationFrame === "function") requestAnimationFrame(() => fitAll());
  };

  const el = h(
    "section",
    { class: "section reveal", id: "templates", "aria-labelledby": "templates-title" },
    h(
      "div",
      { class: "wrap" },
      h("h2", { id: "templates-title" }, "Templates for every CV."),
      h("p", { class: "lead sm" }, "Four templates built for parsers, five creative ones for people, and four portfolio templates that turn the same CV into a website. Every creative template has a one-click ATS-safe copy."),
      tabs,
      grid,
      h("div", { class: "templates-view-all" }, h("a", { class: "btn", href: "#/templates" }, "View all templates", h("span", { class: "nudge" }, icon("arrow-right")))),
    ),
  );

  // Size the miniatures once attached and whenever widths change. Measuring
  // only on mount leaves them blank or mis-scaled.
  if (typeof requestAnimationFrame === "function") requestAnimationFrame(() => fitAll());
  if (typeof document !== "undefined" && document.fonts) {
    void document.fonts.ready.then(() => fitAll());
  }
  if (typeof ResizeObserver !== "undefined") {
    const ro = new ResizeObserver(() => fitAll());
    ro.observe(grid);
  }
  if (typeof IntersectionObserver !== "undefined") {
    const io = new IntersectionObserver((entries) => { for (const e of entries) if (e.isIntersecting) fitAll(); }, { rootMargin: "200px" });
    io.observe(grid);
  }
  return { el, setTab };
};

/* ---------------- Feature loops (Pass 4 Stage 5) ---------------- */
/** One scripted play on a feature frame: ticks every 100ms from 0 while
 *  the frame is in view, pauses on hover, and rests on the final frame
 *  (loopMs - 1). Under reduced motion it renders the final frame at once.
 *  Mirrors the hero demo's loop (see createHero), except the hero keeps
 *  looping and this one plays once. `jumpTo` lets a click inside the
 *  frame move the play to that step, like the hero's Improve button, and
 *  the play continues from there to the end. */
type FrameLoop = { start: () => void; jumpTo: (t: number) => void };
const frameLoop = (frame: HTMLElement, loopMs: number, render: (t: number) => void): FrameLoop => {
  let clock = 0;
  let paused = false;
  let visible = false;
  let started = false;
  let done = false;
  let timer = 0;
  const tick = (): void => {
    if (paused || !visible || done) return;
    clock += 100;
    if (clock >= loopMs) {
      clock = loopMs - 1;
      done = true;
      window.clearInterval(timer);
      timer = 0;
    }
    render(clock);
  };
  const ensureTimer = (): void => {
    if (timer || reducedMotion()) return;
    timer = window.setInterval(tick, 100);
  };
  const start = (): void => {
    if (started) return;
    started = true;
    clock = 0;
    render(clock);
    if (typeof IntersectionObserver !== "undefined") {
      new IntersectionObserver((entries) => { for (const e of entries) visible = e.isIntersecting; }).observe(frame);
    } else visible = true;
    if (reducedMotion()) {
      render(loopMs - 1);
      return;
    }
    ensureTimer();
    frame.addEventListener("mouseenter", () => { paused = true; });
    frame.addEventListener("mouseleave", () => { paused = false; });
  };
  const jumpTo = (t: number): void => {
    clock = t;
    done = false;
    render(clock);
    ensureTimer();
  };
  onceVisible(frame, start, 0.2);
  return { start, jumpTo };
};

/* ---------------- Feature: Tailor to a job ---------------- */
/** 12s play-once: the job-post keywords light up in turn, the matching CV
 *  lines light up with them, and the score in the job post counts 0 to 67.
 *  No gauge, no chip rows. The score is one small number. */
const TAILOR_LOOP_MS = 12000;
const createTailor = (deps: LandingDeps): HTMLElement => {
  const cv = sampleCv();
  const firstRole = cv.experience[0];
  const highlight = (text: string): HTMLElement => {
    const words = ["Excel", "reports", "data", "dashboards"];
    const parts: Array<string | HTMLElement> = [];
    let rest = text;
    while (rest) {
      let earliest = -1;
      let found = "";
      for (const w of words) {
        const i = rest.toLowerCase().indexOf(w.toLowerCase());
        if (i >= 0 && (earliest < 0 || i < earliest)) { earliest = i; found = rest.slice(i, i + w.length); }
      }
      if (earliest < 0) { parts.push(rest); break; }
      if (earliest > 0) parts.push(rest.slice(0, earliest));
      parts.push(h("mark", { class: "kw-found kw-step" }, found));
      rest = rest.slice(earliest + found.length);
    }
    return h("span", null, ...parts);
  };
  const scoreNum = h("span", { class: "frame-score-num" }, "67");
  const frame = h(
    "div",
    { class: "hero-frame feature-frame tailor-loop" },
    h("div", { class: "hero-frame-bar" }, h("span", { class: "frame-title" }, "Tailor: Data analyst, Northwind Retail")),
    h(
      "div",
      { class: "feature-shot tailor-shot" },
      h(
        "div",
        { class: "job-post" },
        h("p", { class: "job-snippet-title" }, "Data analyst at Northwind Retail"),
        h("p", null, "We need someone who can query ", h("mark", { class: "kw-found kw-step" }, "SQL"), " databases, build ", h("mark", { class: "kw-missing kw-step" }, "Tableau"), " dashboards, and explain findings to stakeholders."),
        h("p", { class: "job-snippet-foot" }, h("span", { class: "kw-found kw-step" }, "SQL"), " found on your CV, ", h("span", { class: "kw-missing kw-step" }, "Tableau"), " missing"),
        h("p", { class: "job-score" }, "Match ", scoreNum, "%"),
      ),
      h(
        "div",
        { class: "tailor-cv" },
        h("p", { class: "tailor-cv-role" }, `${firstRole?.role ?? "Sales support assistant"} at ${firstRole?.company ?? "Northwind Retail"}`),
        h("ul", { class: "tailor-bullets" }, ...(firstRole?.bullets ?? []).map((b) => h("li", null, highlight(b)))),
        h("p", { class: "tailor-missing" }, h("span", { class: "tailor-missing-label" }, "Missing"), "Tableau, stakeholder management. Add it where it is true, inside a real bullet."),
      ),
    ),
  );
  const el = h(
    "section",
    { class: "section feature reveal", id: "tailor", "aria-labelledby": "tailor-title" },
    h(
      "div",
      { class: "wrap" },
      featureHead("tailor-title", "Know what the job is asking for.", "Paste a job post and see which of its keywords your CV already shows. The score is computed in your browser in plain code. No AI call is involved.", "Try the job match", () => deps.openEditor({ sample: true })),
      frame,
    ),
  );
  // The play lights the keywords up in reading order, then holds on the
  // full match (all highlights on, score 67).
  const steps = [...frame.querySelectorAll<HTMLElement>(".kw-step")];
  let scoreTicked = false;
  frameLoop(frame, TAILOR_LOOP_MS, (t) => {
    steps.forEach((s, i) => s.classList.toggle("is-on", t >= 800 + i * 600));
    if (t < 3000) {
      scoreTicked = false;
      scoreNum.textContent = "0";
    } else if (!scoreTicked) {
      scoreTicked = true;
      countBetween(scoreNum, 0, 67, 1200);
    }
  });
  return el;
};

/* ---------------- Feature: ATS view ---------------- */
/** 9s play-once: the real PDF read-back lines fade in in batches and the
 *  nine checks tick past one by one, ending on the real result. The data
 *  is the real sample run. The play only stages its reveal. */
const ATS_LOOP_MS = 9000;
const createAts = (): HTMLElement => {
  const linesBox = h("div", { class: "ats-readback" }, h("p", { class: "muted" }, "Running the checks…"));
  const checksBox = h("ul", { class: "ats-checks" }, h("li", { class: "muted" }, "Running the checks…"));
  const headNote = h("p", { class: "frame-note mono" }, "Checking…");
  const frame = h(
    "div",
    { class: "hero-frame feature-frame ats-loop" },
    h("div", { class: "hero-frame-bar" }, h("span", { class: "frame-title" }, "ATS view: sample CV.pdf"), headNote),
    h("div", { class: "feature-shot ats-shot" }, linesBox, checksBox),
  );
  let ran = false;
  const run = async (): Promise<void> => {
    if (ran) return;
    ran = true;
    try {
      const { analyzeAts } = await import("../../cv/ats");
      const { extractPdfText } = await import("../../cv/pdf-text");
      const { buildCvPdf } = await import("../../cv/pdf");
      const extract = await extractPdfText(buildCvPdf(sampleCv()).output("arraybuffer"));
      const report = analyzeAts({ text: extract.text, lines: extract.lines, pages: extract.pages });
      const total = report.checks.length;
      const lineEls = extract.lines.slice(0, 14).map((l) => h("p", { class: "ats-line" }, l.text || " "));
      if (extract.lines.length > 14) lineEls.push(h("p", { class: "ats-line muted small" }, `… ${extract.lines.length - 14} more lines, as the parser reads them.`));
      linesBox.replaceChildren(...lineEls);
      checksBox.replaceChildren(
        ...report.checks.map((c) => h("li", { class: "ats-check" }, h("span", { class: c.status === "pass" ? "dot local" : "dot warn", "aria-hidden": "true" }), h("span", { class: "ats-check-label" }, c.label), h("span", { class: "ats-check-status" }, c.status === "pass" ? "Pass" : "Needs attention"))),
      );
      const checkEls = [...checksBox.querySelectorAll<HTMLElement>(".ats-check")];
      // Stage the reveal, then hold on the real result. It plays once from
      // the start when the frame scrolls into view.
      frameLoop(frame, ATS_LOOP_MS, (t) => {
        lineEls.forEach((l, i) => l.classList.toggle("is-on", t >= 800 + i * 350));
        const revealed = checkEls.filter((_, i) => t >= 1500 + i * 600).length;
        checkEls.forEach((c, i) => c.classList.toggle("is-on", t >= 1500 + i * 600));
        headNote.textContent = revealed >= total ? `${report.passed}/${total} checks passed` : `Checking… ${revealed}/${total}`;
      });
    } catch {
      headNote.textContent = "Checks unavailable";
      linesBox.replaceChildren(h("p", { class: "muted" }, "Could not run the sample check just now."));
      checksBox.replaceChildren(h("li", { class: "muted" }, "The nine checks: text layer, standard headings, name, email, phone, dates, odd characters, single column, length."));
    }
  };
  const el = h(
    "section",
    { class: "section feature reveal", id: "ats", "aria-labelledby": "ats-title" },
    h(
      "div",
      { class: "wrap" },
      featureHead("ats-title", "A document a parser can read.", "No tables, no icons, no text boxes. The PDF has a real text layer, one column and the headings applicant tracking systems expect."),
      frame,
      h("p", { class: "sample-note" }, "The checks run on the real PDF, in your browser."),
    ),
  );
  onceVisible(el, () => void run(), 0.2);
  return el;
};

/* ---------------- Feature: privacy ledger ---------------- */
const KIND: Record<string, { cls: string; dot: string; label: string }> = {
  cloud: { cls: "tag cloud", dot: "dot cloud", label: "Sent to AI" },
};

/* ---------------- Feature: privacy ledger ---------------- */
/** 8s play-once: the highlight moves between the two real sample rows
 *  while the first row's payload, the exact redacted text sent, stays
 *  open, and its gold placeholders pulse. The play never opens or closes
 *  a detail row, so the frame never changes height under the page below
 *  it. */
const LEDGER_LOOP_MS = 8000;
const createLedgerSection = (): HTMLElement => {
  const body = h("tbody");
  const rows: Array<{ btn: HTMLButtonElement | null; detail: HTMLElement | null; tr: HTMLElement }> = [];
  // The first row with a payload starts expanded, so the redacted text
  // being sent is visible without a click.
  let firstOpen = true;
  for (const row of SAMPLE_LEDGER) {
    const k = KIND[row.kind]!;
    const size = row.payload ? `${bytes(row.payload).toLocaleString("en-US")} bytes, ${row.removed.length} removed` : "0 bytes sent";
    const detailId = `detail-${row.id}`;
    const open = Boolean(row.payload) && firstOpen;
    if (row.payload) firstOpen = false;
    const status = h("span", { class: k.cls }, h("span", { class: k.dot, "aria-hidden": "true" }), k.label);
    const first = row.payload
      ? h("button", { type: "button", class: "row-toggle", "aria-expanded": String(open), "aria-controls": detailId }, icon("chevron-right"), status)
      : h("span", { class: "row-static" }, status);
    const tr = h("tr", { class: row.kind === "cloud" ? "row-cloud" : "" }, h("td", null, first), h("td", null, row.task), h("td", { class: "mono" }, row.time), h("td", { class: "mono" }, size));
    body.append(tr);
    let detail: HTMLElement | null = null;
    if (row.payload) {
      detail = h("tr", { id: detailId, class: "detail-row", hidden: !open }, h("td", { colspan: 4 }, h("p", { class: "mono" }, `Exact text sent. Removed first: ${row.removed.join(", ")}. Placeholders are shown in gold.`), payloadView(row.payload)));
      body.append(detail);
    }
    rows.push({ btn: row.payload ? (first as HTMLButtonElement) : null, detail, tr });
  }
  const frame = h("div", { class: "hero-frame feature-frame ledger-loop" }, h("div", { class: "feature-shot ledger-shot" }, h("div", { class: "table-wrap ledger-frame-table" }, h("table", { class: "ledger-table" }, h("caption", { class: "sr-only" }, "Sample privacy ledger entries"), h("thead", null, h("tr", null, h("th", { scope: "col" }, "Status"), h("th", { scope: "col" }, "Task"), h("th", { scope: "col" }, "Time"), h("th", { scope: "col" }, "Sent"))), body))));
  const el = h(
    "section",
    { class: "section feature reveal", id: "privacy", "aria-labelledby": "ledger-title" },
    h(
      "div",
      { class: "wrap" },
      featureHead("ledger-title", "Every AI call, on the record.", "The privacy ledger lists every AI action in the app with the exact text that was sent to the AI model, after your details were replaced."),
      h("p", { class: "sample-note" }, "Your own ledger lists your own actions."),
      frame,
    ),
  );
  // The highlight ends on the first row, so the reduced-motion final frame
  // agrees with the open detail: row one highlighted, its payload shown.
  // The gold placeholders in the open payload pulse gently (opacity
  // only, JS-driven like the rest of the loop).
  const phMarks = [...frame.querySelectorAll<HTMLElement>(".payload mark.ph")];
  const loop = frameLoop(frame, LEDGER_LOOP_MS, (t) => {
    const active = t < 3000 || t >= 6000 ? 0 : 1;
    rows.forEach((r, i) => r.tr.classList.toggle("is-live", i === active));
    const pulse = reducedMotion() ? 1 : 0.775 + 0.225 * Math.sin((t / 2400) * Math.PI * 2);
    phMarks.forEach((m) => { m.style.opacity = String(pulse); });
  });
  // A click still toggles its detail and jumps the play to that row.
  rows.forEach((r, i) => {
    if (!r.btn || !r.detail) return;
    const btn = r.btn;
    const detail = r.detail;
    btn.addEventListener("click", () => {
      const open = btn.getAttribute("aria-expanded") !== "true";
      btn.setAttribute("aria-expanded", String(open));
      detail.hidden = !open;
      loop.jumpTo(i === 0 ? 0 : 3000);
    });
  });
  return el;
};

/* ---------------- Feature: cover letter ---------------- */
/** 12s play-once: the letter types itself inside the editor, greeting,
 *  body, signature, then holds, with the caret blinking after the last
 *  word. */
const COVER_LOOP_MS = 12000;
/** The letter, as [text, first-typed-at (ms), ms per character]. */
const COVER_LINES: Array<{ text: string; start: number; rate: number }> = [
  { text: "Dear hiring team,", start: 500, rate: 30 },
  { text: "I spent the last two years turning messy sales data into weekly reports the team actually reads. I would like to do the same for Northwind Retail.", start: 1500, rate: 22 },
  { text: "Jordan Rivera", start: 6000, rate: 40 },
];
const createCoverLetterSection = (): HTMLElement => {
  const caret = h("span", { class: "cover-caret", "aria-hidden": "true" });
  const paras = COVER_LINES.map((l) => h("p", null, l.text));
  const frame = h(
    "div",
    { class: "hero-frame feature-frame cover-loop" },
    h("div", { class: "hero-frame-bar" }, h("span", { class: "frame-title" }, "Cover letter: Northwind Retail")),
    h(
      "div",
      { class: "feature-shot cover-shot" },
      h("div", { class: "cover-paper" },
        h("div", { class: "cover-meta" }, h("p", null, h("strong", null, "To: "), "Hiring team at Northwind Retail"), h("p", null, h("strong", null, "Subject: "), "Data analyst application")),
        h("div", { class: "cover-draft" }, ...paras),
      ),
    ),
  );
  const el = h(
    "section",
    { class: "section feature reveal", id: "cover-letter", "aria-labelledby": "cover-title" },
    h(
      "div",
      { class: "wrap" },
      featureHead("cover-title", "A cover letter that matches.", "The same job post, the same bullets. A short letter in your voice, drafted from the CV you already wrote. Edit every line before you send it."),
      frame,
    ),
  );
  // Types the letter, then holds on the finished draft. It plays once from
  // the start when the frame scrolls into view. The caret blinks from the
  // clock (opacity only); static under reduced motion.
  frameLoop(frame, COVER_LOOP_MS, (t) => {
    let target: HTMLElement | null = null;
    paras.forEach((p, i) => {
      const line = COVER_LINES[i]!;
      const typed = t < line.start ? 0 : Math.min(line.text.length, Math.floor((t - line.start) / line.rate));
      p.textContent = line.text.slice(0, typed);
      if (typed > 0) target = p;
    });
    (target ?? paras[0]!).append(caret);
    caret.style.opacity = reducedMotion() || t % 1100 < 550 ? "1" : "0";
  });
  return el;
};

/* ---------------- How it works ---------------- */
const createHow = (): HTMLElement => {
  const step = (n: string, title: string, text: string, visual: HTMLElement): HTMLElement =>
    h(
      "li",
      { class: "how-step" },
      h("span", { class: "step-n", "aria-hidden": "true" }, n),
      h("h3", null, title),
      h("p", { class: "muted" }, text),
      visual,
    );
  const el = h(
    "section",
    { class: "section reveal", id: "how", "aria-labelledby": "how-title" },
    h(
      "div",
      { class: "wrap" },
      h("h2", { id: "how-title" }, "Three steps, all in your browser."),
      h(
        "ol",
        { class: "how-grid" },
        step("01", "Paste a job post", "Paste a job post. See the skills it asks for that your CV doesn't show yet.", h("div", { class: "mini job-snippet" },
          h("p", { class: "job-snippet-title" }, "Data analyst at Northwind Retail"),
          h("p", null, "We need someone who can query ", h("mark", { class: "kw-found" }, "SQL"), " databases, build ", h("mark", { class: "kw-missing" }, "Tableau"), " dashboards, and explain findings to stakeholders."),
          h("p", { class: "job-snippet-foot" }, h("span", { class: "kw-found" }, "SQL"), " found on your CV, ", h("span", { class: "kw-missing" }, "Tableau"), " missing"),
        )),
        step("02", "Rewrite your bullets", "Each rewrite comes with a badge for where it ran, and never an invented number.", h("div", { class: "mini" }, h("p", { class: "old" }, "worked on weekly reports"), h("p", { class: "new" }, "Produced weekly reports, improving results by [metric]"), h("p", { class: "muted small" }, "Metric placeholders are never invented."))),
        step("03", "Export an ATS-safe PDF", "One column, standard headings and real text, checked the way a parser reads it.", h("div", { class: "mini" }, ...["Single column", "Standard headings", "Selectable text"].map((t) => h("p", { class: "mini-check" }, icon("circle-check"), t)))),
      ),
    ),
  );
  return el;
};

/* ---------------- FAQ ---------------- */
const FAQ: Array<[string, string]> = [
  ["Is it really free?", "Yes. There is no account and no paywall on the PDF. The AI runs on a shared free quota; if it is busy or used up, AI actions pause for a while and the editor, preview and PDF keep working."],
  ["What happens if I close the tab?", "Your CV is saved in this browser and is there when you come back. Clearing site data, or using a private window, removes it, so download a JSON backup from My data if it matters."],
  ["What exactly goes to the AI?", "Only the text of an AI action (Improve, Summary, Tailor), sent through this site's server to an AI model via OpenRouter. Your name, email, phone, links and address are replaced with placeholders first. That removal is best-effort, which is why the privacy ledger shows the exact text sent."],
  ["Will this pass an ATS?", "We cannot promise any one system. The PDF is a single column with real text and standard headings, and the ATS view shows what a parser extracts from it, with nine checks. Some systems behave differently."],
  ["Can I import my LinkedIn PDF?", "Not yet. Today you type or paste your details. You can restore a JSON backup, but only one exported from this app."],
];

const createFaq = (): HTMLElement => {
  const items = FAQ.map(([q, a]) => {
    const body = h("div", { class: "faq-body" }, h("p", null, a));
    const d = h("details", { class: "faq-item" }, h("summary", null, h("span", null, q), icon("chevron-down")), body) as HTMLDetailsElement;
    return d;
  });
  const el = h("section", { class: "section reveal", id: "faq", "aria-labelledby": "faq-title" }, h("div", { class: "wrap faq-wrap" }, h("p", { class: "eyebrow" }, "FAQ"), h("h2", { id: "faq-title" }, "Questions people ask."), h("div", { class: "faq" }, ...items)));
  return el;
};

/* ---------------- Closing call to action ---------------- */
const createCta = (deps: LandingDeps): HTMLElement => {
  const el = h(
    "section",
    { class: "cta-band", "aria-labelledby": "cta-title" },
    h(
      "div",
      { class: "wrap cta-inner" },
      h("p", { class: "eyebrow" }, "Get started"),
      h("h2", { id: "cta-title" }, "Try it on your own bullets."),
      h("p", null, "Start with the sample CV or paste in your own. Nothing to sign up for, and the privacy ledger shows exactly what is sent."),
      h("div", { class: "row" }, h("button", { type: "button", class: "btn btn-lg btn-invert", onclick: () => deps.openEditor({ sample: true }) }, "Start with a sample CV", h("span", { class: "nudge" }, icon("arrow-right"))), h("button", { type: "button", class: "link-btn", onclick: () => deps.openEditor() }, "or start from scratch", icon("arrow-right"))),
    ),
  );
  return el;
};

/* ---------------- Footer ---------------- */
const createFooter = (deps: LandingDeps): HTMLElement => {
  const goTab = (tab: GalleryTab) => (): void => {
    deps.openTemplates(tab);
  };
  const col = (label: string, links: Array<{ label: string; onClick?: () => void; href?: string }>): HTMLElement =>
    h(
      "nav",
      { class: "footer-col", "aria-label": label },
      h("h3", null, label),
      h("ul", { class: "footer-links" }, ...links.map((l) =>
        h("li", null, l.href
          ? h("a", { href: l.href, rel: "noopener" }, l.label)
          : h("button", { type: "button", class: "footer-link", onclick: l.onClick }, l.label)),
      )),
    );
  return h(
    "footer",
    { class: "site-footer" },
    h(
      "div",
      { class: "wrap footer-grid" },
      h("div", { class: "footer-brand" }, h("a", { class: "brand-btn", href: "#/", "aria-label": "AI CV Coach, top of page" }, brandMark(), h("span", { class: "wordmark" }, "AI CV Coach")), h("p", { class: "footer-note" }, "Free CV maker with an AI coach. Your CV stays in your browser.")),
      col("Product", [
        { label: "How it works", onClick: () => scrollToId("how") },
        { label: "Tailor to a job", onClick: () => scrollToId("tailor") },
        { label: "ATS view", onClick: () => scrollToId("ats") },
        { label: "Privacy ledger", onClick: () => scrollToId("privacy") },
        { label: "Cover letter", onClick: () => scrollToId("cover-letter") },
      ]),
      col("Templates", [
        { label: "CV templates", onClick: goTab("cv") },
        { label: "Portfolio templates", onClick: goTab("portfolio") },
        { label: "All templates", onClick: goTab("all") },
        { label: "Portfolio", onClick: () => scrollToId("portfolio") },
      ]),
    ),
    h(
      "div",
      { class: "wrap footer-bottom" },
      h("span", null, "© 2026 AI CV Coach"),
      h("span", { class: "footer-status" }, h("span", { class: "dot local", "aria-hidden": "true" }), "Free. No sign-up. Your CV stays in this browser."),
    ),
  );
};

/** Landing page: the first view for new visitors. Shares tokens and components with the editor. */
export const createLanding = (deps: LandingDeps): { el: HTMLElement; start: () => void } => {
  const hero = createHero(deps);
  const templates = createTemplatesSection(deps);
  const spotlight = createSpotlight(deps);
  const nav = createNav(deps);
  const el = h(
    "div",
    { class: "landing-view", hidden: true },
    h("a", { class: "skip-link", href: "#landing-main", onclick: (e: Event) => { e.preventDefault(); document.getElementById("landing-main")?.focus(); } }, "Skip to content"),
    nav.el,
    // The mobile menu sheet lives at the view root, not inside the header
    // (see createNav: the header's backdrop-filter would clip it).
    nav.menuEl,
    h("main", { id: "landing-main", tabindex: -1 }, hero.el, createProof(), spotlight.el, templates.el, createTailor(deps), createAts(), createLedgerSection(), createCoverLetterSection(), createHow(), createFaq(), createCta(deps)),
    createFooter(deps),
  );

  // Scroll reveal: CSS scroll-driven when supported (see motion.css), else
  // an IntersectionObserver fallback that adds .in. Runs once, on first show.
  let revealWired = false;
  let enteredTimer: number | undefined;
  const start = (): void => {
    hero.start();
    spotlight.start();
    // The hero entrance plays once, on first paint. Unhiding the view
    // (display:none) restarts CSS animations, so without this every return
    // to the landing replayed the entrance from opacity 0 and the hero sat
    // blank for ~1s. The longest entrance is 600ms + 240ms stagger; mark
    // the landing entered after 1000ms and the animation no longer applies.
    if (enteredTimer === undefined) {
      enteredTimer = window.setTimeout(() => el.classList.add("hero-entered"), 1000);
    }
    if (revealWired) return;
    revealWired = true;
    const scrollDriven = typeof CSS !== "undefined" && CSS.supports("animation-timeline: view()");
    if (scrollDriven) return;
    for (const section of el.querySelectorAll<HTMLElement>(".reveal")) onceVisible(section, () => section.classList.add("in"));
  };

  return { el, start };
};
