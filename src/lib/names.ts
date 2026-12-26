/** PostgreSQL cannot store NUL characters, which some PDF copies contain. */
export const stripNul = (value: string) => value.replaceAll("\0", "");

export function cleanName(value: string): string {
  return value.normalize("NFC").replace(/\s+/g, " ").trim();
}

/** Identity of a tag or topic. Keeps diacritics: "ma" and "má" are different words. */
export function normalizeTagName(value: string): string {
  return cleanName(value).toLowerCase();
}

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

/** At most `max` units, never ending in half of an emoji: half a character differs between server and browser. */
export const cutText = (text: string, max: number) => text.slice(0, max).replace(/[\uD800-\uDBFF]$/, "");
