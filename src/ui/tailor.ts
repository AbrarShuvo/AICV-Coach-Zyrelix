import "../styles/cover-letter.css";
import { h, clear, skeleton, emptyState } from "./dom";
import { icon } from "./icons";
import { gauge } from "./gauge";
import { sourceTag } from "./suggestion";
import { startBusy } from "./busy";
import { receiptFor } from "../ai/present";
import {
  buildKeywordFitInput,
  buildTailorInput,
  collectBullets,
  extractKeywords,
  keywordCoverage,
  parseKeywordFit,
  parseTailorReply,
  reconcileKeywords,
  replaceBulletInCv,
} from "../ai/tailor";
import type { KeywordFit } from "../ai/tailor";
import { cvToPlainText } from "../cv/text";
import { countBetween, reducedMotion } from "./motion";
import { describeError } from "../ai/errors";
import type { AskResult } from "../ai/types";
import type { CvData } from "../cv/types";

export const TAILOR_NOTE = "Suggestions only reshape what your CV already shows. Never claim experience, tools or results you do not have.";

const MIN_JD_CHARS = 40;
const NO_FIT_FALLBACK = "No honest fit in your current bullets. Don't add it";

export type RunResult = { result: AskResult; entryId: string };

type Deps = {
  getCv: () => CvData;
  /** Runs the tailor task through the redact, send and verify pipeline and records it in the ledger. */
  run: (input: string) => Promise<RunResult>;
  openLedger: (entryId?: string) => void;
  /** Called after an accepted change rewrites a bullet, so the preview and autosave refresh. */
  onCvChanged?: () => void;
};

type FitState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "fit"; suggestion: string; sourceBullet: string; entryId: string }
  | { status: "nofit"; reason: string };

const chipList = (label: string, items: string[], kind: "matched" | "missing"): HTMLElement =>
  h(
    "div",
    { class: "kw-group" },
    h("h4", null, `${label} (${items.length})`),
    items.length === 0
      ? h("p", { class: "muted" }, kind === "matched" ? "None yet." : "Nothing missing. Nice.")
      : h(
          "ul",
          { class: "chips" },
          ...items.map((k, i) =>
            h(
              "li",
              { class: kind === "matched" ? "tag outline-local" : "tag outline-warn", style: `--i:${i}` },
              icon(kind === "matched" ? "check" : "plus"),
              k,
              kind === "missing" ? h("span", { class: "sr-only" }, ", add to a bullet if it is true") : null,
            ),
          ),
        ),
  );

/** Tailor tool: local keyword coverage first (instant, no AI), then optional AI suggestions. */
export const createTailorView = ({ getCv, run, openLedger, onCvChanged }: Deps): { el: HTMLElement; refresh: () => void } => {
  let jd = "";
  let timer: number | undefined;
  let busy = false;
  let lastKeywords: string[] = [];
  /** Previous match score, so a score change can count up and fill the gauge. */
  let lastScore: number | undefined;
  const fits = new Map<string, FitState>();

  const area = h("textarea", { id: "jd", rows: 8, placeholder: "Paste the job description here" }) as HTMLTextAreaElement;
  const coverageHost = h("div", { class: "coverage", "aria-live": "polite" });
  const scoreHost = h("div", { class: "score-line", "aria-live": "polite" });
  const aiHost = h("div", { class: "slot", "aria-live": "polite" });
  const suggest = h("button", { type: "button", class: "btn btn-primary" }, icon("wand-sparkles"), "Get AI suggestions") as HTMLButtonElement;

  const scoreText = (score: number | undefined): string => (score === undefined ? "–" : `${score}%`);

  const renderFit = (keyword: string, host: HTMLElement): void => {
    clear(host);
    const state = fits.get(keyword);
    if (!state) return;
    if (state.status === "loading") {
      host.append(skeleton("Checking your bullets"));
      return;
    }
    if (state.status === "error") {
      host.append(
        h(
          "div",
          { class: "inline-error", role: "alert" },
          icon("circle-alert"),
          h("p", null, state.message),
          h("button", { type: "button", class: "btn", onclick: () => askFit(keyword) }, icon("rotate-ccw"), "Retry"),
        ),
      );
      return;
    }
    if (state.status === "nofit") {
      host.append(h("p", { class: "fit-nofit" }, state.reason || NO_FIT_FALLBACK));
      return;
    }
    host.append(
      h(
        "div",
        { class: "fit-result", role: "group", "aria-label": `Suggested change for ${keyword}` },
        h("p", null, "Suggested change. Only accept if it is true:"),
        h("p", { class: "old" }, `Before: ${state.sourceBullet}`),
        h("p", { class: "new" }, `After: ${state.suggestion}`),
        h(
          "div",
          { class: "fit-actions" },
          h("button", { type: "button", class: "btn btn-primary", onclick: () => acceptFit(keyword, state) }, icon("check"), "Accept change"),
          h("button", { type: "button", class: "link-btn", onclick: () => openLedger(state.entryId) }, "See what was sent"),
        ),
      ),
    );
  };

  const askFit = (keyword: string): void => {
    if (fits.get(keyword)?.status === "loading") return;
    const bullets = collectBullets(getCv());
    if (bullets.length === 0) {
      fits.set(keyword, { status: "nofit", reason: "Add some experience, project or volunteering bullets first." });
      renderCoverage();
      return;
    }
    fits.set(keyword, { status: "loading" });
    renderCoverage();
    void run(buildKeywordFitInput(keyword, bullets))
      .then(({ result, entryId }) => {
        if (result.warnings.length > 0) {
          fits.set(keyword, {
            status: "nofit",
            reason: `The reply did not pass the honesty check (${result.warnings[0] ?? "flagged"}). ${NO_FIT_FALLBACK}`,
          });
        } else {
          const parsed: KeywordFit = parseKeywordFit(result.text, keyword, bullets);
          fits.set(
            keyword,
            parsed.fit
              ? { status: "fit", suggestion: parsed.suggestion, sourceBullet: parsed.sourceBullet, entryId }
              : { status: "nofit", reason: parsed.reason },
          );
        }
        renderCoverage();
      })
      .catch((e: unknown) => {
        fits.set(keyword, { status: "error", message: describeError(e) });
        renderCoverage();
      });
  };

  const acceptFit = (keyword: string, fit: Extract<FitState, { status: "fit" }>): void => {
    const before = lastKeywords.length ? keywordCoverage(cvToPlainText(getCv()), lastKeywords).score : undefined;
    if (!replaceBulletInCv(getCv(), fit.sourceBullet, fit.suggestion)) {
      fits.set(keyword, { status: "nofit", reason: "That bullet changed since the suggestion was made. Try again." });
      renderCoverage();
      return;
    }
    const after = lastKeywords.length ? keywordCoverage(cvToPlainText(getCv()), lastKeywords).score : undefined;
    fits.delete(keyword);
    clear(scoreHost);
    scoreHost.append(h("p", { class: "cover-score" }, `Match score: ${scoreText(before)} → ${scoreText(after)} after adding “${keyword}” to a bullet.`));
    onCvChanged?.();
    renderCoverage();
  };

  const renderCoverage = (): void => {
    clear(coverageHost);
    if (jd.trim().length < MIN_JD_CHARS) {
      coverageHost.append(
        emptyState("See what the job asks for", "Paste a job description to see which of its keywords your CV already covers. This check runs in your browser, with no AI call."),
      );
      return;
    }
    const keywords = extractKeywords(jd);
    lastKeywords = keywords;
    const c = keywordCoverage(cvToPlainText(getCv()), keywords);
    if (c.score === undefined) {
      coverageHost.append(h("p", { class: "muted" }, "No clear keywords found in that text. Try pasting the full job description."));
      return;
    }
    // Moment 4: when the score changes, the number counts up and the gauge
    // arc fills to the new value over one 250ms beat. First render is static.
    const score = c.score;
    const from = lastScore !== undefined && lastScore !== score && !reducedMotion() ? lastScore : undefined;
    const match = h("div", { class: "match" }, gauge(score, "Keyword match", from), h("p", { class: "mono" }, `${c.matched.length} of ${keywords.length} keywords found. Scored in your browser, no AI call.`));
    coverageHost.append(
      match,
      chipList("Found", c.matched, "matched"),
      h(
        "div",
        { class: "kw-group" },
        h("h4", null, `Missing (${c.missing.length})`),
        c.missing.length === 0
          ? h("p", { class: "muted" }, "Nothing missing. Nice.")
          : h(
              "ul",
              { class: "missing-list" },
              ...c.missing.map((k, i) => {
                const fitHost = h("div", { class: "tailor-fit", "aria-live": "polite" });
                const loading = fits.get(k)?.status === "loading";
                const row = h(
                  "li",
                  { class: "missing-item" },
                  h("span", { class: "tag outline-warn", style: `--i:${i}` }, icon("plus"), k),
                  h(
                    "button",
                    { type: "button", class: "btn fit-btn", disabled: loading, onclick: () => askFit(k) },
                    "Where could this honestly go?",
                  ),
                  fitHost,
                );
                renderFit(k, fitHost);
                return row;
              }),
            ),
      ),
      h("p", { class: "muted" }, "Add a missing keyword only where it is true, inside a real bullet. Stuffing in terms you cannot back up lowers your chances."),
    );
    if (from !== undefined) {
      const valuePath = match.querySelector(".gauge-value") as SVGPathElement | null;
      const num = match.querySelector(".gauge-num");
      if (valuePath && num) {
        requestAnimationFrame(() => {
          // The gauge was just re-rendered, so establish the from-score
          // style first. Without a "before" value the --off transition
          // never starts and the arc jumps instead of filling.
          void valuePath.getBoundingClientRect();
          valuePath.style.setProperty("--off", String(100 - score));
          countBetween(num, from, score);
        });
      }
    }
    lastScore = score;
  };

  const renderAi = ({ result, entryId }: RunResult): void => {
    clear(aiHost);
    const parsed = parseTailorReply(result.text);
    const missing = reconcileKeywords(cvToPlainText(getCv()), parsed.keywords);
    const empty = missing.length === 0 && parsed.suggestions.length === 0;
    aiHost.append(
      h(
        "div",
        { class: "suggestion", role: "group", "aria-label": "AI tailoring suggestions" },
        h("div", { class: "suggestion-head" }, sourceTag(result), h("span", { class: "muted" }, result.reason)),
        empty
          ? h("p", null, "The AI did not return anything usable this time. Try again.")
          : h(
              "div",
              null,
              h("h4", null, "Keywords the AI thinks are missing"),
              missing.length
                ? h("ul", { class: "chips" }, ...missing.map((k) => h("li", { class: "tag outline-warn" }, icon("plus"), k)))
                : h("p", { class: "muted" }, "Your CV already covers the ones it listed."),
              h("h4", null, "Suggestions"),
              parsed.suggestions.length ? h("ul", { class: "plain" }, ...parsed.suggestions.map((s) => h("li", null, s))) : h("p", { class: "muted" }, "No suggestions."),
            ),
        result.warnings.length ? h("ul", { class: "warnings", role: "alert" }, ...result.warnings.map((w) => h("li", null, w))) : null,
        h("p", { class: "receipt mono" }, receiptFor(result).text),
        h("p", { class: "muted" }, TAILOR_NOTE),
        h("div", { class: "suggestion-actions" }, h("button", { type: "button", class: "link-btn", onclick: () => openLedger(entryId) }, "See what was sent")),
      ),
    );
  };

  const start = (): void => {
    if (busy) return;
    const cvText = cvToPlainText(getCv());
    if (!cvText.trim()) {
      aiHost.replaceChildren(h("p", { class: "muted" }, "Add some CV content first, so there is something to tailor."));
      return;
    }
    if (jd.trim().length < MIN_JD_CHARS) {
      aiHost.replaceChildren(h("p", { class: "muted" }, "Paste a job description first (at least a couple of sentences)."));
      return;
    }
    busy = true;
    const finish = startBusy(suggest);
    aiHost.replaceChildren(skeleton("Thinking"));
    void run(buildTailorInput(cvText, jd.trim()))
      .then((r) => {
        finish(true);
        renderAi(r);
      })
      .catch((e: unknown) => {
        finish(false);
        aiHost.replaceChildren(
          h("div", { class: "inline-error", role: "alert" }, icon("circle-alert"), h("p", null, describeError(e)), h("button", { type: "button", class: "btn", onclick: start }, icon("rotate-ccw"), "Retry")),
        );
      })
      .finally(() => {
        busy = false;
      });
  };
  suggest.addEventListener("click", start);

  area.addEventListener("input", () => {
    jd = area.value;
    window.clearTimeout(timer);
    timer = window.setTimeout(renderCoverage, 250);
  });

  const el = h(
    "div",
    null,
    h("p", { class: "note", role: "note" }, icon("info"), TAILOR_NOTE),
    h("div", { class: "field" }, h("label", { for: "jd" }, "Job description"), area),
    h("p", { class: "mono note-line" }, "Name, email, phone and links are removed before anything goes to the cloud. The job description is sent as pasted."),
    h("div", { class: "row" }, suggest),
    scoreHost,
    coverageHost,
    aiHost,
  );

  renderCoverage();
  return { el, refresh: renderCoverage };
};
