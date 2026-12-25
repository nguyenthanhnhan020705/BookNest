import { normalizeSearch, normalizeTagName } from "@/lib/names";

/** Only suggestions: a book can have any genre. */
export const COMMON_GENRES = [
  "Tiểu thuyết", "Kỹ năng sống", "Kinh doanh", "Tâm lý học", "Văn học", "Khoa học", "Lịch sử", "Công nghệ", "Thiếu nhi",
  "Ngoại ngữ", "Triết học", "Giáo trình", "Truyện tranh", "Trinh thám", "Tài chính", "Sức khỏe", "Nghệ thuật", "Hồi ký",
];

const LIMIT = 12;

export const isSameGenre = (a: string, b: string) => normalizeTagName(a) === normalizeTagName(b);

/** The reader's own genres, then common ones; only those matching `typed`, unless it already is one of them. */
export function suggestGenres(own: string[], typed: string): string[] {
  const all = new Map<string, string>();
  for (const genre of [...own, ...COMMON_GENRES]) {
    const key = normalizeTagName(genre);
    if (!all.has(key)) all.set(key, genre);
  }
  const genres = [...all.values()];
  const picked = genres.findIndex((genre) => isSameGenre(genre, typed));
  if (picked >= LIMIT) return [...genres.slice(0, LIMIT - 1), genres[picked]!];
  if (picked >= 0) return genres.slice(0, LIMIT);
  const query = normalizeSearch(typed);
  return genres.filter((genre) => normalizeSearch(genre).includes(query)).slice(0, LIMIT);
}
