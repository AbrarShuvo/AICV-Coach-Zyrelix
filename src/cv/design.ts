/** Design settings shared by the template engine, the versions store and the editor. */

export type TemplateId =
  | "classic"
  | "modern"
  | "compact"
  | "academic"
  | "mono-poster"
  | "portrait-bold"
  | "warm-editorial"
  | "noir-accent"
  | "pop-block";

export type TemplateFamily = "ats" | "creative";

export type FontPairId = "serif" | "sans" | "mono";
export type FontSize = "s" | "m" | "l";
export type Spacing = "tight" | "normal" | "roomy";
export type PageSize = "a4" | "letter";

export type DesignSettings = {
  template: TemplateId;
  accent: string;
  fontPair: FontPairId;
  fontSize: FontSize;
  spacing: Spacing;
  pageSize: PageSize;
  /** Creative dark templates render their light variant. */
  printFriendly: boolean;
};

export const DEFAULT_DESIGN: DesignSettings = {
  template: "classic",
  accent: "ink",
  fontPair: "serif",
  fontSize: "m",
  spacing: "normal",
  pageSize: "a4",
  printFriendly: false,
};

/** Accent presets for ATS-safe templates. Every value is AA (4.5:1) on white for text use. */
export type AccentPreset = { id: string; name: string; value: string };

export const ACCENT_PRESETS: AccentPreset[] = [
  { id: "ink", name: "Ink", value: "#1F2937" },
  { id: "cobalt", name: "Cobalt", value: "#1D4ED8" },
  { id: "teal", name: "Teal", value: "#0F766E" },
  { id: "plum", name: "Plum", value: "#6D28D9" },
  { id: "crimson", name: "Crimson", value: "#B91C1C" },
  { id: "forest", name: "Forest", value: "#166534" },
];

export const accentValue = (id: string): string => ACCENT_PRESETS.find((a) => a.id === id)?.value ?? "#1F2937";

/** Font pairs, as CSS font-family values (variables are defined in tokens.css). */
export const FONT_PAIRS: Record<FontPairId, { name: string; heading: string; body: string }> = {
  serif: { name: "Serif headings", heading: "var(--font-serif)", body: "var(--font-sans)" },
  sans: { name: "All sans", heading: "var(--font-sans)", body: "var(--font-sans)" },
  mono: { name: "Mono accents", heading: "var(--font-sans)", body: "var(--font-sans)" },
};

export const DESIGN_KEY = "ai-cv-coach.design.v1";

type Store = Pick<Storage, "getItem" | "setItem">;

const store = (): Store | undefined => {
  try {
    return typeof localStorage === "undefined" ? undefined : localStorage;
  } catch {
    return undefined;
  }
};

const isFontSize = (v: unknown): v is FontSize => v === "s" || v === "m" || v === "l";
const isSpacing = (v: unknown): v is Spacing => v === "tight" || v === "normal" || v === "roomy";
const isPageSize = (v: unknown): v is PageSize => v === "a4" || v === "letter";
const isFontPair = (v: unknown): v is FontPairId => v === "serif" || v === "sans" || v === "mono";
const isTemplate = (v: unknown): v is TemplateId =>
  typeof v === "string" &&
  ["classic", "modern", "compact", "academic", "mono-poster", "portrait-bold", "warm-editorial", "noir-accent", "pop-block"].includes(v);

/** Turns anything into valid design settings. Never throws. */
export const sanitizeDesign = (raw: unknown): DesignSettings => {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  return {
    template: isTemplate(r.template) ? r.template : DEFAULT_DESIGN.template,
    accent: typeof r.accent === "string" && ACCENT_PRESETS.some((a) => a.id === r.accent) ? r.accent : DEFAULT_DESIGN.accent,
    fontPair: isFontPair(r.fontPair) ? r.fontPair : DEFAULT_DESIGN.fontPair,
    fontSize: isFontSize(r.fontSize) ? r.fontSize : DEFAULT_DESIGN.fontSize,
    spacing: isSpacing(r.spacing) ? r.spacing : DEFAULT_DESIGN.spacing,
    pageSize: isPageSize(r.pageSize) ? r.pageSize : DEFAULT_DESIGN.pageSize,
    printFriendly: r.printFriendly === true,
  };
};

export const loadDesign = (s: Store | undefined = store()): DesignSettings => {
  try {
    const raw = s?.getItem(DESIGN_KEY);
    return raw ? sanitizeDesign(JSON.parse(raw)) : { ...DEFAULT_DESIGN };
  } catch {
    return { ...DEFAULT_DESIGN };
  }
};

export const saveDesign = (d: DesignSettings, s: Store | undefined = store()): boolean => {
  try {
    s?.setItem(DESIGN_KEY, JSON.stringify(d));
    return Boolean(s);
  } catch {
    return false;
  }
};
