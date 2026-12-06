import { s } from "./dom";

const CX = 100;
const CY = 100;
const R = 78;

const point = (percent: number, radius = R): [number, number] => {
  const phi = Math.PI * (percent / 100);
  return [CX - radius * Math.cos(phi), CY - radius * Math.sin(phi)];
};

const arc = (from: number, to: number): string => {
  const [x1, y1] = point(from);
  const [x2, y2] = point(to);
  return `M${x1.toFixed(2)} ${y1.toFixed(2)} A${R} ${R} 0 0 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
};

/** Semicircular keyword-match gauge. The 80+ zone is marked so the number has a benchmark.
 *  When fromScore is given, the gauge renders at that score first; the caller then
 *  moves it to `score` (see tailor.ts), so the number counts up and the arc fills
 *  over one 250ms beat instead of jumping. */
export const gauge = (score: number, label = "Keyword match", fromScore?: number): SVGElement => {
  const value = Math.max(0, Math.min(100, Math.round(score)));
  const shown = fromScore === undefined ? value : Math.max(0, Math.min(100, Math.round(fromScore)));
  const [tx1, ty1] = point(80, R - 12);
  const [tx2, ty2] = point(80, R + 12);
  return s(
    "svg",
    { class: "gauge", viewBox: "0 0 200 122", role: "img", "aria-label": `${label}: ${value} percent. 80 or more is the strong zone.` },
    s("path", { d: arc(80, 100), class: "gauge-zone" }),
    s("path", { d: arc(0, 100), class: "gauge-track" }),
    value > 0 ? s("path", { d: arc(0, value), class: "gauge-value", pathLength: 100, style: `--off:${100 - shown}` }) : null,
    s("line", { x1: tx1.toFixed(2), y1: ty1.toFixed(2), x2: tx2.toFixed(2), y2: ty2.toFixed(2), class: "gauge-tick" }),
    s("text", { x: CX, y: 92, "text-anchor": "middle", class: "gauge-num" }, `${shown}%`),
    s("text", { x: CX, y: 112, "text-anchor": "middle", class: "gauge-cap" }, "strong zone: 80+"),
  );
};
