import { h, clear, switchControl, emptyState } from "./dom";
import { brandMark, icon } from "./icons";
import { createAppBar, modeSwitch } from "./shell";
import type { AppBar } from "./shell";
import { toggleTheme } from "./theme";
import { openPopover } from "./popover";
import { dismissToasts, toast } from "./toast";
import { suggestionCard } from "./suggestion";
import { downloadText } from "./download";
import { emptyPortfolio, emptyPortfolioCertificate, emptyPortfolioEducation, emptyPortfolioExperience, emptyPortfolioProject, emptyPortfolioTestimonial, emptySkillGroup, ACCENT_PRESETS, PORTFOLIO_SECTION_LABELS, PORTFOLIO_TEMPLATES, portfolioSectionComplete, resolvePortfolioOrder, validatePortfolio, } from "../portfolio/types";
import type { PortfolioData, PortfolioProject, PortfolioSectionId, PortfolioTemplateId } from "../portfolio/types";
import { loadPortfolio, savePortfolio, sanitizePortfolio } from "../portfolio/storage";
import { cvToPortfolio, extractContacts, parseCaseStudy, portfolioAiText, portfolioCaseStudyInput, portfolioOrderInput } from "../portfolio/map";
import { createPhotoStore, fileToPhotoBlob, photoKeyFor } from "../portfolio/photos";
import type { PhotoStore } from "../portfolio/photos";
import { buildPortfolioZip } from "../portfolio/zip";
import { renderCaseStudyHtml, renderPortfolioHtml, slugify } from "../portfolio/render";
import { fitPfThumb } from "./landing/landing";
import { minimalPortfolio, samplePortfolio } from "../portfolio/sample";
import { extractContacts as cvExtractContacts, importJsonToCv, parseJsonResume, prepareImportText, summarizeImport } from "../cv/import";
import { isCvEmpty } from "../cv/types";
import type { CvData } from "../cv/types";
import type { TaskKind } from "../ai/types";
import type { RunResult } from "./tailor";
import { newId } from "../cv/types";
import type { Ledger } from "../ai/ledger";

export type PortfolioDeps = {
  getCv: () => CvData;
  run: (task: TaskKind, input: string) => Promise<RunResult>;
  openLedger: (entryId?: string) => void;
  goEditor: () => void;
  goLanding: () => void;
  ledger: Ledger;
};

export type PortfolioView = {
  el: HTMLElement;
  renderAll: () => void;
  /** Opens the start screen, or the editor when a portfolio is already saved.
   *  A template pre-selects it on the start page (ignored when saved). */
  open: (template?: PortfolioTemplateId) => void;
};

type Mode = "start" | "wizard" | "editor";

/** Device widths the preview toggle renders at (px). 1200 is the rendered site's max content width. */
export const PREVIEW_DEVICE_WIDTHS = { desktop: 1200, tablet: 768, mobile: 390 } as const;
export type PreviewDevice = keyof typeof PREVIEW_DEVICE_WIDTHS;

/**
 * Size for the preview iframe: render at the device width, scaled down to
 * fit the preview column. The column is ~510px wide, so without scaling the
 * 768px tablet frame was clamped to the column and looked identical to
 * desktop, and the 510px "desktop" frame showed the site's <=720px mobile
 * layout. Pure, so it is unit-testable.
 */
export const previewFrameSize = (wrapWidth: number, wrapHeight: number, deviceWidth: number): { width: number; height: number; scale: number } => {
  const scale = Math.min(1, wrapWidth / deviceWidth);
  return { width: deviceWidth, height: Math.round(wrapHeight / scale), scale };
};

const WIZARD_STEPS = ["Basics", "Contact & links", "Skills", "Experience", "Projects", "Education", "Extras"] as const;

const input = (value: string, onInput: (v: string) => void, opts: { label: string; placeholder?: string; type?: string } = { label: "" }): HTMLElement => {
  const id = `pf-${newId()}`;
  const el = h("input", {
    id, type: opts.type ?? "text", value, placeholder: opts.placeholder ?? "",
    oninput: (e: Event) => onInput((e.target as HTMLInputElement).value),
  }) as HTMLInputElement;
  return h("label", { class: "pf-field" }, h("span", null, opts.label), el);
};

const area = (value: string, onInput: (v: string) => void, label: string, rows = 3): HTMLElement => {
  const el = h("textarea", { rows, oninput: (e: Event) => onInput((e.target as HTMLTextAreaElement).value) }, value) as HTMLTextAreaElement;
  return h("label", { class: "pf-field" }, h("span", null, label), el);
};

const check = (label: string, checked: boolean, onChange: (v: boolean) => void): HTMLElement =>
  switchControl(label, checked, onChange).el;

const btn = (label: string, cls: string, onClick: () => void): HTMLElement =>
  h("button", { type: "button", class: cls, onclick: onClick }, label);

export const createPortfolioView = (deps: PortfolioDeps): PortfolioView => {
  const store: PhotoStore = createPhotoStore();
  let data: PortfolioData = loadPortfolio() ?? emptyPortfolio();
  /** Template picked on the start page's preview switcher; applied when the
   *  user enters the editor (start, import or continue). */
  let startTemplate: PortfolioTemplateId = data.template;
  /** Template requested from outside (the templates page's "Use template"):
   *  applied to the start page's preview + startTemplate on the next open,
   *  then cleared. Ignored when a portfolio is already saved. Opening then
   *  goes straight to the editor, and switching a saved portfolio's
   *  template is the Design drawer's job, never a silent rewrite. */
  let pendingTemplate: PortfolioTemplateId | null = null;
  let mode: Mode = "start";
  let step = 0;
  let previewWidth: PreviewDevice = "desktop";
  let previewPage: string = "index";
  let wizardProject = 0;
  let pfSection: PortfolioSectionId = "about";
  let openProject: string | null = null;
  let pfMobilePanel: "edit" | "preview" = "edit";
  let themeOpen = false;

  const host = h("div", { class: "pf-view", hidden: true });
  const railHost = h("div", { class: "pf-rail-host" });
  const themeDrawer = h("div", { class: "design-drawer pf-theme-drawer", hidden: true, role: "dialog", "aria-label": "Design" });
  const saved = h("span", { class: "saved", role: "status" }, "");
  const aiHost = h("div", { class: "pf-ai-host" });
  const previewFrame = h("iframe", { class: "pf-preview-frame", title: "Portfolio preview", sandbox: "allow-same-origin" }) as HTMLIFrameElement;
  const previewWrap = h("div", { class: "pf-preview-wrap" });
  const formHost = h("div", { class: "pf-form-host" });
  const zipHost = h("div", { class: "pf-zip-host" });

  // Undo/redo over whole-portfolio snapshots (JSON strings, cheap at this size).
  const past: string[] = [];
  const future: string[] = [];
  let present = JSON.stringify(data);
  let historyTimer: number | undefined;
  const pushHistory = (immediate = false): void => {
    window.clearTimeout(historyTimer);
    const push = (): void => {
      const snap = JSON.stringify(data);
      if (snap === present) return;
      past.push(present);
      if (past.length > 50) past.shift();
      present = snap;
      future.length = 0;
    };
    if (immediate) push();
    else historyTimer = window.setTimeout(push, 800);
  };
  const applySnapshot = (snap: string): void => {
    data = sanitizePortfolio(JSON.parse(snap) as unknown);
    present = snap;
    dismissToasts();
    flushSave();
    renderEditorForms();
    refreshPreview();
  };
  const undo = (): void => {
    const prev = past.pop();
    if (!prev) return;
    future.push(present);
    applySnapshot(prev);
  };
  const redo = (): void => {
    const next = future.pop();
    if (!next) return;
    past.push(present);
    applySnapshot(next);
  };
  // Undo/redo live on Ctrl/Cmd+Z (see the host keydown handler) and in the
  // ⋯ menu; the ⋯ menu builds its items fresh on open, so their disabled
  // states are always current, so nothing needs painting.
  let pfAppBar: AppBar | null = null;

  let saveTimer: number | undefined;
  const flushSave = (): void => {
    window.clearTimeout(saveTimer);
    const ok = savePortfolio(data);
    saved.textContent = ok ? "Saved on this device" : "Could not save (storage is full or blocked)";
  };
  const onChanged = (immediateHistory = false): void => {
    saved.textContent = "Saving";
    window.clearTimeout(saveTimer);
    saveTimer = window.setTimeout(flushSave, 400);
    pushHistory(immediateHistory);
    refreshPreview();
    if (mode === "editor") renderRail();
  };

  // Object URLs for stored photos, cached so the preview iframe keeps working.
  const urlCache = new Map<string, string>();
  const urlFor = async (key: string): Promise<string | undefined> => {
    const cached = urlCache.get(key);
    if (cached) return cached;
    const blob = await store.load(key);
    if (!blob) return undefined;
    const url = URL.createObjectURL(blob);
    urlCache.set(key, url);
    return url;
  };
  const assetsFor = async (): Promise<Record<string, string>> => {
    const keys = new Set<string>();
    if (data.photoKey) keys.add(data.photoKey);
    for (const pr of data.projects) {
      if (pr.coverKey) keys.add(pr.coverKey);
      for (const k of pr.screenshotKeys) if (k) keys.add(k);
    }
    const out: Record<string, string> = {};
    for (const key of keys) {
      const url = await urlFor(key);
      if (url) out[key] = url;
    }
    return out;
  };
  const currentHtml = async (): Promise<string> => {
    const assets = await assetsFor();
    const opts = { fontBase: "/fonts", assets, splash: false };
    if (previewPage === "index") return renderPortfolioHtml(data, opts);
    const pr = data.projects.find((x) => x.id === previewPage);
    return pr ? renderCaseStudyHtml(data, pr, opts) : renderPortfolioHtml(data, opts);
  };

  const refreshPreview = (): void => {
    void currentHtml().then((html) => {
      previewFrame.srcdoc = html;
    });
  };

  /**
   * Sizes the preview iframe for the selected device: render at the device
   * width, scaled to fit the preview column (see previewFrameSize). Runs on
   * every editor render and whenever the wrap resizes (window resize, or the
   * view becoming visible after being hidden).
   */
  const applyPreviewScale = (): void => {
    const bar = previewWrap.querySelector(".pf-preview-bar") as HTMLElement | null;
    const wrapW = previewWrap.clientWidth;
    const wrapH = previewWrap.clientHeight - (bar?.offsetHeight ?? 0);
    if (wrapW <= 0 || wrapH <= 0) return;
    const { width, height, scale } = previewFrameSize(wrapW, wrapH, PREVIEW_DEVICE_WIDTHS[previewWidth]);
    previewFrame.style.width = `${width}px`;
    previewFrame.style.height = `${height}px`;
    previewFrame.style.transform = `scale(${scale})`;
    previewFrame.style.transformOrigin = "top left";
    previewFrame.style.flex = "none";
  };
  new ResizeObserver(() => applyPreviewScale()).observe(previewWrap);

  /** Opens the same rendered page in a new tab (same-origin blob URL, so photos and fonts resolve). */
  const openPreviewTab = (): void => {
    void currentHtml().then((html) => {
      const url = URL.createObjectURL(new Blob([html], { type: "text/html" }));
      window.open(url, "_blank", "noopener");
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    });
  };

  /** Runs an AI task and shows the before/after card; nothing changes until Accept. */
  const runAi = async (task: TaskKind, inputText: string, before: string, apply: (text: string) => void, label: string): Promise<void> => {
    clear(aiHost);
    aiHost.append(h("p", { class: "muted", role: "status" }, `${label}…`));
    try {
      const { result, entryId } = await deps.run(task, inputText);
      clear(aiHost);
      aiHost.append(
        suggestionCard({
          before,
          result,
          entryId,
          onAccept: (text) => {
            apply(text);
            onChanged(true);
            renderEditorForms();
            clear(aiHost);
            toast("Suggestion accepted");
          },
          onReject: () => {
            clear(aiHost);
          },
          onOpenLedger: deps.openLedger,
        }),
      );
      aiHost.scrollIntoView({ block: "nearest" });
    } catch {
      clear(aiHost);
      toast("The AI call failed. Try again.");
    }
  };

  const uploadPhoto = async (file: File, kind: "profile" | "cover" | "screenshot", ownerId: string, crop?: { x: number; y: number; size: number }): Promise<string | undefined> => {
    const blob = await fileToPhotoBlob(file, crop);
    if (!blob) {
      toast("That file is not a readable image.");
      return undefined;
    }
    const key = photoKeyFor(kind, ownerId);
    try {
      await store.save(key, blob);
    } catch {
      toast("Could not store the photo in this browser.");
      return undefined;
    }
    urlCache.delete(key);
    return key;
  };

  // Files chosen for photos, kept in memory (never persisted) so the crop
  // tool can re-derive a square crop from the original after upload.
  const pendingFiles = new Map<string, File>();

  const photoPicker = (label: string, currentKey: string, onPicked: (key: string) => void, kind: "profile" | "cover" | "screenshot", ownerId: string): HTMLElement => {
    const wrap = h("div", { class: "pf-photo" });
    const thumb = h("img", { class: "pf-thumb", alt: currentKey ? "Stored photo preview" : "" }) as HTMLImageElement;
    if (currentKey) void urlFor(currentKey).then((u) => {
      if (u) thumb.src = u;
    });
    else thumb.hidden = true;
    const fileInput = h("input", { type: "file", accept: "image/*", hidden: true }) as HTMLInputElement;
    const pickFile = (file: File | undefined): void => {
      if (!file) return;
      pendingFiles.set(`${kind}:${ownerId}`, file);
      void uploadPhoto(file, kind, ownerId).then((key) => {
        if (!key) return;
        onPicked(key);
        onChanged(true);
        if (mode === "wizard") renderWizard();
        else renderEditorForms();
        toast("Photo saved in this browser only. Never sent anywhere.");
      });
    };
    fileInput.addEventListener("change", () => pickFile(fileInput.files?.[0]));
    // Drop zone: drag a file in, or click / press Enter to browse. Not a bare button.
    const dropZone = h(
      "div",
      {
        class: "drop-zone",
        tabindex: 0,
        role: "button",
        "aria-label": `Upload ${label}`,
        onclick: () => fileInput.click(),
        onkeydown: (e: Event) => {
          const ke = e as KeyboardEvent;
          if (ke.key === "Enter" || ke.key === " ") {
            ke.preventDefault();
            fileInput.click();
          }
        },
        ondragover: (e: Event) => {
          e.preventDefault();
          dropZone.classList.add("is-over");
        },
        ondragleave: () => dropZone.classList.remove("is-over"),
        ondrop: (e: Event) => {
          e.preventDefault();
          dropZone.classList.remove("is-over");
          pickFile((e as DragEvent).dataTransfer?.files?.[0]);
        },
      },
      icon("image"),
      h("p", null, currentKey ? "Drop a new image here, or choose a file" : "Drop an image here, or choose a file"),
      h("small", null, "Stored in this browser (IndexedDB), compressed to WebP, max 1600px. Never sent to the AI or any server."),
    );
    const removeBtn = currentKey
      ? btn("Remove photo", "btn", () => {
          pendingFiles.delete(`${kind}:${ownerId}`);
          void store.remove(currentKey).then(() => {
            urlCache.delete(currentKey);
            onPicked("");
            onChanged(true);
            if (mode === "wizard") renderWizard();
            else renderEditorForms();
          });
        })
      : null;
    // Square/circle crop in a dialog, while the original file is still in memory
    // (right after choosing it). Sliders move the square window; Apply saves the cropped WebP.
    const pending = pendingFiles.get(`${kind}:${ownerId}`);
    const cropBtn = pending && currentKey
      ? btn("Crop photo", "btn", () => {
          const file = pendingFiles.get(`${kind}:${ownerId}`);
          if (!file) return;
          let cropX = 50;
          let cropY = 50;
          const dlg = h("dialog", { class: "crop-dialog" }) as HTMLDialogElement;
          const cropImg = h("img", { class: "pf-crop-img", alt: "Square crop preview", style: "object-position:50% 50%" }) as HTMLImageElement;
          void urlFor(currentKey).then((u) => {
            if (u) cropImg.src = u;
          });
          const paintCrop = (): void => {
            cropImg.style.objectPosition = `${cropX}% ${cropY}%`;
          };
          const slider = (labelText: string, set: (v: number) => void): HTMLElement => {
            const el = h("input", { type: "range", min: "0", max: "100", value: "50", "aria-label": labelText, oninput: (e: Event) => { set(Number((e.target as HTMLInputElement).value)); paintCrop(); } }) as HTMLInputElement;
            return h("label", { class: "pf-field pf-inline" }, h("span", null, labelText), el);
          };
          const applyBtn = btn("Apply square crop", "btn btn-primary", () => {
            void (async () => {
              const dims = await new Promise<{ w: number; h: number } | null>((resolve) => {
                const img = new Image();
                img.onload = () => resolve({ w: img.naturalWidth, h: img.naturalHeight });
                img.onerror = () => resolve(null);
                img.src = URL.createObjectURL(file);
              });
              if (!dims) {
                toast("Could not read that image.");
                return;
              }
              const side = Math.min(dims.w, dims.h);
              const size = side / dims.w;
              const x = ((1 - size) * cropX) / 100;
              const y = ((1 - side / dims.h) * cropY) / 100;
              const blob = await fileToPhotoBlob(file, { x, y, size });
              if (!blob) {
                toast("Could not crop that image.");
                return;
              }
              await store.save(currentKey, blob);
              urlCache.delete(currentKey);
              const url = await urlFor(currentKey);
              if (url) thumb.src = url;
              refreshPreview();
              toast("Square crop saved.");
              dlg.close();
            })();
          });
          dlg.append(
            h("h2", null, "Crop photo"),
            cropImg,
            slider("Left–right", (v) => { cropX = v; }),
            slider("Top–bottom", (v) => { cropY = v; }),
            h("div", { class: "pf-row" }, applyBtn, btn("Cancel", "btn", () => dlg.close())),
            h("p", { class: "muted small" }, "Re-choose the image to crop again after leaving this page."),
          );
          document.body.append(dlg);
          dlg.addEventListener("close", () => dlg.remove());
          dlg.showModal();
        })
      : null;
    wrap.append(
      h("span", { class: "pf-field-label" }, label),
      thumb,
      dropZone,
      h("div", { class: "pf-row" }, cropBtn, removeBtn),
      fileInput,
    );
    return wrap;
  };

  /* ------------------------------ START ------------------------------ */

  const renderStart = (): void => {
    clear(host);
    const cv = deps.getCv();
    const cvEmpty = isCvEmpty(cv);
    const saved = loadPortfolio();
    // Preview data for the split-screen start page: the saved portfolio, else
    // the editor CV converted, else sample data. A copy. The switcher only
    // previews; the chosen template is applied when the user enters the
    // editor (start, import or continue), never on mere selection.
    const previewBase: PortfolioData = saved ? { ...saved } : !cvEmpty ? cvToPortfolio(cv) : samplePortfolio();
    let previewTemplate: PortfolioTemplateId = pendingTemplate ?? previewBase.template;
    startTemplate = previewTemplate;
    pendingTemplate = null;
    const previewLabel = saved
      ? `Previewing your saved portfolio: ${previewBase.name || "unnamed"}.`
      : !cvEmpty
        ? "Previewing your editor CV as a portfolio site."
        : "Previewing with sample data. Start from your CV to use your own details.";
    const fromCvBtn = btn("Use my editor CV", "btn btn-primary", () => {
      if (cvEmpty) {
        toast("Your CV editor is empty. Import a CV there first.");
        return;
      }
      const mapped = cvToPortfolio(cv);
      mapped.template = startTemplate;
      showReview(mapped, "your editor CV");
    }) as HTMLButtonElement;
    // Empty CV: the option is visibly disabled (button disabled) and the
    // link below it takes the user to the CV editor to add one.
    if (cvEmpty) fromCvBtn.disabled = true;
    const fromCvCard = h(
      "section",
      { class: `card pf-start-card${cvEmpty ? " is-disabled" : ""}` },
      h("span", { class: "eyebrow" }, "From CV"),
      h("h2", null, "Start from my CV"),
      h("p", { class: "muted" }, cvEmpty ? "Start from the CV you already built in the editor. Nothing to convert yet." : `Uses your editor CV: ${cv.profile.fullName || "unnamed"}, ${cv.experience.length} role(s), ${cv.projects.length} project(s). Contacts are extracted in this browser; the rest is reviewed before anything is used.`),
      fromCvBtn,
      cvEmpty
        ? h("a", { class: "pf-empty-cv-link", href: "#", onclick: (e: Event) => { e.preventDefault(); deps.goEditor(); } }, "Your CV is empty. Add one in the CV editor first")
        : null,
    );

    const pasteArea = h("textarea", { rows: 6, placeholder: "Paste CV text here…" }) as HTMLTextAreaElement;
    const pasteCard = h(
      "section",
      { class: "card pf-start-card" },
      h("span", { class: "eyebrow" }, "Paste / JSON Resume"),
      h("h2", null, "Import CV text"),
      h("p", { class: "muted" }, "Contacts are pulled out in this browser by pattern matching. Only the remaining text goes to the AI import task, the same flow as the CV editor."),
      pasteArea,
      h("div", { class: "pf-row" },
        btn("Import pasted text", "btn", () => void importPastedText(pasteArea.value)),
        btn("Import JSON Resume file", "btn", () => jsonFileInput.click()),
      ),
    );
    const jsonFileInput = h("input", { type: "file", accept: ".json,application/json", hidden: true }) as HTMLInputElement;
    jsonFileInput.addEventListener("change", () => {
      const file = jsonFileInput.files?.[0];
      if (!file) return;
      void file.text().then((text) => {
        let parsed: unknown;
        try {
          parsed = JSON.parse(text) as unknown;
        } catch {
          toast("That file is not valid JSON.");
          return;
        }
        const contacts = cvExtractContacts(text);
        const mapped = parseJsonResume(parsed, contacts);
        if (!mapped) {
          toast("That JSON is not a JSON Resume.");
          return;
        }
        const portfolio = cvToPortfolio(mapped);
        portfolio.template = startTemplate;
        showReview(portfolio, "your JSON Resume file");
      });
    });

    const scratchCard = h(
      "section",
      { class: "card pf-start-card" },
      h("span", { class: "eyebrow" }, "From scratch"),
      h("h2", null, "Guided form"),
      h("p", { class: "muted" }, "Seven short steps: basics, contact & links, skills, experience, projects, education, extras. Nothing is sent anywhere."),
      btn("Start from scratch", "btn btn-primary", () => {
        data = emptyPortfolio();
        data.template = startTemplate;
        present = JSON.stringify(data);
        past.length = 0;
        future.length = 0;
        step = 0;
        setMode("wizard");
      }),
    );

    const savedCard = loadPortfolio()
      ? h(
          "section",
          { class: "card pf-start-card" },
          h("span", { class: "eyebrow" }, "Saved"),
          h("h2", null, "Continue your portfolio"),
          h("p", { class: "muted" }, `Saved on this device: ${data.name || "unnamed"}, ${data.projects.length} project(s).`),
          btn("Continue editing", "btn btn-primary", () => { data.template = startTemplate; onChanged(true); setMode("editor"); }),
        )
      : null;

    // Right column: a large live preview of the selected template, with a
    // thumbnail switcher underneath. Switching cross-fades + slightly scales
    // the preview (300ms, transform/opacity only); static under reduced
    // motion (the transition is disabled by the global reduced-motion rule).
    const previewWrap = h("div", { class: "pf-start-preview-wrap" });
    const previewFrame = h("iframe", { class: "pf-start-preview-frame", title: "Preview of the selected portfolio template", srcdoc: "" }) as HTMLIFrameElement;
    previewWrap.append(previewFrame);
    const fitPreview = (): void => {
      const w = previewWrap.clientWidth;
      if (w <= 0) return;
      const scale = w / 1200;
      previewFrame.style.setProperty("--pf-scale", String(scale));
      previewWrap.style.height = `${900 * scale}px`;
    };
    const renderPreview = (animate: boolean): void => {
      previewFrame.srcdoc = renderPortfolioHtml({ ...previewBase, template: previewTemplate }, { fontBase: "/fonts", assets: {}, splash: false });
      if (animate) {
        previewWrap.classList.add("pf-start-preview-switching");
        window.setTimeout(() => previewWrap.classList.remove("pf-start-preview-switching"), 320);
      }
      fitPreview();
    };
    const switchBtns: HTMLButtonElement[] = [];
    const switcher = h("div", { class: "pf-start-switcher", role: "group", "aria-label": "Portfolio template" });
    for (const t of PORTFOLIO_TEMPLATES) {
      const thumb = h("div", { class: "pf-template-thumb" });
      const frame = h("iframe", { class: "pf-template-frame", title: `${t.name} preview`, srcdoc: renderPortfolioHtml({ ...previewBase, template: t.id }, { fontBase: "/fonts", assets: {}, splash: false }) }) as HTMLIFrameElement;
      thumb.append(frame);
      const b = h("button", { type: "button", class: "pf-start-switch", "aria-pressed": String(t.id === previewTemplate), onclick: () => {
        if (previewTemplate === t.id) return;
        previewTemplate = t.id;
        startTemplate = t.id;
        for (const x of switchBtns) x.setAttribute("aria-pressed", String(x === b));
        renderPreview(true);
      } }, thumb, h("span", null, t.name)) as HTMLButtonElement;
      switchBtns.push(b);
      switcher.append(b);
      frame.addEventListener("load", () => fitPfThumb(thumb, frame));
      if (typeof ResizeObserver !== "undefined") new ResizeObserver(() => fitPfThumb(thumb, frame)).observe(thumb);
    }
    previewFrame.addEventListener("load", fitPreview);
    if (typeof ResizeObserver !== "undefined") new ResizeObserver(fitPreview).observe(previewWrap);

    host.append(
      h("header", { class: "pf-top" },
        h("button", { type: "button", class: "brand-btn", onclick: deps.goLanding, "aria-label": "AI CV Coach, back to the intro" }, brandMark(), h("span", { class: "wordmark" }, "AI CV Coach")),
        h("div", { class: "pf-top-actions" }, modeSwitch("portfolio", () => deps.goEditor())),
      ),
      h("div", { class: "pf-start" },
        h("div", { class: "pf-start-head" }, h("span", { class: "eyebrow" }, "Portfolio"), h("h1", null, "Turn your CV into a portfolio website."), h("p", { class: "lead" }, "A complete static site. Preview it, edit it, download it as a ZIP. Your photos stay in this browser; nothing is published.")),
        h("div", { class: "pf-start-options" }, savedCard, fromCvCard, pasteCard, scratchCard),
        h("div", { class: "pf-start-preview" },
          h("p", { class: "sample-note" }, previewLabel),
          previewWrap,
          h("p", { class: "pf-start-switcher-label" }, "Template"),
          switcher,
        ),
        jsonFileInput,
      ),
    );
    renderPreview(false);
  };

  const importPastedText = async (text: string): Promise<void> => {
    const trimmed = text.trim();
    if (!trimmed) {
      toast("Paste some CV text first.");
      return;
    }
    const contacts = extractContacts(trimmed);
    const rest = prepareImportText(trimmed, { ...contacts, fullName: contacts.fullName, address: contacts.address });
    toast("Importing CV text…");
    try {
      const { result } = await deps.run("import", rest);
      const mapped = importJsonToCv(result.text, { fullName: contacts.fullName, email: contacts.email, phone: contacts.phone, links: contacts.links, address: contacts.address });
      if (!mapped) {
        toast("The import did not return usable data. Try again.");
        renderStart();
        return;
      }
      const portfolio = cvToPortfolio(mapped);
      portfolio.template = startTemplate;
      showReview(portfolio, "your pasted CV text");
    } catch {
      toast("The import failed. Try again.");
    }
  };

  /** Review screen: what the mapping found, before anything is used. */
  const showReview = (mapped: PortfolioData, source: string): void => {
    clear(host);
    const rows = summarizeImport({
      profile: { fullName: mapped.name, email: mapped.contact.email, phone: mapped.contact.phone, links: [], address: mapped.location },
      summary: mapped.bio,
      experience: mapped.experience.map((e) => ({ id: e.id, role: e.role, company: e.company, location: e.location, start: e.start, end: e.end, bullets: e.achievements })),
      education: mapped.education.map((e) => ({ id: e.id, school: e.school, degree: e.degree, start: e.start, end: e.end, details: e.details })),
      projects: mapped.projects.map((p) => ({ id: p.id, name: p.title, link: p.liveUrl, bullets: [p.summary] })),
      skills: mapped.skills.flatMap((g) => g.skills),
      certifications: mapped.certificates.map((c) => ({ id: c.id, name: c.name, issuer: c.issuer, year: c.year })),
      languages: mapped.languages.map((l) => ({ id: newId(), name: l.name, level: l.level })),
      volunteering: [],
      awards: [],
      customSections: [],
      order: [],
      hidden: [],
    });
    host.append(
      h("header", { class: "pf-top" }, h("h1", null, "Review before using"), btn("Back", "btn", renderStart)),
      h("div", { class: "pf-review" },
        h("p", { class: "lead" }, `Mapped from ${source}. Contacts were extracted in this browser; email and phone stay hidden on the portfolio until you turn them on.`),
        h("ul", { class: "pf-review-list" }, ...rows.filter((r) => r.count > 0).map((r) => h("li", null, h("b", null, `${r.section}: `), `${r.count}: ${r.preview}`))),
        h("p", { class: "muted" }, `Name: ${mapped.name || "(none found)"}, Email: ${mapped.contact.email || "(none)"}, Links: ${[mapped.contact.linkedin, mapped.contact.github, mapped.contact.website].filter(Boolean).join(", ") || "(none)"}`),
        h("div", { class: "pf-row" },
          btn("Use this portfolio", "btn btn-primary", () => {
            data = mapped;
            present = JSON.stringify(data);
            past.length = 0;
            future.length = 0;
            flushSave();
            setMode("editor");
          }),
          btn("Discard", "btn", renderStart),
        ),
      ),
    );
  };

  /* ------------------------------ WIZARD ------------------------------ */

  const wizardBody = h("div", { class: "pf-wizard-body" });
  const wizardNav = h("div", { class: "pf-row pf-wizard-nav" });

  const wizardStepEl = (): HTMLElement => {
    const d = data;
    switch (step) {
      case 0:
        return h("div", { class: "pf-step" },
          h("h2", null, "Basics"),
          input(d.name, (v) => { d.name = v; onChanged(); }, { label: "Name" }),
          input(d.headline, (v) => { d.headline = v; onChanged(); }, { label: "Headline", placeholder: "Data analyst who turns messy data into clear decisions." }),
          input(d.location, (v) => { d.location = v; onChanged(); }, { label: "Location" }),
          area(d.bio, (v) => { d.bio = v; onChanged(); }, "Bio", 4),
          photoPicker("Profile photo", d.photoKey, (key) => { d.photoKey = key; }, "profile", "profile"),
        );
      case 1: {
        const c = d.contact;
        return h("div", { class: "pf-step" },
          h("h2", null, "Contact & links"),
          input(c.email, (v) => { c.email = v; onChanged(); }, { label: "Email", type: "email" }),
          check("Show my email on the portfolio", c.showEmail, (v) => { c.showEmail = v; onChanged(true); }),
          input(c.phone, (v) => { c.phone = v; onChanged(); }, { label: "Phone (optional)", type: "tel" }),
          check("Show my phone on the portfolio", c.showPhone, (v) => { c.showPhone = v; onChanged(true); }),
          h("p", { class: "muted small" }, "Email and phone are hidden by default. The contact button only uses mailto when email is on."),
          input(c.linkedin, (v) => { c.linkedin = v; onChanged(); }, { label: "LinkedIn URL" }),
          input(c.github, (v) => { c.github = v; onChanged(); }, { label: "GitHub URL" }),
          input(c.x, (v) => { c.x = v; onChanged(); }, { label: "X URL" }),
          input(c.contra, (v) => { c.contra = v; onChanged(); }, { label: "Contra URL" }),
          input(c.website, (v) => { c.website = v; onChanged(); }, { label: "Website URL" }),
          input(c.resumeUrl, (v) => { c.resumeUrl = v; onChanged(); }, { label: "Resume PDF link" }),
        );
      }
      case 2:
        return h("div", { class: "pf-step" },
          h("h2", null, "Skills"),
          h("p", { class: "muted" }, "Group your skills. Level is optional (e.g. “Advanced”)."),
          ...d.skills.map((g) => h("div", { class: "pf-card" },
            input(g.name, (v) => { g.name = v; onChanged(); }, { label: "Group name" }),
            input(g.skills.join(", "), (v) => { g.skills = v.split(",").map((s) => s.trim()).filter(Boolean); onChanged(); }, { label: "Skills (comma-separated)" }),
            input(g.level ?? "", (v) => { g.level = v; onChanged(); }, { label: "Level (optional)" }),
            btn("Remove group", "btn", () => { d.skills = d.skills.filter((x) => x.id !== g.id); onChanged(true); renderWizard(); }),
          )),
          btn("Add skill group", "btn", () => { d.skills.push(emptySkillGroup()); onChanged(true); renderWizard(); }),
        );
      case 3:
        return h("div", { class: "pf-step" },
          h("h2", null, "Experience"),
          h("p", { class: "muted" }, "Add 2–4 achievements per role. Numbers you cannot prove stay as [metric]. Never invent them."),
          ...d.experience.map((e) => h("div", { class: "pf-card" },
            input(e.role, (v) => { e.role = v; onChanged(); }, { label: "Role" }),
            input(e.company, (v) => { e.company = v; onChanged(); }, { label: "Company" }),
            input(`${e.start} – ${e.end}`, (v) => { const [s, en] = v.split("–").map((x) => x.trim()); e.start = s ?? ""; e.end = en ?? ""; onChanged(); }, { label: "Dates (e.g. Jun 2024 – Present)" }),
            area(e.achievements.join("\n"), (v) => { e.achievements = v.split("\n").map((s) => s.trim()).filter(Boolean); onChanged(); }, "Achievements (one per line)", 4),
            btn("Remove role", "btn", () => { d.experience = d.experience.filter((x) => x.id !== e.id); onChanged(true); renderWizard(); }),
          )),
          btn("Add role", "btn", () => { d.experience.push(emptyPortfolioExperience()); onChanged(true); renderWizard(); }),
        );
      case 4:
        return h("div", { class: "pf-step" },
          h("h2", null, "Projects"),
          h("p", { class: "muted" }, "One project at a time. Problem, what you built, stack and result become the case-study page."),
          h("div", { class: "pf-row" }, ...d.projects.map((p, i) => btn(`${i + 1}. ${p.title || "Untitled project"}`, i === wizardProject ? "btn btn-primary" : "btn", () => { wizardProject = i; renderWizard(); }))),
          d.projects[wizardProject] ? projectForm(d.projects[wizardProject]!, true) : emptyState("No projects yet", "Add a project below to show your work."),
          btn("Add project", "btn", () => { d.projects.push(emptyPortfolioProject()); wizardProject = d.projects.length - 1; onChanged(true); renderWizard(); }),
        );
      case 5:
        return h("div", { class: "pf-step" },
          h("h2", null, "Education & certificates"),
          ...d.education.map((e) => h("div", { class: "pf-card" },
            input(e.school, (v) => { e.school = v; onChanged(); }, { label: "School" }),
            input(e.degree, (v) => { e.degree = v; onChanged(); }, { label: "Degree" }),
            input(e.details, (v) => { e.details = v; onChanged(); }, { label: "Details" }),
            btn("Remove", "btn", () => { d.education = d.education.filter((x) => x.id !== e.id); onChanged(true); renderWizard(); }),
          )),
          btn("Add education", "btn", () => { d.education.push(emptyPortfolioEducation()); onChanged(true); renderWizard(); }),
          ...d.certificates.map((c) => h("div", { class: "pf-card" },
            input(c.name, (v) => { c.name = v; onChanged(); }, { label: "Certificate" }),
            input(c.issuer, (v) => { c.issuer = v; onChanged(); }, { label: "Issuer" }),
            input(c.year, (v) => { c.year = v; onChanged(); }, { label: "Year" }),
            btn("Remove", "btn", () => { d.certificates = d.certificates.filter((x) => x.id !== c.id); onChanged(true); renderWizard(); }),
          )),
          btn("Add certificate", "btn", () => { d.certificates.push(emptyPortfolioCertificate()); onChanged(true); renderWizard(); }),
        );
      default:
        return h("div", { class: "pf-step" },
          h("h2", null, "Extras"),
          area(d.services.join("\n"), (v) => { d.services = v.split("\n").map((s) => s.trim()).filter(Boolean); onChanged(); }, "Services (one per line)", 3),
          h("p", { class: "muted" }, "Testimonials must be real, with the person's name and role."),
          ...d.testimonials.map((t) => h("div", { class: "pf-card" },
            area(t.quote, (v) => { t.quote = v; onChanged(); }, "Quote", 2),
            input(t.name, (v) => { t.name = v; onChanged(); }, { label: "Name" }),
            input(t.role, (v) => { t.role = v; onChanged(); }, { label: "Role" }),
            btn("Remove", "btn", () => { d.testimonials = d.testimonials.filter((x) => x.id !== t.id); onChanged(true); renderWizard(); }),
          )),
          btn("Add testimonial", "btn", () => { d.testimonials.push(emptyPortfolioTestimonial()); onChanged(true); renderWizard(); }),
          input(d.languages.map((l) => `${l.name}${l.level ? ` (${l.level})` : ""}`).join(", "), (v) => { d.languages = v.split(",").map((s) => { const m = s.trim().match(/^(.*?)\s*\((.*)\)$/); return m ? { name: m[1]?.trim() ?? "", level: m[2]?.trim() ?? "" } : { name: s.trim(), level: "" }; }).filter((l) => l.name); onChanged(); }, { label: "Languages (e.g. English (Fluent), Bangla (Native))" }),
          input(d.availability, (v) => { d.availability = v; onChanged(); }, { label: "Availability" }),
          input(d.ctaText, (v) => { d.ctaText = v; onChanged(); }, { label: "Call-to-action text" }),
        );
    }
  };

  const renderWizard = (): void => {
    clear(host);
    clear(wizardBody);
    clear(wizardNav);
    wizardBody.append(wizardStepEl());
    const progress = h("div", { class: "pf-progress", role: "progressbar", "aria-valuenow": String(step + 1), "aria-valuemin": "1", "aria-valuemax": String(WIZARD_STEPS.length), "aria-label": `Step ${step + 1} of ${WIZARD_STEPS.length}: ${WIZARD_STEPS[step]}` },
      h("div", { class: "pf-progress-bar", style: `transform:scaleX(${((step + 1) / WIZARD_STEPS.length).toFixed(3)})` }),
    );
    wizardNav.append(
      step > 0 ? btn("Back", "btn", () => { step -= 1; renderWizard(); }) : btn("Cancel", "btn", renderStart),
      h("span", { class: "pf-step-label" }, `Step ${step + 1} of ${WIZARD_STEPS.length}: ${WIZARD_STEPS[step]}`),
      step < WIZARD_STEPS.length - 1
        ? btn("Next", "btn btn-primary", () => { step += 1; renderWizard(); })
        : btn("Finish: open editor", "btn btn-primary", () => {
            const issues = validatePortfolio(data);
            if (issues.length) toast(`Almost there: ${issues[0]?.message ?? ""}`);
            flushSave();
            setMode("editor");
          }),
    );
    host.append(
      h("header", { class: "pf-top" }, h("h1", null, "Build your portfolio"), h("div", { class: "pf-top-actions" }, modeSwitch("portfolio", () => deps.goEditor()), btn("Back to start", "btn", renderStart))),
      progress,
      wizardBody,
      wizardNav,
    );
  };

  /* ------------------------------ EDITOR ------------------------------ */

  const projectForm = (pr: PortfolioProject, inWizard = false): HTMLElement => {
    const refresh = (): void => {
      if (inWizard) renderWizard();
      else renderEditorForms();
    };
    return h("div", { class: "pf-card" },
      input(pr.title, (v) => { pr.title = v; onChanged(); }, { label: "Title" }),
      area(pr.summary, (v) => { pr.summary = v; onChanged(); }, "Summary", 2),
      area(pr.problem, (v) => { pr.problem = v; onChanged(); }, "Problem", 2),
      area(pr.built, (v) => { pr.built = v; onChanged(); }, "What you built", 2),
      input(pr.stack.join(", "), (v) => { pr.stack = v.split(",").map((s) => s.trim()).filter(Boolean); onChanged(); }, { label: "Stack (comma-separated)" }),
      area(pr.result, (v) => { pr.result = v; onChanged(); }, "Result (leave blank or use [metric] when there is no number yet)", 2),
      input(pr.liveUrl, (v) => { pr.liveUrl = v; onChanged(); }, { label: "Live URL" }),
      input(pr.repoUrl, (v) => { pr.repoUrl = v; onChanged(); }, { label: "Repo URL" }),
      photoPicker("Cover image", pr.coverKey, (key) => { pr.coverKey = key; }, "cover", pr.id),
      h("div", { class: "pf-row" },
        btn("Turn into a case study", "btn", () => void runAi("portfolio_case_study", portfolioCaseStudyInput(pr), [pr.problem, pr.built, pr.result].filter(Boolean).join(" "), (text) => {
          const parsed = parseCaseStudy(text);
          pr.problem = parsed.problem || pr.problem;
          pr.built = parsed.built || pr.built;
          pr.result = parsed.result || pr.result;
        }, "Writing case study")),
        btn("Remove project", "btn", () => { data.projects = data.projects.filter((x) => x.id !== pr.id); onChanged(true); refresh(); }),
      ),
    );
  };

  const sectionForm = (id: PortfolioSectionId): HTMLElement => {
    const d = data;
    switch (id) {
      case "about":
        return h("div", null,
          input(d.name, (v) => { d.name = v; onChanged(); }, { label: "Name" }),
          input(d.headline, (v) => { d.headline = v; onChanged(); }, { label: "Headline" }),
          h("div", { class: "pf-row" },
            btn("Write my hero line", "btn", () => void runAi("portfolio_hero", portfolioAiText(d), d.headline, (text) => { d.headline = text; }, "Writing hero line")),
          ),
          input(d.location, (v) => { d.location = v; onChanged(); }, { label: "Location" }),
          area(d.bio, (v) => { d.bio = v; onChanged(); }, "Bio", 4),
          h("div", { class: "pf-row" },
            btn("Shorten my bio", "btn", () => void runAi("portfolio_bio", d.bio, d.bio, (text) => { d.bio = text; }, "Shortening bio")),
          ),
          photoPicker("Profile photo", d.photoKey, (key) => { d.photoKey = key; }, "profile", "profile"),
        );
      case "skills":
        return h("div", null,
          ...d.skills.map((g) => h("div", { class: "pf-card" },
            input(g.name, (v) => { g.name = v; onChanged(); }, { label: "Group name" }),
            input(g.skills.join(", "), (v) => { g.skills = v.split(",").map((s) => s.trim()).filter(Boolean); onChanged(); }, { label: "Skills (comma-separated)" }),
            input(g.level ?? "", (v) => { g.level = v; onChanged(); }, { label: "Level (optional)" }),
            btn("Remove group", "btn", () => { d.skills = d.skills.filter((x) => x.id !== g.id); onChanged(true); renderEditorForms(); }),
          )),
          btn("Add skill group", "btn", () => { d.skills.push(emptySkillGroup()); onChanged(true); renderEditorForms(); }),
        );
      case "experience":
        return h("div", null,
          ...d.experience.map((e) => h("div", { class: "pf-card" },
            input(e.role, (v) => { e.role = v; onChanged(); }, { label: "Role" }),
            input(e.company, (v) => { e.company = v; onChanged(); }, { label: "Company" }),
            input(e.location, (v) => { e.location = v; onChanged(); }, { label: "Location" }),
            input(`${e.start} – ${e.end}`, (v) => { const [s, en] = v.split("–").map((x) => x.trim()); e.start = s ?? ""; e.end = en ?? ""; onChanged(); }, { label: "Dates" }),
            area(e.achievements.join("\n"), (v) => { e.achievements = v.split("\n").map((s) => s.trim()).filter(Boolean); onChanged(); }, "Achievements (one per line)", 3),
            btn("Remove role", "btn", () => { d.experience = d.experience.filter((x) => x.id !== e.id); onChanged(true); renderEditorForms(); }),
          )),
          btn("Add role", "btn", () => { d.experience.push(emptyPortfolioExperience()); onChanged(true); renderEditorForms(); }),
        );
      case "projects": {
        const jobPost = h("textarea", { rows: 3, placeholder: "Paste a job post here to suggest a project order…" }) as HTMLTextAreaElement;
        const orderHost = h("div", null);
        if (openProject === null && d.projects.length > 0) openProject = d.projects[0]!.id;
        let draggedPr: string | null = null;
        const cards = h(
          "ul",
          { class: "project-cards", "aria-label": "Projects" },
          ...d.projects.map((pr) => {
            const thumbEl = pr.coverKey
              ? (() => {
                  const img = h("img", { class: "project-thumb", alt: "" }) as HTMLImageElement;
                  void urlFor(pr.coverKey).then((u) => {
                    if (u) img.src = u;
                  });
                  return img;
                })()
              : h("span", { class: "project-thumb is-empty", "aria-hidden": "true" }, icon("image"));
            const card = h(
              "li",
              { class: "project-card-item", draggable: true, "data-project": pr.id },
              h(
                "button",
                {
                  type: "button",
                  class: `project-card${openProject === pr.id ? " is-open" : ""}`,
                  "aria-expanded": String(openProject === pr.id),
                  onclick: () => {
                    openProject = openProject === pr.id ? null : pr.id;
                    renderEditorForms();
                  },
                },
                thumbEl,
                h("span", { class: "project-card-text" }, h("b", null, pr.title || "Untitled project"), h("span", null, pr.stack.join(", ") || "No stack listed")),
              ),
            );
            card.addEventListener("dragstart", (e) => {
              draggedPr = pr.id;
              card.classList.add("is-dragging");
              e.dataTransfer?.setData("text/plain", pr.id);
              if (e.dataTransfer) e.dataTransfer.effectAllowed = "move";
            });
            card.addEventListener("dragend", () => {
              draggedPr = null;
              cards.querySelectorAll(".is-dragging, .drop-before, .drop-after").forEach((n) => n.classList.remove("is-dragging", "drop-before", "drop-after"));
            });
            card.addEventListener("dragover", (e) => {
              if (!draggedPr || draggedPr === pr.id) return;
              e.preventDefault();
              if (e.dataTransfer) e.dataTransfer.dropEffect = "move";
              const rect = card.getBoundingClientRect();
              const before = e.clientY < rect.top + rect.height / 2;
              card.classList.toggle("drop-before", before);
              card.classList.toggle("drop-after", !before);
            });
            card.addEventListener("dragleave", () => card.classList.remove("drop-before", "drop-after"));
            card.addEventListener("drop", (e) => {
              e.preventDefault();
              if (!draggedPr || draggedPr === pr.id) return;
              const rect = card.getBoundingClientRect();
              const before = e.clientY < rect.top + rect.height / 2;
              const list = d.projects.filter((x) => x.id !== draggedPr);
              const at = list.findIndex((x) => x.id === pr.id) + (before ? 0 : 1);
              const moved = d.projects.find((x) => x.id === draggedPr);
              if (moved) list.splice(at, 0, moved);
              d.projects = list;
              draggedPr = null;
              onChanged(true);
              renderEditorForms();
            });
            return card;
          }),
        );
        const open = openProject ? d.projects.find((x) => x.id === openProject) : undefined;
        return h("div", null,
          cards,
          h("div", { class: "pf-row" },
            btn("Add project", "btn", () => {
              const pr = emptyPortfolioProject();
              d.projects.push(pr);
              openProject = pr.id;
              onChanged(true);
              renderEditorForms();
            }),
          ),
          open ? projectForm(open) : d.projects.length === 0 ? emptyState("No projects yet", "Add one above to show your work.") : h("p", { class: "muted" }, "Pick a project card to edit it."),
          h("h3", null, "Project order for a job"),
          h("h3", null, "Project order for a job"),
          h("label", { class: "pf-field" }, h("span", null, "Job post"), jobPost),
          h("div", { class: "pf-row" },
            btn("Suggest project order", "btn", () => {
              if (d.projects.length < 2) { toast("Add at least two projects first."); return; }
              void runAi("portfolio_order", portfolioOrderInput(d.projects, jobPost.value), d.projects.map((p) => p.title).join(", "), (text) => {
                const titles = text.split("\n").map((t) => t.trim()).filter(Boolean);
                const byTitle = new Map(d.projects.map((p) => [p.title, p]));
                const ordered = titles.map((t) => byTitle.get(t)).filter((p): p is PortfolioProject => Boolean(p));
                if (ordered.length === d.projects.length) d.projects = ordered;
              }, "Suggesting project order");
            }),
          ),
          orderHost,
        );
      }
      case "education":
        return h("div", null,
          ...d.education.map((e) => h("div", { class: "pf-card" },
            input(e.school, (v) => { e.school = v; onChanged(); }, { label: "School" }),
            input(e.degree, (v) => { e.degree = v; onChanged(); }, { label: "Degree" }),
            input(`${e.start} – ${e.end}`, (v) => { const [s, en] = v.split("–").map((x) => x.trim()); e.start = s ?? ""; e.end = en ?? ""; onChanged(); }, { label: "Dates" }),
            input(e.details, (v) => { e.details = v; onChanged(); }, { label: "Details" }),
            btn("Remove", "btn", () => { d.education = d.education.filter((x) => x.id !== e.id); onChanged(true); renderEditorForms(); }),
          )),
          btn("Add education", "btn", () => { d.education.push(emptyPortfolioEducation()); onChanged(true); renderEditorForms(); }),
          ...d.certificates.map((c) => h("div", { class: "pf-card" },
            input(c.name, (v) => { c.name = v; onChanged(); }, { label: "Certificate" }),
            input(c.issuer, (v) => { c.issuer = v; onChanged(); }, { label: "Issuer" }),
            input(c.year, (v) => { c.year = v; onChanged(); }, { label: "Year" }),
            btn("Remove", "btn", () => { d.certificates = d.certificates.filter((x) => x.id !== c.id); onChanged(true); renderEditorForms(); }),
          )),
          btn("Add certificate", "btn", () => { d.certificates.push(emptyPortfolioCertificate()); onChanged(true); renderEditorForms(); }),
        );
      case "services":
        return h("div", null,
          area(d.services.join("\n"), (v) => { d.services = v.split("\n").map((s) => s.trim()).filter(Boolean); onChanged(); }, "Services (one per line)", 3),
          input(d.availability, (v) => { d.availability = v; onChanged(); }, { label: "Availability" }),
          input(d.ctaText, (v) => { d.ctaText = v; onChanged(); }, { label: "Call-to-action text" }),
        );
      case "testimonials":
        return h("div", null,
          h("p", { class: "muted small" }, "Real testimonials only, with the person's name and role."),
          ...d.testimonials.map((t) => h("div", { class: "pf-card" },
            area(t.quote, (v) => { t.quote = v; onChanged(); }, "Quote", 2),
            input(t.name, (v) => { t.name = v; onChanged(); }, { label: "Name" }),
            input(t.role, (v) => { t.role = v; onChanged(); }, { label: "Role" }),
            btn("Remove", "btn", () => { d.testimonials = d.testimonials.filter((x) => x.id !== t.id); onChanged(true); renderEditorForms(); }),
          )),
          btn("Add testimonial", "btn", () => { d.testimonials.push(emptyPortfolioTestimonial()); onChanged(true); renderEditorForms(); }),
        );
      case "contact": {
        const c = d.contact;
        return h("div", null,
          input(c.email, (v) => { c.email = v; onChanged(); }, { label: "Email", type: "email" }),
          check("Show my email on the portfolio", c.showEmail, (v) => { c.showEmail = v; onChanged(true); }),
          input(c.phone, (v) => { c.phone = v; onChanged(); }, { label: "Phone (optional)", type: "tel" }),
          check("Show my phone on the portfolio", c.showPhone, (v) => { c.showPhone = v; onChanged(true); }),
          input(c.linkedin, (v) => { c.linkedin = v; onChanged(); }, { label: "LinkedIn URL" }),
          input(c.github, (v) => { c.github = v; onChanged(); }, { label: "GitHub URL" }),
          input(c.x, (v) => { c.x = v; onChanged(); }, { label: "X URL" }),
          input(c.contra, (v) => { c.contra = v; onChanged(); }, { label: "Contra URL" }),
          input(c.website, (v) => { c.website = v; onChanged(); }, { label: "Website URL" }),
          input(c.resumeUrl, (v) => { c.resumeUrl = v; onChanged(); }, { label: "Resume PDF link" }),
        );
      }
    }
  };

  /** On mobile the rail becomes this dropdown (see components.css). */
  const pfSectionSelect = h("select", {
    class: "ui-select section-select",
    "aria-label": "Section",
    onchange: () => {
      pfSection = pfSectionSelect.value as PortfolioSectionId;
      renderRail();
      renderEditorForms();
    },
  }) as HTMLSelectElement;
  const renderSectionSelectPf = (): void => {
    const order = resolvePortfolioOrder(data);
    pfSectionSelect.replaceChildren(...order.map((id) => h("option", { value: id }, PORTFOLIO_SECTION_LABELS[id])));
    pfSectionSelect.value = order.includes(pfSection) ? pfSection : order[0] ?? "about";
  };

  const renderRail = (): void => {
    if (mode !== "editor") return;
    clear(railHost);
    const d = data;
    let dragged: PortfolioSectionId | null = null;
    const rows = resolvePortfolioOrder(d).map((id) => {
      const label = PORTFOLIO_SECTION_LABELS[id];
      const hidden = d.hidden.includes(id);
      const done = portfolioSectionComplete(d, id);
      const row = h(
        "li",
        { class: `section-row${hidden ? " is-hidden" : ""}${pfSection === id ? " is-active" : ""}`, draggable: true, "data-section": id, ...(pfSection === id ? { "aria-current": "true" } : {}) },
        h("span", { class: "drag-handle", title: `Drag to reorder ${label}`, "aria-hidden": "true" }),
        h("span", { class: `dot${done ? " local" : " hollow"}`, "aria-hidden": "true" }),
        h("button", { type: "button", class: "section-row-label", onclick: () => { pfSection = id; renderRail(); renderEditorForms(); renderSectionSelectPf(); } }, label, hidden ? h("span", { class: "tag hidden-tag" }, "Hidden") : null),
        h("button", { type: "button", class: "btn btn-quiet btn-icon section-visibility", "aria-label": hidden ? `Show ${label}` : `Hide ${label}`, "aria-pressed": String(!hidden), onclick: () => { d.hidden = hidden ? d.hidden.filter((x) => x !== id) : [...d.hidden, id]; onChanged(true); renderRail(); renderEditorForms(); } }, icon(hidden ? "eye-off" : "eye")),
      );
      row.addEventListener("dragstart", (e) => {
        dragged = id;
        row.classList.add("is-dragging");
        e.dataTransfer?.setData("text/plain", id);
        if (e.dataTransfer) e.dataTransfer.effectAllowed = "move";
      });
      row.addEventListener("dragend", () => {
        dragged = null;
        railHost.querySelectorAll(".is-dragging, .drop-before, .drop-after").forEach((n) => n.classList.remove("is-dragging", "drop-before", "drop-after"));
      });
      row.addEventListener("dragover", (e) => {
        if (!dragged || dragged === id) return;
        e.preventDefault();
        if (e.dataTransfer) e.dataTransfer.dropEffect = "move";
        const rect = row.getBoundingClientRect();
        const before = e.clientY < rect.top + rect.height / 2;
        row.classList.toggle("drop-before", before);
        row.classList.toggle("drop-after", !before);
      });
      row.addEventListener("dragleave", () => row.classList.remove("drop-before", "drop-after"));
      row.addEventListener("drop", (e) => {
        e.preventDefault();
        if (!dragged || dragged === id) return;
        const rect = row.getBoundingClientRect();
        const before = e.clientY < rect.top + rect.height / 2;
        const order = resolvePortfolioOrder(data).filter((x) => x !== dragged);
        const at = order.indexOf(id) + (before ? 0 : 1);
        order.splice(at, 0, dragged);
        data.order = order;
        dragged = null;
        onChanged(true);
        renderRail();
        renderEditorForms();
      });
      return row;
    });
    railHost.append(
      h("h2", { class: "rail-title" }, "Sections"),
      h("ul", { class: "section-rows", "aria-label": "Portfolio sections in order" }, ...rows),
      h("button", { type: "button", class: "btn", onclick: () => {
        pfSection = "projects";
        const pr = emptyPortfolioProject();
        d.projects.push(pr);
        openProject = pr.id;
        onChanged(true);
        renderRail();
        renderEditorForms();
        renderSectionSelectPf();
      } }, icon("plus"), "Add project"),
    );
  };

  /** One section's form at a time (the rail picks it). Hidden sections still
   *  open for editing, with a note and a Show button, instead of stranding the user. */
  const renderEditorForms = (): void => {
    clear(formHost);
    const d = data;
    const hidden = d.hidden.includes(pfSection);
    const head = h("div", { class: "pf-section-head" },
      h("h2", { class: "panel-title" }, PORTFOLIO_SECTION_LABELS[pfSection]),
      btn("↑", "btn btn-sm", () => moveSection(pfSection, -1)),
      btn("↓", "btn btn-sm", () => moveSection(pfSection, 1)),
    );
    const body = h("div", { class: "pf-section-body" },
      hidden
        ? h("div", { class: "note", role: "status" }, icon("eye-off"), h("p", null, "This section is hidden from the preview and the exported site. ", h("button", { type: "button", class: "link-btn", onclick: () => { d.hidden = d.hidden.filter((x) => x !== pfSection); onChanged(true); renderRail(); renderEditorForms(); } }, "Show it again")))
        : null,
      sectionForm(pfSection),
    );
    formHost.append(h("section", { class: "pf-section", "aria-label": PORTFOLIO_SECTION_LABELS[pfSection] }, head, body));
    const issues = validatePortfolio(d);
    formHost.append(
      issues.length
        ? h("div", { class: "pf-issues", role: "alert" }, h("h3", null, "Before you download"), h("ul", null, ...issues.map((i) => h("li", null, i.message))))
        : h("p", { class: "muted" }, "Your portfolio is ready to download."),
    );
  };

  const moveSection = (id: PortfolioSectionId, dir: -1 | 1): void => {
    const order = resolvePortfolioOrder(data);
    const at = order.indexOf(id);
    const to = at + dir;
    if (at < 0 || to < 0 || to >= order.length) return;
    [order[at], order[to]] = [order[to]!, order[at]!];
    data.order = order;
    onChanged(true);
    renderRail();
    renderEditorForms();
  };

  const downloadZip = async (): Promise<void> => {
    toast("Building your ZIP…");
    try {
      const { blob, files } = await buildPortfolioZip(data, {
        fetchFont: async (file) => {
          try {
            const res = await fetch(`/fonts/${file}`);
            if (!res.ok) return undefined;
            return new Uint8Array(await res.arrayBuffer());
          } catch {
            return undefined;
          }
        },
        loadPhoto: (key) => store.load(key),
      });
      const url = URL.createObjectURL(blob);
      const link = h("a", { href: url, download: `${slugify(data.name || "portfolio")}.zip` }) as HTMLAnchorElement;
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      clear(zipHost);
      zipHost.append(
        h("details", { class: "pf-zip-list" },
          h("summary", null, `ZIP downloaded: ${files.length} files`),
          h("ul", null, ...files.map((f) => h("li", { class: "mono" }, `${f.path} (${Math.round(f.bytes / 1024)} KB)`))),
          h("p", { class: "muted small" }, "README.txt inside the ZIP has the 3-step deploy instructions for GitHub Pages, Vercel and Netlify."),
        ),
      );
      toast("Portfolio ZIP downloaded");
    } catch {
      toast("Could not build the ZIP. Try again.");
    }
  };

  const copyJson = (): void => {
    const text = JSON.stringify(data, null, 2);
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(text).then(() => toast("Portfolio JSON copied"), () => downloadText("portfolio.json", text));
    } else {
      downloadText("portfolio.json", text);
    }
  };

  const jsonImportInput = h("input", { type: "file", accept: ".json,application/json", hidden: true }) as HTMLInputElement;
  jsonImportInput.addEventListener("change", () => {
    const file = jsonImportInput.files?.[0];
    if (!file) return;
    void file.text().then((text) => {
      let parsed: unknown;
      try {
        parsed = JSON.parse(text) as unknown;
      } catch {
        toast("That file is not valid JSON.");
        return;
      }
      data = sanitizePortfolio(parsed);
      present = JSON.stringify(data);
      past.length = 0;
      future.length = 0;
      dismissToasts();
      flushSave();
      renderEditorForms();
      refreshPreview();
      toast("Portfolio JSON imported");
    });
  });

  const pfMenu = (trigger: HTMLElement, focus: boolean): void => {
    let pop: { close: () => void } | undefined;
    const item = (label: string, ic: Parameters<typeof icon>[0], run: () => void, disabled = false): HTMLElement =>
      h("button", { type: "button", role: "menuitem", class: "menu-item", disabled, onclick: () => { pop?.close(); run(); } }, icon(ic), label);
    const fresh = (next: PortfolioData): void => {
      data = next;
      present = JSON.stringify(data);
      past.length = 0;
      future.length = 0;
      dismissToasts();
      flushSave();
      renderEditor();
    };
    pop = openPopover(trigger, h("div", null,
      item("Undo", "undo-2", undo, past.length === 0),
      item("Redo", "redo-2", redo, future.length === 0),
      item("Load sample", "file-text", () => { fresh(samplePortfolio()); toast("Sample portfolio loaded"); }),
      item("Minimal example", "file-text", () => fresh(minimalPortfolio())),
      item("Copy as JSON", "file-text", copyJson),
      item("Import JSON", "upload", () => jsonImportInput.click()),
      item("Clear", "trash-2", () => {
        if (window.confirm("Clear this portfolio? Photos stay stored in this browser.")) fresh(emptyPortfolio());
      }),
      item("Start over", "rotate-ccw", renderStart),
      item("Toggle theme", "sun", () => toggleTheme()),
      item("Privacy ledger", "list", () => deps.openLedger()),
    ), { menu: true, focus });
  };

  const setThemeOpen = (openIt: boolean): void => {
    themeOpen = openIt;
    themeDrawer.hidden = !openIt;
    // Widen the view while the Design section of the properties panel is open.
    host.classList.toggle("has-props", openIt);
  };

  const renderEditor = (): void => {
    clear(host);
    clear(formHost);
    clear(zipHost);
    const d = data;
    // Preview header: device icons, page picker, open in new tab, Design.
    const widthBtns = (["desktop", "tablet", "mobile"] as const).map((w) =>
      h("button", { type: "button", class: "btn btn-quiet btn-icon", "aria-label": `${w === "desktop" ? "Desktop" : w === "tablet" ? "Tablet" : "Mobile"} preview`, "aria-pressed": String(previewWidth === w), title: w === "desktop" ? "Desktop" : w === "tablet" ? "Tablet" : "Mobile", onclick: () => {
        previewWidth = w;
        previewWrap.className = `pf-preview-wrap pf-${w}`;
        renderEditor();
      } }, icon(w === "desktop" ? "monitor" : w === "tablet" ? "tablet" : "smartphone")),
    );
    const pageSelect = h("select", { class: "ui-select", "aria-label": "Preview page", onchange: (e: Event) => { previewPage = (e.target as HTMLSelectElement).value; refreshPreview(); } }) as HTMLSelectElement;
    pageSelect.append(h("option", { value: "index" }, "Home page"));
    for (const pr of d.projects) pageSelect.append(h("option", { value: pr.id }, `Case study: ${pr.title || "Untitled"}`));
    pageSelect.value = previewPage;
    const themeBtn = h("button", { type: "button", class: "btn btn-sm", "aria-expanded": String(themeOpen), "aria-controls": "pf-theme-drawer", onclick: () => { setThemeOpen(!themeOpen); renderEditor(); } }, icon("sliders-horizontal"), "Design");
    previewWrap.className = `pf-preview-wrap pf-${previewWidth}`;
    previewWrap.replaceChildren(
      h("div", { class: "pf-preview-bar" }, ...widthBtns, pageSelect, h("button", { type: "button", class: "btn btn-quiet btn-icon", "aria-label": "Open preview in new tab", title: "Open preview in new tab", onclick: openPreviewTab }, icon("external-link")), themeBtn),
      previewFrame,
    );
    // Design drawer: template first, then accent, mode and fonts. Templates
    // 2 ("Elias (Editorial)"), 3 ("Dark Studio") and 4 ("Bento") fix their
    // own colours and fonts, so those controls are disabled while one is
    // active.
    const isFixedTemplate = d.template === "elias-editorial" || d.template === "dark-studio" || d.template === "bento-glass";
    const fixedNote = d.template === "elias-editorial" ? "Elias sets its own colours and fonts." : d.template === "dark-studio" ? "Dark Studio sets its own colours and fonts." : d.template === "bento-glass" ? "Bento sets its own colours and fonts." : null;
    const themeBar = h("div", { class: "pf-theme" },
      h("label", { class: "pf-field pf-inline" }, h("span", null, "Template"),
        (() => {
          const sel = h("select", { class: "ui-select", onchange: (e: Event) => {
            d.template = (e.target as HTMLSelectElement).value as PortfolioTemplateId;
            if (d.template === "elias-editorial" || d.template === "dark-studio") d.theme.fonts = "elias";
            if (d.template === "bento-glass") d.theme.fonts = "blog";
            onChanged(true);
            renderEditor();
          } }) as HTMLSelectElement;
          for (const t of PORTFOLIO_TEMPLATES) sel.append(h("option", { value: t.id, title: t.description }, t.name));
          sel.value = d.template;
          return sel;
        })(),
      ),
      h("span", { class: "pf-field-label" }, "Accent"),
      h("div", { class: "pf-swatches" }, ...ACCENT_PRESETS.map((a) =>
        h("button", { type: "button", class: `pf-swatch${d.theme.accent === a.value ? " selected" : ""}`, style: `background:${a.value}`, disabled: isFixedTemplate, "aria-label": `${a.label} accent`, "aria-pressed": String(d.theme.accent === a.value), onclick: () => { d.theme.accent = a.value; onChanged(true); renderEditor(); } }),
      )),
      h("label", { class: "pf-field pf-inline" }, h("span", null, "Mode"),
        (() => {
          const sel = h("select", { class: "ui-select", disabled: isFixedTemplate, onchange: (e: Event) => { d.theme.mode = (e.target as HTMLSelectElement).value as "light" | "dark"; onChanged(true); renderEditor(); } }) as HTMLSelectElement;
          sel.append(h("option", { value: "light" }, "Light"), h("option", { value: "dark" }, "Dark"));
          sel.value = d.theme.mode;
          return sel;
        })(),
      ),
      h("label", { class: "pf-field pf-inline" }, h("span", null, "Fonts"),
        (() => {
          const sel = h("select", { class: "ui-select", disabled: isFixedTemplate, onchange: (e: Event) => { d.theme.fonts = (e.target as HTMLSelectElement).value as "blog" | "coach" | "mono" | "elias"; onChanged(true); renderEditor(); } }) as HTMLSelectElement;
          sel.append(h("option", { value: "blog" }, "Blog (Plus Jakarta Sans)"), h("option", { value: "coach" }, "Coach (Instrument Sans + Fraunces)"), h("option", { value: "mono" }, "Mono (JetBrains Mono)"), h("option", { value: "elias" }, "Elias (Inter + Figtree + Plex Mono)"));
          sel.value = d.theme.fonts;
          return sel;
        })(),
      ),
      fixedNote ? h("p", { class: "muted small" }, fixedNote) : null,
    );
    themeDrawer.replaceChildren(
      h("div", { class: "design-drawer-head" }, h("h2", { class: "panel-title-sm" }, "Design"), h("button", { type: "button", class: "btn btn-quiet btn-icon", "aria-label": "Close design panel", onclick: () => { setThemeOpen(false); renderEditor(); } }, icon("x"))),
      themeBar,
    );
    themeDrawer.id = "pf-theme-drawer";
    themeDrawer.hidden = !themeOpen;

    const moreBtn = h("button", { type: "button", class: "btn btn-quiet btn-icon", "aria-label": "More actions", "aria-haspopup": "menu", "aria-expanded": "false", onclick: (e: Event) => pfMenu(moreBtn, (e as MouseEvent).detail === 0) }, icon("ellipsis"));

    // One shared top bar for both editors (shell.ts): logo · name · mode ·
    // save status · theme toggle · ⋯ · "Preview in new tab" · primary.
    // Undo/redo live on Ctrl/Cmd+Z and in the ⋯ menu; the ledger too.
    pfAppBar = createAppBar({
      mode: "portfolio",
      onSwitchMode: () => deps.goEditor(),
      onGoLanding: deps.goLanding,
      docName: {
        get: () => data.name,
        set: (v) => {
          data.name = v;
          onChanged();
        },
        label: "Portfolio name",
        placeholder: "Untitled portfolio",
      },
      savedLabel: saved,
      moreBtn,
      secondaryBtn: btn("Preview in new tab", "btn pf-preview-tab-btn", openPreviewTab),
      primaryBtn: h("button", { type: "button", class: "btn btn-primary", onclick: () => void downloadZip() }, icon("download"), h("span", { class: "pf-download-label" }, "Download site")),
    });

    // Mobile bottom tab bar: Edit / Preview / Design.
    const shellEl = h("div", { class: "pf-shell" });
    // preventDefault on mousedown: a mouse tap must not move focus to the tab.
    // When the tall centre column hides, the browser's focus scroll-into-view
    // drags the page to the bottom. Keyboard Tab still reaches the buttons.
    const noFocusOnTap = (e: Event): void => e.preventDefault();
    const editTabBtn = h("button", { type: "button", class: "seg-btn", "aria-pressed": String(pfMobilePanel === "edit"), onmousedown: noFocusOnTap, onclick: () => { pfMobilePanel = "edit"; setThemeOpen(false); paintPfMobile(); scrollPfTop(); } }, "Edit");
    const previewTabBtn = h("button", { type: "button", class: "seg-btn", "aria-pressed": String(pfMobilePanel === "preview"), onmousedown: noFocusOnTap, onclick: () => { pfMobilePanel = "preview"; paintPfMobile(); scrollPfTop(); } }, "Preview");
    const paintPfMobile = (): void => {
      shellEl.classList.toggle("mobile-show-edit", pfMobilePanel === "edit");
      shellEl.classList.toggle("mobile-show-preview", pfMobilePanel === "preview");
      editTabBtn.setAttribute("aria-pressed", String(pfMobilePanel === "edit"));
      previewTabBtn.setAttribute("aria-pressed", String(pfMobilePanel === "preview"));
    };
    // Hiding the tall centre column makes the browser's scroll anchoring
    // jump the page to the bottom; scroll after the next frame's layout, so
    // the anchoring adjustment does not override it (same as the CV editor).
    const scrollPfTop = (): void => {
      requestAnimationFrame(() => requestAnimationFrame(() => window.scrollTo(0, 0)));
    };
    const bottomTabs = h("div", { class: "segmented bottom-tabs", role: "group", "aria-label": "Portfolio panels" },
      editTabBtn,
      previewTabBtn,
      // Design opens the properties panel (which holds the Design section)
      // and expands the Design section itself.
      h("button", { type: "button", class: "seg-btn", onmousedown: noFocusOnTap, onclick: () => { pfMobilePanel = "edit"; setThemeOpen(true); renderEditor(); scrollPfTop(); } }, "Design"),
    );

    // Three-column editor shell (Framer-like): left sections rail | centre
    // dark canvas with the device-size preview | right properties panel
    // (Design controls on top, then the selected section's form). The
    // Design section is the drawer element docked as a panel section
    // (portfolio.css); below 900px it is the bottom sheet again.
    shellEl.append(
      h("section", { class: "app-rail pf-rail", "aria-label": "Portfolio sections" }, railHost),
      h("section", { class: "pf-preview-col", id: "pf-mobile-panel-preview", "aria-label": "Portfolio preview" }, previewWrap),
      h("aside", { class: "pf-props", id: "pf-mobile-panel-edit", "aria-label": "Properties" },
        themeDrawer,
        h("div", { class: "section-select-wrap" }, pfSectionSelect),
        aiHost,
        h("div", { class: "pf-form-card" }, formHost, zipHost),
      ),
    );
    host.append(
      pfAppBar.el,
      shellEl,
      bottomTabs,
      jsonImportInput,
    );
    paintPfMobile();
    renderRail();
    renderSectionSelectPf();
    renderEditorForms();
    refreshPreview();
    applyPreviewScale();
  };

  /* ------------------------------ MODES ------------------------------ */

  const setMode = (next: Mode): void => {
    mode = next;
    if (next === "start") renderStart();
    else if (next === "wizard") renderWizard();
    else renderEditor();
    window.scrollTo(0, 0);
  };

  host.addEventListener("keydown", (e) => {
    if (mode !== "editor") return;
    const ke = e as KeyboardEvent;
    if ((ke.metaKey || ke.ctrlKey) && ke.key.toLowerCase() === "z") {
      e.preventDefault();
      if (ke.shiftKey) redo();
      else undo();
    }
  });

  const renderAll = (): void => {
    data = loadPortfolio() ?? data;
    present = JSON.stringify(data);
    setMode(mode);
  };

  const open = (template?: PortfolioTemplateId): void => {
    // A saved portfolio goes straight to the editor: a requested template
    // must not linger and apply itself later if the user starts over.
    const stored = loadPortfolio();
    pendingTemplate = stored ? null : (template ?? null);
    if (stored && !saved.textContent) saved.textContent = "Saved on this device";
    setMode(stored ? "editor" : "start");
  };

  return { el: host, renderAll, open };
};
