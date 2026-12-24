export function cleanName(value: string): string {
  return value.normalize("NFC").replace(/\s+/g, " ").trim();
}

/** Identity of a tag or topic. Keeps diacritics: "ma" and "má" are different words. */
export function normalizeTagName(value: string): string {
  return cleanName(value).toLowerCase();
}
