import { h } from "./dom";
import { createEditor } from "./editor";
import { createLanding } from "./landing/landing";
import { createTemplatesPage } from "./templates-page";
import type { GalleryTab } from "./template-cards";
import type { PortfolioTemplateId } from "../portfolio/types";
import { createPortfolioView } from "./portfolio";
import { createLedgerSheet } from "./ledger-sheet";
import { createDataSheet } from "./data-panel";
import { createOfflineIndicator } from "./offline";
import { toast } from "./toast";
import { initTheme } from "./theme";
import { chooseInitialView, hashFor } from "./route-state";
import type { RunResult } from "./tailor";
import type { View } from "./route-state";
import { createLedger } from "../ai/ledger";
import { getAsk } from "../ai/ask";
import { isMock } from "../ai/mock";
import { loadCv, saveCv } from "../cv/storage";
import { wipeLocalData } from "../cv/privacy";
import { sampleCv } from "../cv/sample";
import { emptyCv, isCvEmpty } from "../cv/types";
import type { CvData } from "../cv/types";
import type { TaskKind } from "../ai/types";
import { HistoryStack, bindHistoryShortcuts } from "../cv/history";
import { ensureVersionsSeeded, getActiveVersionId, saveVersion } from "../cv/versions";
import { mountCommandMenu } from "./command-menu";
import { toggleTheme } from "./theme";

export const mountApp = (root: HTMLElement): void => {
  initTheme();
  const stored = loadCv();
  let cv: CvData = stored ?? emptyCv();
  let saveTimer: number | undefined;
  let announcedSave = false;

  // Multiple local versions: first run migrates the single stored CV into a
  // "General" version (non-destructive). Edits keep the active version in sync.
  ensureVersionsSeeded(cv);
  const historyStack = new HistoryStack();
  historyStack.push(cv);
  let historyTimer: number | undefined;
  const pushHistory = (): void => {
    window.clearTimeout(historyTimer);
    historyTimer = window.setTimeout(() => {
      historyStack.push(cv);
    }, 800);
  };
  /** Undo/redo live on Ctrl/Cmd+Z and in the ⋯ menu (same history). */
  const doUndo = (): void => {
    const prev = historyStack.undo();
    if (prev !== null) replaceCv(prev, false);
  };
  const doRedo = (): void => {
    const next = historyStack.redo();
    if (next !== null) replaceCv(next, false);
  };

  const ledger = createLedger();
  const saved = h("span", { class: "saved", role: "status" }, "");
  // A CV already in storage is saved: say so on first load instead of
  // leaving the status blank until the first edit (same as portfolio.ts open()).
  if (stored && !saved.textContent) saved.textContent = "Saved on this device";
  const ledgerSheet = createLedgerSheet(ledger);

  const runAsk = async (task: TaskKind, input: string): Promise<RunResult> => {
    const result = await getAsk()(task, input, cv.profile);
    if (isMock()) {
      result.demo = true;
      result.reason = "Demo mode: a fake AI answered.";
      result.sentToCloud = "";
    }
    const entry = ledger.add(task, result);
    return { result, entryId: entry.id };
  };

  const flushSave = (): void => {
    window.clearTimeout(saveTimer);
    const ok = saveCv(cv);
    if (ok) {
      const activeId = getActiveVersionId();
      if (activeId) saveVersion(activeId, cv);
    }
    saved.textContent = ok ? "Saved on this device" : "Could not save (storage is full or blocked)";
    if (ok && !announcedSave) {
      announcedSave = true;
      toast("Saved on this device");
    }
  };

  const onChanged = (): void => {
    saved.textContent = "Saving";
    window.clearTimeout(saveTimer);
    saveTimer = window.setTimeout(flushSave, 400);
    pushHistory();
  };

  /** Replace the whole CV. `push` is false only for undo/redo, so the redo stack survives. */
  const replaceCv = (next: CvData, push = true): void => {
    cv = next;
    if (push) historyStack.push(cv);
    flushSave();
    editor.renderAll();
  };

  const loadSample = (): void => {
    const previous = cv;
    const wasEmpty = isCvEmpty(previous);
    replaceCv(sampleCv());
    editor.expandFirst();
    toast("Sample CV loaded", wasEmpty ? {} : { action: { label: "Undo", run: () => replaceCv(previous) } });
  };

  const wipeAll = (): void => {
    window.clearTimeout(saveTimer);
    window.clearTimeout(historyTimer);
    ledger.clear();
    try {
      wipeLocalData(localStorage);
    } catch {
      // Storage blocked: nothing was stored, so there is nothing to wipe.
    }
    cv = emptyCv();
    historyStack.clear();
    historyStack.push(cv);
    ensureVersionsSeeded(cv);
    saved.textContent = "";
    announcedSave = false;
    editor.renderAll();
  };

  const dataSheet = createDataSheet({ getCv: () => cv, setCv: replaceCv, wipe: wipeAll });

  let view: View = chooseInitialView(location.hash, Boolean(stored && !isCvEmpty(stored)));

  const showView = (next: View, push = true, pfTemplate?: PortfolioTemplateId): void => {
    view = next;
    landing.el.hidden = next !== "landing";
    editor.el.hidden = next !== "editor";
    portfolio.el.hidden = next !== "portfolio";
    templatesPage.el.hidden = next !== "templates";
    if (push && location.hash !== hashFor(next)) history.pushState(null, "", hashFor(next));
    window.scrollTo(0, 0);
    document.title = next === "editor" ? "Editor · AI CV Coach" : next === "portfolio" ? "Portfolio · AI CV Coach" : next === "templates" ? "Templates · AI CV Coach" : "AI CV Coach";
    if (next === "editor") {
      editor.renderAll();
    } else if (next === "portfolio") {
      portfolio.open(pfTemplate);
    } else if (next === "templates") {
      templatesPage.open();
    } else {
      landing.start();
    }
  };

  const editor = createEditor({
    getCv: () => cv,
    onChanged,
    replaceCv,
    ledger,
    run: runAsk,
    openLedger: ledgerSheet.openAt,
    openData: dataSheet.open,
    goLanding: () => showView("landing"),
    goPortfolio: () => showView("portfolio"),
    loadSample,
    savedLabel: saved,
    offline: createOfflineIndicator(),
    undo: doUndo,
    redo: doRedo,
    canUndo: () => historyStack.canUndo(),
    canRedo: () => historyStack.canRedo(),
  });

  const portfolio = createPortfolioView({
    getCv: () => cv,
    run: runAsk,
    openLedger: ledgerSheet.openAt,
    goEditor: () => showView("editor"),
    goLanding: () => showView("landing"),
    ledger,
  });

  const templatesPage = createTemplatesPage({
    openEditor: (opts) => {
      if (opts?.sample) loadSample();
      showView("editor");
      if (opts?.template) editor.applyTemplate(opts.template);
    },
    openPortfolio: (template) => showView("portfolio", true, template),
  });

  const landing = createLanding({
    openEditor: (opts) => {
      if (opts?.sample) loadSample();
      showView("editor");
      if (opts?.template) editor.applyTemplate(opts.template);
    },
    openPortfolio: () => showView("portfolio"),
    openTemplates: (tab?: GalleryTab) => {
      templatesPage.setTab(tab ?? "all");
      showView("templates");
    },
    run: (input) => runAsk("improve", input),
    openLedger: ledgerSheet.openAt,
  });

  // Undo/redo (Ctrl/Cmd+Z / Ctrl/Cmd+Shift+Z) and the command menu (Ctrl/Cmd+K).
  // Undo applies a restored CV without pushing it back onto the stack, so redo survives.
  bindHistoryShortcuts(historyStack, { getState: () => cv, applyState: (next) => replaceCv(next, false) });
  mountCommandMenu({
    getCv: () => cv,
    onJumpToSection: (id) => {
      showView("editor");
      editor.jumpToSection(id);
    },
    onTemplate: (id) => {
      showView("editor");
      editor.applyTemplate(id);
    },
    onExport: () => {
      showView("editor");
      void editor.downloadPdf();
    },
    onToggleTheme: () => toggleTheme(),
  });

  root.replaceChildren(landing.el, editor.el, portfolio.el, templatesPage.el, ledgerSheet.el, dataSheet.el);

  window.addEventListener("hashchange", () => {
    const next = chooseInitialView(location.hash, true);
    if (next !== view) showView(next, false);
  });

  showView(view, false);
};
