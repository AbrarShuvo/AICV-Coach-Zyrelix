import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

const src = (rel: string): string => readFileSync(new URL(rel, import.meta.url), "utf8");

/** Pass 4 Stage 8: motion audit. Keyframe animations and loops are
 *  transform/opacity only; layout properties never transition. */

describe("Pass 4 Stage 8: motion audit: keyframes are transform/opacity only", () => {
  it("no @keyframes block animates a colour, size or position property", () => {
    const motion = src("../styles/motion.css");
    // Every keyframes rule in this file is a single line: check each one.
    const frames = motion.split("\n").filter((l) => l.startsWith("@keyframes"));
    expect(frames.length).toBeGreaterThan(0);
    for (const body of frames) {
      expect(body).not.toMatch(/background-color|color:|width:|height:|top:|left:|clip-path|filter:/);
      expect(body).toMatch(/opacity|transform/);
    }
    // The accepted-rewrite flash is an opacity fade on a mint overlay, not
    // a background-color animation; its base opacity is 0 so it never
    // shows under reduced motion (where the animation is killed).
    expect(motion).toContain(".bullet.accepted::after");
    expect(motion).toContain("animation: accept-flash 1s ease-out both;");
    expect(motion).toContain("@keyframes accept-flash { from { opacity: 1; } to { opacity: 0; } }");
    expect(motion).not.toContain("background-color: rgb(185 227 198");
  });

  it("the sliding pill indicator glides on transform only, no width/height transition", () => {
    const motion = src("../styles/motion.css");
    expect(motion).toContain("transition: transform 250ms var(--ease), opacity 200ms var(--ease);");
    expect(motion).not.toContain("width 250ms");
    expect(motion).not.toContain("height 250ms");
    expect(src("./slider.ts")).toContain("Only transform/opacity transition");
  });

  it("the wizard progress bar fills with scaleX, not a width transition", () => {
    const css = src("../styles/portfolio.css");
    expect(css).toContain("transform: scaleX(0); transform-origin: left center; transition: transform 200ms var(--ease);");
    expect(css).not.toContain("transition: width 200ms");
    expect(src("./portfolio.ts")).toContain("transform:scaleX(");
    expect(src("./portfolio.ts")).not.toContain('class: "pf-progress-bar", style: `width:');
  });

  it("the ledger loop highlight is an instant state change, not a colour fade", () => {
    const landing = src("../styles/landing.css");
    expect(landing).not.toContain(".ledger-loop td { transition:");
    expect(landing).toContain(".ledger-loop tr.is-live td { background: var(--sunk); }");
    // The other feature loops are opacity-only.
    expect(landing).toContain(".tailor-loop .kw-step { opacity: 0.35; transition: opacity 300ms var(--ease); }");
    expect(landing).toContain(".ats-loop .ats-line, .ats-loop .ats-check { opacity: 0; transition: opacity 300ms var(--ease); }");
  });

  it("enter motion is still in the brief ranges: 600ms rise, 20px + 0.98 scale, 150ms dropdowns", () => {
    const motion = src("../styles/motion.css");
    expect(motion).toContain("@keyframes rise { from { opacity: 0; transform: translateY(20px) scale(0.98); }");
    expect(motion).toContain(".landing-view:not(.hero-entered) .hero-enter { animation: rise 600ms var(--ease) both; }");
    expect(motion).toContain(".reveal { opacity: 0; transform: translateY(20px) scale(0.98); transition: opacity 600ms var(--ease), transform 600ms var(--ease); }");
    expect(motion).toContain("@keyframes pop-in { from { opacity: 0; transform: scale(0.96) translateY(-4px); }");
    expect(motion).toContain(".menu-pop { animation: pop-in 150ms var(--ease);");
    expect(src("../styles/landing.css")).toContain(".templates-grid .template-card:hover { transform: translateY(-4px);");
  });

  it("the hero entrance plays once: the landing marks itself entered after it finishes", () => {
    const motion = src("../styles/motion.css");
    expect(motion).toContain(".landing-view:not(.hero-entered) .hero-enter[data-stagger=\"3\"] { animation-delay: 240ms; }");
    const landing = src("./landing/landing.ts");
    expect(landing).toContain('el.classList.add("hero-entered")');
    expect(landing).toContain("window.setTimeout(() => el.classList.add(\"hero-entered\"), 1000)");
  });

  it("reduced motion still kills every animation and shows final frames", () => {
    const motion = src("../styles/motion.css");
    expect(motion).toContain("@media (prefers-reduced-motion: reduce) {");
    expect(motion).toContain(".reveal { opacity: 1 !important; transform: none !important; }");
    expect(motion).toContain(':root[data-motion="off"]');
  });
});
