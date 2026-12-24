import { and, like, type Column, type SQL } from "drizzle-orm";

import { stripNul } from "./names";

export { cleanName, normalizeTagName } from "./names";

/** Lowercases and strips Vietnamese diacritics: "Đắc nhân tâm" -> "dac nhan tam". */
export function normalizeSearch(value: string): string {
  return stripNul(value)
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[đĐ]/g, "d")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

export function buildSearchText(...parts: (string | null | undefined)[]): string {
  return normalizeSearch(parts.filter(Boolean).join(" "));
}

/** Every word of the query must appear in the normalized column. Undefined when the query is blank. */
export function matchesSearch(column: Column, query: string | undefined): SQL | undefined {
  const words = normalizeSearch(query ?? "").split(" ").filter(Boolean).slice(0, 10);
  if (words.length === 0) return undefined;
  return and(...words.map((word) => like(column, `%${word.replace(/[\\%_]/g, "\\$&")}%`)));
}

export function excerpt(markdown: string, max = 180): string {
  const plain = markdown
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/^[#>\-*\s]+/gm, "")
    .replace(/[*_`~]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return plain.length > max ? `${plain.slice(0, max).trimEnd()}…` : plain;
}
