import { buildCoverLetterPdf } from "./pdf";
import type { CvData } from "./types";

/**
 * Cover-letter PDF export.
 *
 * The per-template rendering lives in ./pdf (buildCoverLetterPdf): same template
 * style as the CV PDF — same fonts, heading style and page size from loadDesign(),
 * single column of real selectable text. This module is the cover-letter entry
 * point so the UI imports from one place; it is not a second implementation, so
 * the template styling cannot drift apart from the CV PDF.
 */
export { buildCoverLetterPdf };

/** "Jordan-Rivera-Cover-Letter.pdf". */
export const coverPdfFileName = (cv: CvData): string => {
  const base = cv.profile.fullName.trim().replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return `${base || "Cover-Letter"}-Cover-Letter.pdf`;
};
