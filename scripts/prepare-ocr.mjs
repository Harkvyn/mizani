import fs from "node:fs/promises";
import path from "node:path";
import { createWorker } from "tesseract.js";

// Siapkan bahasa saat build supaya OCR produksi tidak perlu mengunduh dari CDN.
const cachePath = path.resolve("ocr-data");
await fs.mkdir(cachePath, { recursive: true });
const worker = await createWorker(["ind", "eng"], 1, { cachePath });
await worker.terminate();
console.log("Data OCR Indonesia dan Inggris siap.");
