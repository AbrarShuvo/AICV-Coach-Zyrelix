/** One line of text as a PDF reader sees it, plus the widest horizontal gap between its pieces. */
export type PdfLine = { text: string; maxGap: number };

export type PdfExtract = {
  pages: number;
  text: string;
  lines: PdfLine[];
};

/** The parts of a pdf.js text item that we use. Kept minimal so the grouping logic is testable without pdf.js. */
export type TextItemLike = {
  str: string;
  /** [a, b, c, d, x, y] */
  transform: number[];
  width: number;
};

const LINE_TOLERANCE = 2.5;

/**
 * Groups pdf.js text items into reading-order lines the way a simple ATS parser would:
 * top to bottom, then left to right. Also records the widest gap inside each line,
 * which is how a second column shows up.
 */
export const itemsToLines = (items: TextItemLike[]): PdfLine[] => {
  const real = items.filter((i) => i.str.trim().length > 0 && i.transform.length >= 6);
  const rows: Array<{ y: number; items: TextItemLike[] }> = [];

  for (const item of [...real].sort((a, b) => (b.transform[5] ?? 0) - (a.transform[5] ?? 0))) {
    const y = item.transform[5] ?? 0;
    const row = rows.find((r) => Math.abs(r.y - y) <= LINE_TOLERANCE);
    if (row) row.items.push(item);
    else rows.push({ y, items: [item] });
  }

  return rows.map((row) => {
    const sorted = row.items.sort((a, b) => (a.transform[4] ?? 0) - (b.transform[4] ?? 0));
    let text = "";
    let maxGap = 0;
    let prevEnd: number | undefined;
    for (const it of sorted) {
      const x = it.transform[4] ?? 0;
      if (prevEnd !== undefined) {
        const gap = x - prevEnd;
        maxGap = Math.max(maxGap, gap);
        if (gap > 1 && !text.endsWith(" ") && !it.str.startsWith(" ")) text += " ";
      }
      text += it.str;
      prevEnd = x + it.width;
    }
    return { text: text.replace(/\s+$/g, ""), maxGap };
  });
};

/** Reads the text layer of a PDF with pdf.js, the same text an ATS would get. */
export const extractPdfText = async (data: ArrayBuffer): Promise<PdfExtract> => {
  const pdfjs = await import("pdfjs-dist");
  const worker = (await import("pdfjs-dist/build/pdf.worker.min.mjs?url")).default;
  pdfjs.GlobalWorkerOptions.workerSrc = worker;

  const task = pdfjs.getDocument({ data: new Uint8Array(data) });
  const doc = await task.promise;
  try {
    const lines: PdfLine[] = [];
    for (let n = 1; n <= doc.numPages; n += 1) {
      const page = await doc.getPage(n);
      const content = await page.getTextContent();
      const items = content.items.filter((i): i is typeof i & TextItemLike => "str" in i) as unknown as TextItemLike[];
      lines.push(...itemsToLines(items));
    }
    return { pages: doc.numPages, lines, text: lines.map((l) => l.text).join("\n") };
  } finally {
    void task.destroy();
  }
};
