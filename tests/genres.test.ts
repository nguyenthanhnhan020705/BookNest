import { describe, expect, it } from "vitest";
import { COMMON_GENRES, suggestGenres } from "@/features/books/genres";

describe("genre suggestions", () => {
  it("offers common genres to a new reader", () => {
    expect(suggestGenres([], "")).toEqual(COMMON_GENRES.slice(0, 12));
  });

  it("puts the reader's own genres first, without repeating them", () => {
    const result = suggestGenres(["Truyện tranh", "tiểu  thuyết"], "");
    expect(result.slice(0, 2)).toEqual(["Truyện tranh", "tiểu  thuyết"]);
    expect(result).not.toContain("Tiểu thuyết");
    expect(result).toHaveLength(12);
  });

  it("narrows down while typing, with or without diacritics", () => {
    expect(suggestGenres(["Tâm linh"], "tam")).toEqual(["Tâm linh", "Tâm lý học"]);
    expect(suggestGenres([], "LỊCH")).toEqual(["Lịch sử"]);
    expect(suggestGenres([], "xyz")).toEqual([]);
  });

  it("keeps every choice visible once a genre is picked, so it can be changed", () => {
    const all = suggestGenres([], "");
    expect(suggestGenres([], "Tiểu thuyết")).toEqual(all);
    // A picked genre outside the first twelve is still shown.
    const own = Array.from({ length: 15 }, (_, i) => `Loại ${i + 10}`);
    expect(suggestGenres(own, "Loại 24")).toContain("Loại 24");
  });
});
