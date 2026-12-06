import { h, clear } from "./dom";
import { icon, brandMark } from "./icons";
import { renderPreview } from "./preview";
import { fitThumbs } from "./template-gallery";
import { TEMPLATE_META, TEMPLATE_ORDER } from "../cv/templates";
import type { TemplateId } from "../cv/design";
import { DEFAULT_DESIGN, loadDesign } from "../cv/design";
import { loadPortfolio } from "../portfolio/storage";
import { sampleCv } from "../cv/sample";
import { PORTFOLIO_TEMPLATES } from "../portfolio/types";
import type { PortfolioData, PortfolioTemplateId } from "../portfolio/types";
import { renderPortfolioHtml } from "../portfolio/render";
import { ALL_TEMPLATE_ITEMS, CREATIVE_WARNING, buildCvCard, buildPfCard, filterTemplateItems, observeCardFit } from "./template-cards";
import type { GalleryTab, TemplateListItem } from "./template-cards";

export type TemplatesPageDeps = {
  /** Open the editor, optionally loading the sample CV first (and a template). */
  openEditor: (opts?: { sample?: boolean; template?: TemplateId }) => void;
  /** Open the portfolio start page with this template pre-selected. */
  openPortfolio: (template?: PortfolioTemplateId) => void;
};

export type TemplatesPage = {
  el: HTMLElement;
  /** Show the page (keeps the current tab unless one is given). */
  open: (tab?: GalleryTab) => void;
  setTab: (tab: GalleryTab) => void;
};

/**
 * Full templates page (/#/templates, Framer /templates style): filter tabs
 * All / CV / Portfolio, a search field (name or tag), a grid of ALL CV +
 * portfolio templates with the same card design as the landing gallery,
 * and a preview modal with a large preview, template info, the
 * creative-template warning, and a Use template button that enters the
 * right editor with that template selected.
 */
export const createTemplatesPage = (deps: TemplatesPageDeps): TemplatesPage => {
  const grid = h("div", { class: "gallery-grid templates-grid templates-page-grid" });
  const emptyState = h("p", { class: "templates-empty muted", hidden: true }, "No templates match that search.");
  const search = h("input", {
    type: "search",
    class: "templates-search",
    placeholder: "Search templates…",
    "aria-label": "Search templates by name or tag",
    oninput: () => applyFilter(),
  }) as HTMLInputElement;

  let tab: GalleryTab = "all";
  const cards: Array<{ item: TemplateListItem; card: HTMLElement; fit: () => void }> = [];

  /* ---------------- Preview modal ---------------- */
  const modalRoot = h("div", { class: "tpl-modal-root", hidden: true });
  const modalPanel = h("div", { class: "tpl-modal-panel", role: "dialog", "aria-modal": "true", "aria-labelledby": "tpl-modal-title" });
  const modalBody = h("div", { class: "tpl-modal-body" });
  const modalFoot = h("div", { class: "tpl-modal-foot" });
  const closeBtn = h("button", { type: "button", class: "btn btn-quiet btn-icon", "aria-label": "Close preview", onclick: () => closeModal() }, icon("x"));
  modalPanel.append(h("div", { class: "tpl-modal-head" }, h("h2", { id: "tpl-modal-title" }, ""), closeBtn), modalBody, modalFoot);
  modalRoot.append(h("div", { class: "tpl-modal-scrim", onclick: () => closeModal() }), modalPanel);
  let opener: Element | null = null;

  const onModalKey = (e: KeyboardEvent): void => {
    if (e.key === "Escape") {
      e.stopPropagation();
      closeModal();
    }
  };

  function openModal(): void {
    if (!modalRoot.hidden) return;
    opener = document.activeElement;
    modalRoot.hidden = false;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onModalKey, true);
    closeBtn.focus();
  }
  function closeModal(): void {
    if (modalRoot.hidden) return;
    modalRoot.hidden = true;
    document.body.style.overflow = "";
    document.removeEventListener("keydown", onModalKey, true);
    if (opener instanceof HTMLElement) opener.focus();
    opener = null;
  }

  const setModalTitle = (title: string): void => {
    (modalPanel.querySelector("#tpl-modal-title") as HTMLElement).textContent = title;
  };

  /** Large CV preview: the real paper at modal width, full height, scrollable. */
  const openCvModal = (id: TemplateId): void => {
    const meta = TEMPLATE_META[id];
    setModalTitle(meta.name);
    clear(modalBody);
    clear(modalFoot);
    const previewWrap = h("div", { class: "tpl-modal-preview" });
    const thumb = h("div", { class: "template-thumb" });
    const paper = h("div", { class: "paper", "aria-hidden": "true" });
    thumb.append(paper);
    previewWrap.append(thumb);
    renderPreview(paper, sampleCv(), { ...DEFAULT_DESIGN, template: id });
    modalBody.append(
      previewWrap,
      h("p", { class: "template-card-tag" }, meta.family === "creative" ? "Creative" : "ATS-safe"),
      h("p", { class: "tpl-modal-desc" }, meta.blurb),
    );
    if (meta.family === "creative") {
      modalBody.append(h("p", { class: "tpl-modal-warning" }, CREATIVE_WARNING));
      if (meta.atsCopy) {
        modalFoot.append(
          h("button", { type: "button", class: "btn", onclick: () => { closeModal(); deps.openEditor({ template: meta.atsCopy as TemplateId }); } }, `Make an ATS-safe copy (${TEMPLATE_META[meta.atsCopy].name})`),
        );
      }
    }
    modalFoot.append(h("button", { type: "button", class: "btn btn-primary", onclick: () => { closeModal(); deps.openEditor({ template: id }); } }, "Use template"));
    openModal();
    if (typeof requestAnimationFrame === "function") requestAnimationFrame(() => fitThumbs(previewWrap));
    if (typeof document !== "undefined" && document.fonts) {
      void document.fonts.ready.then(() => { if (!modalRoot.hidden) fitThumbs(previewWrap); });
    }
  };

  /** Large portfolio preview: the real site in a scrollable frame. */
  const openPfModal = (id: PortfolioTemplateId, p: PortfolioData): void => {
    const t = PORTFOLIO_TEMPLATES.find((x) => x.id === id) ?? PORTFOLIO_TEMPLATES[0]!;
    setModalTitle(t.name);
    clear(modalBody);
    clear(modalFoot);
    const previewWrap = h("div", { class: "tpl-modal-preview tpl-modal-preview-pf" });
    const frame = h("iframe", { class: "pf-template-frame tpl-modal-frame", title: `Sample portfolio website, ${t.name} template`, srcdoc: renderPortfolioHtml({ ...p, template: id }, { fontBase: "/fonts", assets: {}, splash: false }), sandbox: "allow-same-origin" }) as HTMLIFrameElement;
    previewWrap.append(frame);
    modalBody.append(
      previewWrap,
      h("p", { class: "template-card-tag" }, "Portfolio"),
      h("p", { class: "tpl-modal-desc" }, t.description),
    );
    modalFoot.append(h("button", { type: "button", class: "btn btn-primary", onclick: () => { closeModal(); deps.openPortfolio(id); } }, "Use template"));
    const fit = (): void => {
      const w = previewWrap.clientWidth;
      if (w <= 0) return;
      frame.style.setProperty("--pf-scale", String(w / 1200));
    };
    frame.addEventListener("load", fit);
    openModal();
    if (typeof requestAnimationFrame === "function") requestAnimationFrame(fit);
    if (typeof ResizeObserver !== "undefined") {
      const ro = new ResizeObserver(fit);
      ro.observe(previewWrap);
    }
  };

  /* ---------------- Grid ---------------- */
  const cbs = {
    onPreviewCv: openCvModal,
    onUseCv: (id: TemplateId) => deps.openEditor({ template: id }),
    onPreviewPf: (id: PortfolioTemplateId, p: PortfolioData) => openPfModal(id, p),
    onUsePf: (id: PortfolioTemplateId) => deps.openPortfolio(id),
  };
  for (const id of TEMPLATE_ORDER) {
    const { card, fit } = buildCvCard(id, cbs, loadDesign().template === id);
    observeCardFit(card, fit);
    cards.push({ item: ALL_TEMPLATE_ITEMS.find((it) => it.kind === "cv" && it.id === id)!, card, fit });
    grid.append(card);
  }
  for (const t of PORTFOLIO_TEMPLATES) {
    const { card, fit } = buildPfCard(t, cbs, loadPortfolio()?.template === t.id);
    observeCardFit(card, fit);
    cards.push({ item: ALL_TEMPLATE_ITEMS.find((it) => it.kind === "portfolio" && it.id === t.id)!, card, fit });
    grid.append(card);
  }

  const fitAll = (): void => {
    for (const c of cards) if (!c.card.hidden) c.fit();
  };

  const applyFilter = (): void => {
    const visible = new Set(filterTemplateItems(ALL_TEMPLATE_ITEMS, tab, search.value).map((it) => `${it.kind}:${it.id}`));
    for (const c of cards) c.card.hidden = !visible.has(`${c.item.kind}:${c.item.id}`);
    emptyState.hidden = visible.size > 0;
    if (typeof requestAnimationFrame === "function") requestAnimationFrame(fitAll);
  };

  const tabs = h(
    "div",
    { class: "gallery-tabs", role: "tablist", "aria-label": "Template types" },
    ...(["all", "cv", "portfolio"] as const).map((t) =>
      h("button", { type: "button", class: "gallery-tab", role: "tab", "aria-selected": String(t === "all"), "data-tab": t, onclick: () => setTab(t) }, t === "all" ? "All" : t === "cv" ? "CV" : "Portfolio"),
    ),
  );

  const setTab = (next: GalleryTab): void => {
    tab = next;
    for (const b of tabs.querySelectorAll<HTMLElement>(".gallery-tab")) b.setAttribute("aria-selected", String(b.getAttribute("data-tab") === next));
    applyFilter();
  };

  const el = h(
    "div",
    { class: "templates-page", hidden: true },
    h(
      "header",
      { class: "nav templates-page-nav" },
      h(
        "div",
        { class: "nav-inner wrap" },
        h("a", { class: "brand-btn", href: "#/", "aria-label": "AI CV Coach, back to the intro" }, brandMark(), h("span", { class: "wordmark" }, "AI CV Coach")),
        h("nav", { class: "nav-links", "aria-label": "Primary" }, h("button", { type: "button", class: "nav-link nav-open", onclick: () => deps.openEditor() }, "Open editor"), h("button", { type: "button", class: "btn btn-pill btn-primary", onclick: () => deps.openEditor({ sample: true }) }, "Start free")),
      ),
    ),
    h(
      "main",
      { class: "wrap templates-page-main", tabindex: -1 },
      h("h1", null, "Templates."),
      h("p", { class: "lead sm" }, "Every template in one place. Nine CVs and four portfolio sites. Preview any of them, then use it with your own details."),
      h("div", { class: "templates-controls" }, search, tabs),
      grid,
      emptyState,
    ),
    modalRoot,
  );

  // Observers are wired once: open() runs on every visit to the page.
  let observersWired = false;
  const open = (nextTab?: GalleryTab): void => {
    if (nextTab) setTab(nextTab);
    else applyFilter();
    if (typeof requestAnimationFrame === "function") requestAnimationFrame(fitAll);
    if (observersWired) return;
    observersWired = true;
    if (typeof document !== "undefined" && document.fonts) {
      void document.fonts.ready.then(fitAll);
    }
    if (typeof ResizeObserver !== "undefined") {
      const ro = new ResizeObserver(fitAll);
      ro.observe(grid);
    }
    if (typeof IntersectionObserver !== "undefined") {
      const io = new IntersectionObserver((entries) => { for (const e of entries) if (e.isIntersecting) fitAll(); }, { rootMargin: "200px" });
      io.observe(grid);
    }
  };

  return { el, open, setTab };
};
