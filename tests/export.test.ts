import { describe, expect, it } from "vitest";
import { db } from "@/db";
import { books, knowledgeNotes } from "@/db/schema";
import { toCsv } from "@/features/export/csv";
import { DATASETS } from "@/features/export/datasets";
import { getBackup, getDataset, getDatasetCsv } from "@/features/export/service";
import { saveSchedule } from "@/features/goals/schedule-service";
import { seedUser } from "../scripts/seed";
import { createUser } from "./helpers";

describe("csv", () => {
  it("quotes separators, quotes and line breaks", () => {
    expect(toCsv(["a", "b"], [{ a: 'nói "chào", rồi đi', b: "dòng 1\ndòng 2" }, { a: null, b: ["x", "y"] }]))
      .toBe('\uFEFFa,b\r\n"nói ""chào"", rồi đi","dòng 1\ndòng 2"\r\n,x; y\r\n');
  });

  it("neutralizes formulas but keeps numbers", () => {
    const csv = toCsv(["v"], ["=1+1", "+1", "-1", "@SUM(A1)", "\t=1", " =1", "a=1", -5].map((v) => ({ v })));
    expect(csv.slice(1).split("\r\n").slice(1, -1)).toEqual(["'=1+1", "'+1", "'-1", "'@SUM(A1)", "'\t=1", "' =1", "a=1", "-5"]);
  });
});

describe("export", () => {
  it("contains all of the account's data and nothing of others", async () => {
    const [userId, other] = [await createUser(), await createUser()];
    await seedUser(userId, "2026-03-10");
    await db.insert(books).values({ userId: other, title: "Bí mật của người khác" });
    await db.insert(knowledgeNotes).values({ userId: other, title: "Ghi chú riêng tư", content: "x" });

    const text = JSON.stringify(await getBackup(userId));
    const backup = JSON.parse(text);
    expect(backup).toMatchObject({ format: "booknest-backup", version: 1 });
    for (const dataset of DATASETS) expect(backup.data[dataset].length, dataset).toBeGreaterThan(0);
    expect(backup.data.books).toHaveLength(7);
    expect(text).not.toContain("người khác");
    expect(text).not.toContain("riêng tư");
    // The helper builds the email from the id, so look only at the records.
    expect(JSON.stringify(backup.data)).not.toContain(userId);
    expect(text).not.toContain("searchText");

    const topicIds = new Set(backup.data.topics.map((t: { id: string }) => t.id));
    const noteIds = new Set(backup.data.notes.map((n: { id: string }) => n.id));
    for (const note of backup.data.notes) {
      expect(note.tags.length).toBeGreaterThan(0);
      expect(note.topicIds.every((id: string) => topicIds.has(id))).toBe(true);
    }
    for (const link of backup.data.links) expect(noteIds.has(link.noteAId) && noteIds.has(link.noteBId)).toBe(true);

    expect((await getDataset(other, "books")).map((b) => b.title)).toEqual(["Bí mật của người khác"]);
  });

  it("includes only the account's own reading schedule, without its user id", async () => {
    const [userId, other] = [await createUser(), await createUser()];
    await saveSchedule(userId, { readAt: "20:30", weekdays: [1, 3], enabled: true }, "2026-03-10");
    const { readingSchedule } = await getBackup(userId);
    expect(readingSchedule).toEqual({
      readAt: "20:30", weekdays: [1, 3], enabled: true, startsOn: "2026-03-10",
      createdAt: expect.any(Date), updatedAt: expect.any(Date),
    });
    expect((await getBackup(other)).readingSchedule).toBeNull();
  });

  it("exports headers for an empty account", async () => {
    const userId = await createUser();
    for (const dataset of DATASETS) {
      const csv = await getDatasetCsv(userId, dataset);
      expect(csv.startsWith("\uFEFFid,")).toBe(true);
      expect(csv.split("\r\n")).toHaveLength(2);
      expect(csv).not.toContain("userId");
    }
  });
});
