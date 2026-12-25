import { describe, expect, it } from "vitest";
import { joinLines, quotePage } from "@/features/reader/passage";

describe("joinLines", () => {
  it("joins printed lines into running text", () => {
    expect(joinLines("  Đọc sách là\ntrò chuyện  với \n người xưa.\n")).toBe("Đọc sách là trò chuyện với người xưa.");
  });
  it("joins words split at the end of a line, and keeps other hyphens", () => {
    expect(joinLines("a remark-\nable book")).toBe("a remarkable book");
    expect(joinLines("re\u00ad\nmark")).toBe("remark");
    expect(joinLines("Hà Nội -\nHuế, well-known, 1990-\n1995")).toBe("Hà Nội - Huế, well-known, 1990- 1995");
  });
  it("composes Vietnamese marks and drops characters the database refuses", () => {
    expect(joinLines("tie\u0302\u0301ng\u0000 Vie\u0323\u0302t")).toBe("tiếng Việt");
  });
});

describe("quotePage", () => {
  it("leaves the page blank when it is beyond the printed book", () => {
    expect(quotePage(12, null)).toBe("12");
    expect(quotePage(12, 12)).toBe("12");
    expect(quotePage(13, 12)).toBe("");
  });
});
