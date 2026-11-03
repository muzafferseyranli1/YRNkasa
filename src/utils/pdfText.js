import * as pdfjsLib from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl;

/**
 * PDF dosyasından satır satır metin çıkarır. Aynı yatay çizgideki (y) parçalar tek satırda birleşir,
 * satırlar yukarıdan aşağı sıralanır (Suitable POS raporu gibi tek sütunlu raporlar için).
 */
export async function extractPdfLines(file) {
  const buf = await file.arrayBuffer();
  const doc = await pdfjsLib.getDocument({ data: buf }).promise;
  const lines = [];

  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const content = await page.getTextContent();
    const items = content.items
      .filter((it) => it.str && it.str.trim() !== '')
      .map((it) => ({ x: it.transform[4], y: it.transform[5], h: it.height || 8, str: it.str }));
    if (!items.length) continue;

    // yukarıdan aşağı (PDF'te y yukarı doğru artar)
    items.sort((a, b) => b.y - a.y || a.x - b.x);
    let satir = null;
    for (const it of items) {
      if (satir && Math.abs(it.y - satir.y) <= Math.max(2, it.h * 0.4)) {
        satir.parcalar.push(it);
      } else {
        satir = { y: it.y, parcalar: [it] };
        lines.push(satir);
      }
    }
  }

  return lines.map((s) =>
    s.parcalar
      .sort((a, b) => a.x - b.x)
      .map((p) => p.str)
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim()
  );
}
