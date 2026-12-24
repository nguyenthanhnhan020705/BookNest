import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { db } from "@/db";
import { knowledgeNotes, noteLinks } from "@/db/schema";
import { layoutGraph } from "@/features/links/graph-layout";
import {
  createLink, deleteLink, getGraph, listLinks, listRelated, searchLinkCandidates, updateLinkReason,
} from "@/features/links/service";
import { deleteNote } from "@/features/notes/service";
import { buildSearchText } from "@/lib/text";
import { createUser } from "./helpers";

async function addNotes(userId: string, ...titles: string[]): Promise<string[]> {
  const rows = await db.insert(knowledgeNotes)
    .values(titles.map((title) => ({ userId, title, content: "x", searchText: buildSearchText(title) })))
    .returning({ id: knowledgeNotes.id });
  return rows.map((row) => row.id);
}

describe("note links", () => {
  it("shows a link from both sides, in either creation order", async () => {
    const userId = await createUser();
    const [a, b, c] = (await addNotes(userId, "A", "B", "C")) as [string, string, string];
    await createLink(userId, { noteId: a, otherId: b, reason: "cùng ý" });
    await createLink(userId, { noteId: c, otherId: a, reason: "" });
    expect((await listRelated(userId, a)).map((r) => r.note.title).sort()).toEqual(["B", "C"]);
    expect(await listRelated(userId, b)).toMatchObject([{ reason: "cùng ý", note: { id: a, title: "A" } }]);
    expect(await listRelated(userId, c)).toMatchObject([{ reason: null, note: { id: a } }]);
    expect((await listLinks(userId)).total).toBe(2);
  });

  it("rejects duplicates in both directions and self-links", async () => {
    const userId = await createUser();
    const [a, b] = (await addNotes(userId, "A", "B")) as [string, string];
    await createLink(userId, { noteId: a, otherId: b, reason: null });
    await expect(createLink(userId, { noteId: a, otherId: b, reason: null })).rejects.toThrow("đã được liên kết");
    await expect(createLink(userId, { noteId: b, otherId: a, reason: null })).rejects.toThrow("đã được liên kết");
    await expect(createLink(userId, { noteId: a, otherId: a, reason: null })).rejects.toThrow("chính nó");
    await expect(createLink(userId, { noteId: a, otherId: "", reason: null })).rejects.toThrow("chọn một ghi chú");
    expect((await listLinks(userId)).total).toBe(1);
  });

  it("edits the reason, deletes the link and keeps the notes", async () => {
    const userId = await createUser();
    const [a, b] = (await addNotes(userId, "A", "B")) as [string, string];
    const { id } = await createLink(userId, { noteId: a, otherId: b, reason: null });
    await updateLinkReason(userId, id, { reason: " bổ trợ " });
    expect((await listRelated(userId, b))[0]!.reason).toBe("bổ trợ");
    await deleteLink(userId, id);
    expect(await listRelated(userId, a)).toEqual([]);
    expect(await db.select().from(knowledgeNotes).where(eq(knowledgeNotes.userId, userId))).toHaveLength(2);
  });

  it("removes links with a deleted note and leaves no orphans", async () => {
    const userId = await createUser();
    const [a, b, c] = (await addNotes(userId, "A", "B", "C")) as [string, string, string];
    await createLink(userId, { noteId: a, otherId: b, reason: null });
    await createLink(userId, { noteId: b, otherId: c, reason: null });
    await deleteNote(userId, a);
    expect(await db.select().from(noteLinks).where(eq(noteLinks.userId, userId))).toHaveLength(1);
    expect((await listRelated(userId, b)).map((r) => r.note.id)).toEqual([c]);
  });

  it("suggests only the user's unlinked notes", async () => {
    const [userId, other] = [await createUser(), await createUser()];
    const [a, b] = (await addNotes(userId, "Gốc", "Tâm lý học", "Tâm trí", "Kinh tế")) as [string, string];
    await addNotes(other, "Tâm sự");
    const find = async (q: string) => (await searchLinkCandidates(userId, a, q)).map((n) => n.title).sort();
    expect(await find("tam")).toEqual(["Tâm lý học", "Tâm trí"]);
    await createLink(userId, { noteId: a, otherId: b, reason: null });
    expect(await find("tam")).toEqual(["Tâm trí"]);
    expect(await find("")).toEqual(["Kinh tế", "Tâm trí"]);
    await expect(searchLinkCandidates(other, a, "")).rejects.toThrow("không tồn tại");
  });

  it("isolates accounts", async () => {
    const [userA, userB] = [await createUser(), await createUser()];
    const [a1, a2] = (await addNotes(userA, "A1", "A2")) as [string, string];
    const [b1] = (await addNotes(userB, "B1")) as [string];
    await expect(createLink(userB, { noteId: b1, otherId: a1, reason: null })).rejects.toThrow("không tồn tại");
    const { id } = await createLink(userA, { noteId: a1, otherId: a2, reason: "riêng" });
    await expect(updateLinkReason(userB, id, { reason: "x" })).rejects.toThrow("Không tìm thấy");
    await expect(deleteLink(userB, id)).rejects.toThrow("Không tìm thấy");
    expect(await listRelated(userB, a1)).toEqual([]);
    expect((await listLinks(userB)).total).toBe(0);
    expect((await getGraph(userB)).nodes).toEqual([]);
    expect((await listRelated(userA, a1))[0]!.reason).toBe("riêng");
  });

  it("limits the graph to the most connected notes and drops dangling edges", async () => {
    const userId = await createUser();
    const [hub, x, y] = (await addNotes(userId, "Hub", "X", "Y", "Alone")) as [string, string, string];
    await createLink(userId, { noteId: hub, otherId: x, reason: null });
    await createLink(userId, { noteId: hub, otherId: y, reason: null });
    const full = await getGraph(userId);
    expect(full).toMatchObject({ linkedNotes: 3, nodes: [{ id: hub, degree: 2 }, {}, {}] });
    expect(full.edges).toHaveLength(2);
    const capped = await getGraph(userId, 2);
    expect(capped.nodes).toHaveLength(2);
    expect(capped.edges).toHaveLength(1);
    expect(capped.linkedNotes).toBe(3);
  });
});

describe("graph layout", () => {
  const box = { width: 960, height: 640, padding: 70 };

  it("is deterministic, stays inside the box and separates 100 nodes", () => {
    const ids = Array.from({ length: 100 }, (_, i) => `n${i}`);
    const edges = ids.slice(1).map((id, i): [string, string] => [`n${Math.floor(i / 3)}`, id]);
    const points = layoutGraph(ids, edges, box);
    expect(layoutGraph(ids, edges, box)).toEqual(points);
    const list = [...points.values()];
    expect(list).toHaveLength(100);
    for (const { x, y } of list) {
      expect(x).toBeGreaterThanOrEqual(box.padding - 0.001);
      expect(x).toBeLessThanOrEqual(box.width - box.padding + 0.001);
      expect(y).toBeGreaterThanOrEqual(box.padding - 0.001);
      expect(y).toBeLessThanOrEqual(box.height - box.padding + 0.001);
    }
    const closest = Math.min(...list.flatMap((p, i) => list.slice(i + 1).map((q) => Math.hypot(p.x - q.x, p.y - q.y))));
    expect(closest).toBeGreaterThan(8);
  });

  it("puts linked notes closer together than unlinked ones", () => {
    const p = layoutGraph(["a", "b", "c", "d"], [["a", "b"], ["c", "d"]], box);
    const distance = (i: string, j: string) => Math.hypot(p.get(i)!.x - p.get(j)!.x, p.get(i)!.y - p.get(j)!.y);
    expect(distance("a", "b")).toBeLessThan(distance("a", "c"));
  });

  it("handles empty and single-node graphs", () => {
    expect(layoutGraph([], [], box).size).toBe(0);
    expect(layoutGraph(["a"], [], box).get("a")).toEqual({ x: 480, y: 320 });
  });
});
