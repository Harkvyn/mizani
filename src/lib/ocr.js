import path from "node:path";
import fs from "node:fs/promises";
import { parseTransferText } from "@/lib/ocr-parse";

// Image produksi membawa data bahasa; lokal mengunduhnya sekali ke cache.
export async function runTransferOcr(buffer) {
  const cachePath =
    process.env.OCR_CACHE_DIR ||
    path.resolve(process.env.UPLOAD_DIR || "./storage/uploads", "..", "tesseract");
  await fs.mkdir(cachePath, { recursive: true });
  let worker;
  try {
    const { createWorker } = await import("tesseract.js");
    worker = await createWorker(["ind", "eng"], 1, {
      cachePath,
      ...(process.env.OCR_LANG_DIR ? { langPath: process.env.OCR_LANG_DIR, gzip: false } : {}),
    });
    const { data } = await worker.recognize(buffer);
    return { text: data.text, ...parseTransferText(data.text) };
  } catch (err) {
    console.error("[ocr] gagal:", err.message);
    return { text: null, amount: null, date: null, bank: null };
  } finally {
    await worker?.terminate().catch(() => {});
  }
}
