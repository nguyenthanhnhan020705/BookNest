import type { PDFDocumentProxy, PDFPageProxy, RenderTask } from "pdfjs-dist";
import { CHUNK_BYTES } from "./limits";
import type { BookFile } from "./service";

const ASSETS = "/pdfjs/";
const OPTIONS = {
  cMapUrl: `${ASSETS}cmaps/`,
  iccUrl: `${ASSETS}iccs/`,
  standardFontDataUrl: `${ASSETS}standard_fonts/`,
  wasmUrl: `${ASSETS}wasm/`,
};

/** Loaded on demand: pdf.js is large and only runs in the browser. The legacy build also covers older browsers. */
async function loadPdfjs() {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = `${ASSETS}pdf.worker.min.mjs`;
  return pdfjs;
}

export async function openLocalPdf(file: File): Promise<PDFDocumentProxy> {
  const pdfjs = await loadPdfjs();
  return pdfjs.getDocument({ ...OPTIONS, data: new Uint8Array(await file.arrayBuffer()) }).promise;
}

/** Runs `attempt` once more when it fails for a reason that may pass, such as a dropped connection. */
export async function withRetry<T>(attempt: () => Promise<T>): Promise<T> {
  try {
    return await attempt();
  } catch {
    return attempt();
  }
}

async function fetchChunk(fileId: string, index: number): Promise<Uint8Array> {
  return withRetry(async () => {
    const response = await fetch(`/api/book-files/${fileId}/chunks/${index}`);
    if (!response.ok) throw new Error(`Chunk ${index} failed: ${response.status}`);
    return new Uint8Array(await response.arrayBuffer());
  });
}

/**
 * Opens a stored file and downloads only the chunks pdf.js asks for.
 * pdf.js waits forever for a chunk that never arrives, so failures are reported through `onError`.
 */
export async function openStoredPdf(file: BookFile, onError: (error: Error) => void): Promise<PDFDocumentProxy> {
  const pdfjs = await loadPdfjs();
  let fail: (error: Error) => void = () => {};
  const failed = new Promise<never>((_resolve, reject) => { fail = reject; });

  class ChunkTransport extends pdfjs.PDFDataRangeTransport {
    override requestDataRange(begin: number, end: number) {
      void this.load(begin, end).catch((error: Error) => { fail(error); onError(error); });
    }

    private async load(begin: number, end: number) {
      const first = Math.floor(begin / CHUNK_BYTES);
      const last = Math.floor((end - 1) / CHUNK_BYTES);
      const chunks = await Promise.all(Array.from({ length: last - first + 1 }, (_, i) => fetchChunk(file.id, first + i)));
      const range = new Uint8Array(end - begin);
      chunks.forEach((chunk, i) => {
        const start = (first + i) * CHUNK_BYTES;
        const from = Math.max(begin, start);
        const to = Math.min(end, start + chunk.length);
        range.set(chunk.subarray(from - start, to - start), from - begin);
      });
      this.onDataRange(begin, range);
    }
  }

  const task = pdfjs.getDocument({
    ...OPTIONS, range: new ChunkTransport(file.size, null),
    rangeChunkSize: CHUNK_BYTES, disableAutoFetch: true, disableStream: true,
  });
  try {
    return await Promise.race([task.promise, failed]);
  } catch (error) {
    void task.destroy();
    throw error;
  }
}

function fitViewport(page: PDFPageProxy, width: number, height: number) {
  const natural = page.getViewport({ scale: 1 });
  return page.getViewport({ scale: Math.min(width / natural.width, height / natural.height) });
}

/**
 * Invisible text lying exactly over a page drawn at the same size, so that it can be selected.
 * Null when the page has no text, such as a scan.
 */
export async function renderText(pdf: PDFDocumentProxy, page: number, width: number, height: number): Promise<HTMLElement | null> {
  const [{ TextLayer }, proxy] = await Promise.all([loadPdfjs(), pdf.getPage(page)]);
  const viewport = fitViewport(proxy, width, height);
  const layer = document.createElement("div");
  layer.dataset.textPage = String(page);
  layer.style.setProperty("--total-scale-factor", String(viewport.scale * proxy.userUnit));
  layer.style.left = `${(width - viewport.width) / 2}px`;
  layer.style.top = `${(height - viewport.height) / 2}px`;
  await new TextLayer({ textContentSource: proxy.streamTextContent(), container: layer, viewport }).render();
  return layer.textContent?.trim() ? layer : null;
}

export type PageDrawing = { canvas: Promise<HTMLCanvasElement>; /** Stops the work; `canvas` then rejects. */ cancel: () => void };

/**
 * Draws a page as large as fits in the given size, keeping its own proportions.
 * Drawing normally follows the screen and stops in a background tab; `background` keeps it going.
 */
export function renderPage(
  pdf: PDFDocumentProxy, page: number, width: number, height: number, { background = false } = {},
): PageDrawing {
  let cancelled = false;
  let task: RenderTask | undefined;
  async function draw() {
    const proxy = await pdf.getPage(page);
    if (cancelled) throw new Error("Drawing cancelled");
    const viewport = fitViewport(proxy, width, height);
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(viewport.width));
    canvas.height = Math.max(1, Math.round(viewport.height));
    task = proxy.render({ canvas, viewport, intent: background ? "print" : "display" });
    await task.promise;
    return canvas;
  }
  return { canvas: draw(), cancel: () => { cancelled = true; task?.cancel(); } };
}
