import JSZip from "jszip";
import { buildReadmeTxt, buildRobotsTxt, buildSitemapXml, faviconDataUri, fontFilesFor, renderCaseStudyHtml, renderPortfolioHtml, slugify } from "./render";
import type { PortfolioData } from "./types";

export type ZipDeps = {
  /** Fetch a self-hosted font file's bytes, e.g. fetch("/fonts/<file>"). */
  fetchFont: (file: string) => Promise<Uint8Array | undefined>;
  /** Load a stored photo Blob by its storage key. */
  loadPhoto: (key: string) => Promise<Blob | undefined>;
};

export type ZipResult = { blob: Blob; files: { path: string; bytes: number }[] };

const assetName = (key: string): string => `assets/${key.replace(/[^a-z0-9]+/gi, "-").replace(/^-+|-+$/g, "") || "photo"}.webp`;

const faviconSvg = (name: string, accent: string): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><rect width="64" height="64" rx="14" fill="${accent}"/><text x="32" y="42" font-family="Arial,sans-serif" font-size="28" font-weight="800" fill="#fff" text-anchor="middle">${name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((w) => (w[0] ?? "").toUpperCase()).join("") || "P"}</text></svg>`;

/**
 * Builds the downloadable static site ZIP: index.html + one case-study page
 * per project + assets (photos as WebP, self-hosted fonts) + sitemap.xml +
 * robots.txt + favicon.svg + README.txt. No build step, no external
 * requests: every font and image is inside the ZIP.
 */
export const buildPortfolioZip = async (p: PortfolioData, deps: ZipDeps): Promise<ZipResult> => {
  const zip = new JSZip();
  const files: { path: string; bytes: number }[] = [];
  const add = (path: string, data: string | Blob | Uint8Array): void => {
    zip.file(path, data);
    files.push({ path, bytes: typeof data === "string" ? new TextEncoder().encode(data).length : data instanceof Blob ? data.size : data.byteLength });
  };

  // Collect every photo key actually referenced, so the ZIP never ships
  // an unreferenced image and never misses one the HTML points at.
  const photoKeys = new Set<string>();
  if (p.photoKey) photoKeys.add(p.photoKey);
  for (const pr of p.projects) {
    if (pr.coverKey) photoKeys.add(pr.coverKey);
    for (const k of pr.screenshotKeys) if (k) photoKeys.add(k);
  }
  const assets: Record<string, string> = {};
  for (const key of photoKeys) {
    const blob = await deps.loadPhoto(key);
    if (!blob) continue;
    const path = assetName(key);
    assets[key] = path;
    add(path, blob);
  }

  const opts = { fontBase: "fonts", assets };
  add("index.html", renderPortfolioHtml(p, opts));
  for (const pr of p.projects) {
    add(`projects/${slugify(pr.title)}.html`, renderCaseStudyHtml(p, pr, opts));
  }
  // Templates 2 and 3 force their own font set (Inter + Figtree + Plex
  // Mono); Template 4 forces "blog" (Plus Jakarta Sans), whatever
  // theme.fonts the save carries.
  const fontSet = p.template === "elias-editorial" || p.template === "dark-studio" ? "elias" : p.template === "bento-glass" ? "blog" : p.theme.fonts;
  for (const file of fontFilesFor(fontSet)) {
    const bytes = await deps.fetchFont(file);
    if (bytes) add(`fonts/${file}`, bytes);
  }
  // Favicon uses the template's accent (Elias orange #ff4829, Dark Studio green #34d399, Bento violet #5b29fe).
  add("favicon.svg", faviconSvg(p.name, p.template === "elias-editorial" ? "#ff4829" : p.template === "dark-studio" ? "#34d399" : p.template === "bento-glass" ? "#5b29fe" : p.theme.accent));
  add("sitemap.xml", buildSitemapXml(p, ""));
  add("robots.txt", buildRobotsTxt(""));
  add("README.txt", buildReadmeTxt(p.name));
  const blob = await zip.generateAsync({ type: "blob" });
  return { blob, files };
};

/** Lists the files a ZIP for this portfolio would contain, without building it. */
export const expectedZipFiles = (p: PortfolioData): string[] => {
  const out = ["index.html", "sitemap.xml", "robots.txt", "favicon.svg", "README.txt"];
  const fontSet = p.template === "elias-editorial" || p.template === "dark-studio" ? "elias" : p.template === "bento-glass" ? "blog" : p.theme.fonts;
  for (const f of fontFilesFor(fontSet)) out.push(`fonts/${f}`);
  for (const pr of p.projects) out.push(`projects/${slugify(pr.title)}.html`);
  const keys = new Set<string>();
  if (p.photoKey) keys.add(p.photoKey);
  for (const pr of p.projects) {
    if (pr.coverKey) keys.add(pr.coverKey);
    for (const k of pr.screenshotKeys) if (k) keys.add(k);
  }
  for (const k of keys) out.push(assetName(k));
  return out.sort();
};

export { faviconDataUri };
