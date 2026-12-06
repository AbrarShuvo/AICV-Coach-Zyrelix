import { visibleSections } from "./types";
import type { CvData, SectionId } from "./types";
import type { TemplateFamily, TemplateId } from "./design";

export type TemplateMeta = {
  id: TemplateId;
  name: string;
  family: TemplateFamily;
  blurb: string;
  /** ATS-safe template to copy to from a Creative template, or null for ATS templates. */
  atsCopy: TemplateId | null;
};

/**
 * Creative -> ATS-safe mapping. A Creative template's PDF is still a real single-column
 * text layer, but its look (dark page, oversized display type, decorative shapes) is
 * meant for people, not parsers, so the gallery offers a one-click ATS-safe copy:
 *   mono-poster -> compact      (dense, plain, single column)
 *   portrait-bold -> modern     (clean sans with accent headings)
 *   warm-editorial -> classic   (serif headings with rules)
 *   noir-accent -> compact      (dense, plain, single column)
 *   pop-block -> modern         (clean sans with accent headings)
 */
export const TEMPLATE_META: Record<TemplateId, TemplateMeta> = {
  classic: { id: "classic", name: "Classic", family: "ats", blurb: "Serif headings, ruled sections, the format recruiters expect.", atsCopy: null },
  modern: { id: "modern", name: "Modern", family: "ats", blurb: "Clean sans type with an accent colour on headings.", atsCopy: null },
  compact: { id: "compact", name: "Compact", family: "ats", blurb: "Tighter leading and margins for a full career on one page.", atsCopy: null },
  academic: { id: "academic", name: "Academic", family: "ats", blurb: "Education first, then experience. For research and teaching roles.", atsCopy: null },
  "mono-poster": { id: "mono-poster", name: "Mono Poster", family: "creative", blurb: "A bold poster-style CV: charcoal page, huge condensed name.", atsCopy: "compact" },
  "portrait-bold": { id: "portrait-bold", name: "Portrait Bold", family: "creative", blurb: "Oversized name on black, panels and thin accent bars.", atsCopy: "modern" },
  "warm-editorial": { id: "warm-editorial", name: "Warm Editorial", family: "creative", blurb: "Cream page, warm-brown serif type, calm editorial columns.", atsCopy: "classic" },
  "noir-accent": { id: "noir-accent", name: "Noir Accent", family: "creative", blurb: "Black page, red accent, condensed uppercase headings.", atsCopy: "compact" },
  "pop-block": { id: "pop-block", name: "Pop Block", family: "creative", blurb: "Big purple name, lime label, playful blocks and shapes.", atsCopy: "modern" },
};

export const ATS_TEMPLATES: TemplateId[] = ["classic", "modern", "compact", "academic"];
export const CREATIVE_TEMPLATES: TemplateId[] = ["mono-poster", "portrait-bold", "warm-editorial", "noir-accent", "pop-block"];
export const TEMPLATE_ORDER: TemplateId[] = [...ATS_TEMPLATES, ...CREATIVE_TEMPLATES];

/**
 * Section order for a template. Academic puts education right after summary
 * (before experience); every other template uses the user's own visible order.
 */
export const templateSectionOrder = (cv: CvData, templateId: TemplateId): SectionId[] => {
  const order = visibleSections(cv);
  if (templateId !== "academic") return order;
  const withoutEdu = order.filter((id) => id !== "education");
  const summaryAt = withoutEdu.indexOf("summary");
  const at = summaryAt >= 0 ? summaryAt + 1 : 0;
  return [...withoutEdu.slice(0, at), "education", ...withoutEdu.slice(at)];
};
