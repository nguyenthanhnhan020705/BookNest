import { describe, expect, it } from "vitest";
import { clampPage, firstPage, fitPage, lastSpread, pagesOf, spreadIndex } from "@/features/reader/paging";

describe("reader paging", () => {
  it("puts page 1 alone on the right, then pairs pages", () => {
    expect(pagesOf(0, 5, false)).toEqual({ left: null, right: 1 });
    expect(pagesOf(1, 5, false)).toEqual({ left: 2, right: 3 });
    expect(pagesOf(2, 4, false)).toEqual({ left: 4, right: null });
    expect(pagesOf(3, 5, true)).toEqual({ left: null, right: 4 });
  });

  it("finds the last spread", () => {
    expect([lastSpread(1, false), lastSpread(4, false), lastSpread(5, false), lastSpread(5, true)]).toEqual([0, 2, 2, 4]);
  });

  it("finds the spread of a page and back", () => {
    expect([spreadIndex(1, false), spreadIndex(3, false), spreadIndex(3, true)]).toEqual([0, 1, 2]);
    expect([firstPage(pagesOf(0, 5, false)), firstPage(pagesOf(1, 5, false)), firstPage(pagesOf(2, 5, true))]).toEqual([1, 2, 3]);
  });

  it("keeps a typed page inside the book", () => {
    expect([clampPage(0, 5), clampPage(9, 5), clampPage(2.7, 5), clampPage(Number.NaN, 5)]).toEqual([1, 5, 2, 1]);
  });

  it("fits pages by width or height", () => {
    expect(fitPage({ width: 1000, height: 400 }, 0.5, false, 1)).toEqual({ width: 200, height: 400 });
    expect(fitPage({ width: 300, height: 900 }, 0.5, true, 2)).toEqual({ width: 600, height: 1200 });
  });
});
