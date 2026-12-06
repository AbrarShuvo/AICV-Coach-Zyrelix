import { analyzeAts } from "../../cv/ats";
import { extractPdfText } from "../../cv/pdf-text";
import { sampleCv } from "../../cv/sample";
import type { AtsReport } from "../../cv/ats";

/** Runs the real ATS checks on the sample CV's real PDF, in the visitor's browser. The proof strip reports this result. */
export const runSampleAtsCheck = async (): Promise<AtsReport> => {
  const { buildCvPdf } = await import("../../cv/pdf");
  const extract = await extractPdfText(buildCvPdf(sampleCv()).output("arraybuffer"));
  return analyzeAts({ text: extract.text, lines: extract.lines, pages: extract.pages });
};
