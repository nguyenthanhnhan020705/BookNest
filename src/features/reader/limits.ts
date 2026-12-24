export const MAX_PDF_BYTES = 50 * 1024 * 1024;
/** Below the 4.5 MB request limit of common serverless hosts. */
export const CHUNK_BYTES = 2 * 1024 * 1024;

export const chunkCount = (size: number) => Math.ceil(size / CHUNK_BYTES);

/** Every chunk is full except the last one. */
export const chunkLength = (size: number, index: number) =>
  Math.max(0, Math.min(CHUNK_BYTES, size - index * CHUNK_BYTES));
