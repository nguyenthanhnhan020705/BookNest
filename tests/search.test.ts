import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/db";
import { books, knowledgeNotes, readingJournals } from "@/db/schema";
import { createHighlight } from "@/features/highlights/service";
import { search, snippet } from "@/features/search/service";
import { createTag, createTopic } from "@/features/taxonomy/manage";
import { buildSearchText } from "@/lib/text";
import { createUser } from "./helpers";

let me: string;
let other: string;

beforeEach(async () => {
  [me, other] = [await createUser(), await createUser()];
  for (const userId of [me, other]) {
    await db.insert(books).values([
      { userId, title: "Tâm lý đám đông", author: "Gustave Le Bon", searchText: buildSearchText("Tâm lý đám đông", "Gustave Le Bon") },
      { userId, title: "Sách khác", author: "Trần Tâm Lý", searchText: buildSearchText("Sách khác", "Trần Tâm Lý") },
    ]);
    await db.insert(knowledgeNotes).values({ userId, title: "N", content: "Về tâm lý", searchText: buildSearchText("N", "Về tâm lý") });
    await db.insert(readingJournals).values({
      userId, title: "J", content: "Tâm lý", entryDate: "2026-05-01", searchText: buildSearchText("J", "Tâm lý"),
    });
    await createHighlight(userId, { quote: "Tâm lý là 100% thói quen", savedOn: "2026-05-01" });
    await createTopic(userId, { name: "Tâm lý học" });
    await createTag(userId, { name: "tâm-lý" });
  }
});

const totals = async (q: string) => Object.fromEntries((await search(me, q)).map((g) => [g.type, g.total]));

describe("global search", () => {
  it("finds every kind of content without diacritics, only for this account", async () => {
    expect(await totals("tam ly")).toEqual({ books: 2, notes: 1, highlights: 1, journals: 1, topics: 1, tags: 1 });
    const mine = (await search(me, "tam ly")).flatMap((g) => g.items.map((i) => i.id));
    const theirs = new Set((await search(other, "tam ly")).flatMap((g) => g.items.map((i) => i.id)));
    expect(mine.some((id) => theirs.has(id))).toBe(false);
  });

  it("finds books by author", async () => {
    expect((await search(me, "le bon"))[0]?.items[0]?.title).toBe("Tâm lý đám đông");
  });

  it("treats wildcards literally and returns nothing for blank or unknown text", async () => {
    expect(await totals("100%")).toEqual({ highlights: 1 });
    expect(await totals("%")).toEqual({ highlights: 1 });
    expect(await totals("_")).toEqual({});
    expect(await totals("   ")).toEqual({});
    expect(await totals("\u0301")).toEqual({});
    expect(await totals("khongtontai")).toEqual({});
  });

  it("limits groups and pages one type", async () => {
    await db.insert(knowledgeNotes).values(
      Array.from({ length: 30 }, (_, i) => ({ userId: me, title: `Bài ${i}`, content: "x", searchText: `bai ${i}` })),
    );
    expect((await search(me, "bài"))[0]).toMatchObject({ type: "notes", total: 30, items: { length: 5 } });
    expect((await search(me, "bài", "notes", 2))[0]!.items).toHaveLength(6);
    expect(await search(me, "bài", "tags")).toEqual([]);
  });

  it("shows the text around the match", () => {
    const text = `${"đầu ".repeat(100)}KỶ LUẬT ${"cuối ".repeat(100)}`;
    expect(snippet(text, "ky luat")).toMatch(/^….*KỶ LUẬT.*…$/);
    expect(snippet("Ngắn", "ngan")).toBe("Ngắn");
  });
});
