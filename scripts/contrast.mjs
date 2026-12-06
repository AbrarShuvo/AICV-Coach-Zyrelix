// Checks every text/background pair in both themes against WCAG AA (4.5:1). Run: node scripts/contrast.mjs
const lum = (h) => {
  const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const ratio = (a, b) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

// Values copied from src/styles/tokens.css (de-slop neutral palette).
// Dark is :root; light is :root[data-theme="light"].
// --muted is ink at 60% opacity, so the values below are its effective
// colours blended on the canvas: dark #999999 (60% #FFFFFF on #000000),
// light #666666 (60% #000000 on #FFFFFF).
const THEMES = {
  light: { bg: "#FFFFFF", surface: "#F5F5F5", sunk: "#F0F0F0", elevated: "#FFFFFF", ink: "#000000", muted: "#666666", brand: "#157A52", onBrand: "#FFFFFF", accent: "#B9E3C6", onAccent: "#0B2013", warn: "#B4532A", warnInk: "#99401F", warnBg: "#FAE9DF", proofBg: "#0A0F0D", proofInk: "#F4F1EA", proofMuted: "#969792" },
  dark: { bg: "#000000", surface: "#111111", sunk: "#1F1F1F", elevated: "#171717", ink: "#FFFFFF", muted: "#999999", brand: "#2FD08F", onBrand: "#062A1C", accent: "#B9E3C6", onAccent: "#0B2013", warn: "#F0A483", warnInk: "#F0A483", warnBg: "#3A2118", proofBg: "#000000", proofInk: "#FFFFFF", proofMuted: "#999999" },
};

let failures = 0;
for (const [name, t] of Object.entries(THEMES)) {
  const pairs = [];
  for (const bg of ["bg", "surface", "sunk", "elevated"]) for (const fg of ["ink", "muted", "brand", "warnInk"]) pairs.push([fg, bg]);
  pairs.push(["warnInk", "warnBg"], ["onBrand", "brand"], ["onAccent", "accent"], ["proofInk", "proofBg"], ["proofMuted", "proofBg"]);
  // Primary buttons: white pill + ink text on dark, ink pill + white text on light.
  pairs.push(name === "dark" ? ["#0A0F0D", "#FFFFFF"] : ["#FFFFFF", "#000000"]);
  for (const [fg, bg] of pairs) {
    const r = ratio(t[fg] ?? fg, t[bg] ?? bg);
    if (r < 4.5) {
      failures += 1;
      console.log(`FAIL ${name}: ${fg} on ${bg} = ${r.toFixed(2)}`);
    }
  }
}
console.log(failures === 0 ? "All pairs pass AA (4.5:1)." : `${failures} pair(s) fail.`);

// De-slop neutral palette. Every pair is computed here, never hard-coded
// as a pass, and any pair below its threshold fails the script (exit 1).
// Verified ratios are in the comments; the check is ratio >= min, so a
// token change that drops a pair below AA is caught.
// Gold is used for privacy-ledger states only ("Sent to AI" tag and the
// redaction placeholders). Light gold is the darkened #7E5E1A (5.99:1 on
// white, passes AA for small text). Do NOT use #7E5E1A on dark: only
// 3.22:1 there, so it appears in no dark pair below.
const PALETTE = [
  // Dark theme (all 4.5:1, normal text).
  ["dark body 60% white on black (effective #999999)", "#999999", "#000000", 4.5], // verified 7.37
  ["dark emerald on black", "#2FD08F", "#000000", 4.5], // verified 10.54
  ["dark gold on black", "#E8C77A", "#000000", 4.5], // verified 12.88
  ["dark ink-on-emerald on emerald", "#062A1C", "#2FD08F", 4.5], // verified 7.77
  ["dark white pill on black", "#FFFFFF", "#000000", 4.5], // verified 21.00
  // Light theme (all 4.5:1, normal text).
  ["light ink on white", "#000000", "#FFFFFF", 4.5], // verified 21.00
  ["light emerald on white", "#157A52", "#FFFFFF", 4.5], // verified 5.33
  ["light white on emerald", "#FFFFFF", "#157A52", 4.5], // verified 5.33
  ["light gold on white", "#7E5E1A", "#FFFFFF", 4.5], // verified 5.99
];
let paletteFailures = 0;
for (const [label, fg, bg, min] of PALETTE) {
  const r = ratio(fg, bg);
  if (r < min) { paletteFailures += 1; console.log(`FAIL palette: ${label} = ${r.toFixed(2)} (needs ${min})`); }
  else console.log(`ok palette: ${label} = ${r.toFixed(2)}`);
}
console.log(paletteFailures === 0 ? "All neutral palette pairs pass AA (4.5:1)." : `${paletteFailures} palette pair(s) fail.`);
failures += paletteFailures;

// Portfolio Template 1 ("Blog, light"): the six accent presets are used
// as link/eyebrow text on white (light) and as button backgrounds with white
// text. Every pair must pass AA too.
const ACCENTS = { violet: "#5b29fe", green: "#0f5132", orange: "#c2410c", blue: "#1d4ed8", rose: "#be123c", teal: "#0f766e" };
let pfFailures = 0;
for (const [name, accent] of Object.entries(ACCENTS)) {
  const onWhite = ratio(accent, "#fdfdfc");
  if (onWhite < 4.5) { pfFailures += 1; console.log(`FAIL portfolio: ${name} accent on white = ${onWhite.toFixed(2)}`); }
  const whiteOn = ratio("#ffffff", accent);
  if (whiteOn < 4.5) { pfFailures += 1; console.log(`FAIL portfolio: white on ${name} accent = ${whiteOn.toFixed(2)}`); }
}
// Portfolio Template 2 ("Elias — Editorial"): fixed paper palette. The accent
// #ff4829 is used for the giant display name, rules and labels only — never
// for small body text — so it is checked at the large-text ratio (3:1),
// while ink and muted must pass AA (4.5:1) as body text.
const ELIAS = { page: "#f6f4f0", paper: "#efe9df", ink: "#171412", muted: "#6e6865", accent: "#ff4829", accentDeep: "#c22e15", sheet: "#fbf9f5" };
let eliasFailures = 0;
const eliasPairs = [
  ["ink on page", ELIAS.ink, ELIAS.page, 4.5],
  ["muted on page", ELIAS.muted, ELIAS.page, 4.5],
  ["ink on paper", ELIAS.ink, ELIAS.paper, 4.5],
  ["muted on paper", ELIAS.muted, ELIAS.paper, 4.5],
  ["ink on sheet", ELIAS.ink, ELIAS.sheet, 4.5],
  ["muted on sheet", ELIAS.muted, ELIAS.sheet, 4.5],
  ["page on ink", ELIAS.page, ELIAS.ink, 4.5],
  ["accent on page (large text only)", ELIAS.accent, ELIAS.page, 3],
  // No large accent text sits on paper: the quote mark and other paper
  // accents use accent-deep (checked above). Bright accent on paper is
  // rules/fills only, which are not text.
  ["accent-deep on page (small accent text)", ELIAS.accentDeep, ELIAS.page, 4.5],
  ["accent-deep on paper (small accent text)", ELIAS.accentDeep, ELIAS.paper, 4.5],
  ["accent-deep on sheet (small accent text)", ELIAS.accentDeep, ELIAS.sheet, 4.5],
  ["page on accent-deep (pressed stamp)", ELIAS.page, ELIAS.accentDeep, 4.5],
];
for (const [label, fg, bg, min] of eliasPairs) {
  const r = ratio(fg, bg);
  if (r < min) { eliasFailures += 1; console.log(`FAIL elias: ${label} = ${r.toFixed(2)} (needs ${min})`); }
}
console.log(eliasFailures === 0 ? "All Elias pairs pass (AA for text, 3:1 for large accent)." : `${eliasFailures} Elias pair(s) fail.`);
failures += pfFailures;
failures += eliasFailures;

// Portfolio Template 3 ("Dark Studio"): fixed black palette. Ink, body and
// muted must pass AA (4.5:1) as text on every surface they sit on; the green
// accent is used for small link/label text, so it must pass AA too; the solid
// green button carries near-black text, checked both ways.
const DARK = { bg: "#050505", surface: "#0a0a0a", card: "#111111", ink: "#ffffff", body: "#a3a3a3", muted: "#999999", accent: "#34d399", accentHover: "#4ee2a8" };
let darkFailures = 0;
const darkPairs = [
  ["ink on bg", DARK.ink, DARK.bg, 4.5],
  ["body on bg", DARK.body, DARK.bg, 4.5],
  ["muted on bg", DARK.muted, DARK.bg, 4.5],
  ["accent on bg (small link text)", DARK.accent, DARK.bg, 4.5],
  ["ink on surface", DARK.ink, DARK.surface, 4.5],
  ["body on surface", DARK.body, DARK.surface, 4.5],
  ["muted on surface", DARK.muted, DARK.surface, 4.5],
  ["accent on surface", DARK.accent, DARK.surface, 4.5],
  ["ink on card", DARK.ink, DARK.card, 4.5],
  ["body on card", DARK.body, DARK.card, 4.5],
  ["accent on card", DARK.accent, DARK.card, 4.5],
  ["bg on accent (solid button)", DARK.bg, DARK.accent, 4.5],
  ["bg on accent-hover (solid button)", DARK.bg, DARK.accentHover, 4.5],
];
for (const [label, fg, bg, min] of darkPairs) {
  const r = ratio(fg, bg);
  if (r < min) { darkFailures += 1; console.log(`FAIL dark-studio: ${label} = ${r.toFixed(2)} (needs ${min})`); }
}
console.log(darkFailures === 0 ? "All Dark Studio pairs pass AA (4.5:1)." : `${darkFailures} Dark Studio pair(s) fail.`);
failures += darkFailures;

// Portfolio Template 4 ("Bento"): fixed white palette (the real blog's
// page). The glass tile is white at 65% over the page (blends to #fefefe);
// the three solid tints are lavender / lemon / pale violet, all from the
// blog's CSS. Ink, muted and violet must pass AA (4.5:1) as text on the
// page, the tile and every tint; white text on the solid violet CTA tile
// must pass too.
const BENTO = { page: "#fdfdfc", tile: "#fefefe", ink: "#1a1714", muted: "#6b655f", accent: "#5b29fe", lavender: "#f3eef5", lemon: "#fff84b", lilac: "#f0ecf8" };
let bentoFailures = 0;
const bentoPairs = [];
for (const bg of ["page", "tile", "lavender", "lemon", "lilac"]) {
  bentoPairs.push([`ink on ${bg}`, BENTO.ink, BENTO[bg], 4.5]);
  bentoPairs.push([`muted on ${bg}`, BENTO.muted, BENTO[bg], 4.5]);
  bentoPairs.push([`accent on ${bg}`, BENTO.accent, BENTO[bg], 4.5]);
}
bentoPairs.push(["white on accent (CTA tile)", "#ffffff", BENTO.accent, 4.5]);
bentoPairs.push(["page on accent (CTA tile)", BENTO.page, BENTO.accent, 4.5]);
for (const [label, fg, bg, min] of bentoPairs) {
  const r = ratio(fg, bg);
  if (r < min) { bentoFailures += 1; console.log(`FAIL bento: ${label} = ${r.toFixed(2)} (needs ${min})`); }
}
console.log(bentoFailures === 0 ? "All Bento pairs pass AA (4.5:1)." : `${bentoFailures} Bento pair(s) fail.`);
failures += bentoFailures;
process.exit(failures === 0 ? 0 : 1);
