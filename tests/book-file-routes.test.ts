import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PATCH } from "@/app/api/book-files/[id]/route";
import { GET, PUT } from "@/app/api/book-files/[id]/chunks/[index]/route";
import { createBook } from "@/features/books/service";
import { CHUNK_BYTES } from "@/features/reader/limits";
import { finishUpload, getBookFile, saveChunk, startUpload } from "@/features/reader/service";
import { createUser } from "./helpers";

const session = vi.hoisted(() => ({ userId: null as string | null }));
vi.mock("@/lib/session", () => ({
  getSessionUser: async () => (session.userId ? { id: session.userId, name: "A", email: "a@example.com" } : null),
}));

const DATA = Buffer.from("%PDF-1.7 nội dung");
const chunkParams = (id: string, index: string) => ({ params: Promise.resolve({ id, index }) });
const get = (id: string, index = "0") => GET(new Request("http://localhost/x"), chunkParams(id, index));
const put = (id: string, body: Buffer, index = "0") =>
  PUT(new Request("http://localhost/x", { method: "PUT", body: new Uint8Array(body) }), chunkParams(id, index));
const patch = (id: string, body: string) =>
  PATCH(new Request("http://localhost/x", { method: "PATCH", body }), { params: Promise.resolve({ id }) });

let owner: string;
let bookId: string;
const start = async () => (await startUpload(owner, bookId, { name: "a.pdf", size: DATA.length, pageCount: 3 })).id;
async function finished() {
  const id = await start();
  await saveChunk(owner, id, 0, DATA);
  await finishUpload(owner, id);
  return id;
}

beforeEach(async () => {
  owner = await createUser();
  bookId = (await createBook(owner, { title: "A" }, "2026-06-15")).id;
  session.userId = owner;
});

describe("book file routes", () => {
  it("needs a signed-in user", async () => {
    const id = await finished();
    session.userId = null;
    const statuses = [await get(id), await put(id, DATA), await patch(id, '{"lastPage":2}')].map((r) => r.status);
    expect(statuses).toEqual([401, 401, 401]);
  });

  it("answers 404 for bad ids, bad indexes and files of other accounts", async () => {
    const id = await finished();
    for (const response of [
      await get("abc"), await get(randomUUID()), await get(id, "-1"), await get(id, "abc"), await get(id, "99999999999"),
      await put("abc", DATA), await put(id, DATA, "abc"), await patch("abc", '{"lastPage":2}'),
    ]) expect(response.status).toBe(404);
    const pending = await start();
    session.userId = await createUser();
    for (const response of [await get(id), await put(pending, DATA), await patch(id, '{"lastPage":2}')]) {
      expect(response.status).toBe(404);
    }
  });

  it("stores a chunk and rejects wrong lengths", async () => {
    const id = await start();
    expect((await put(id, Buffer.alloc(CHUNK_BYTES + 1))).status).toBe(413);
    const short = await put(id, DATA.subarray(1));
    expect(short.status).toBe(400);
    expect(await short.json()).toEqual({ error: expect.stringContaining("chưa đầy đủ") });
    expect((await put(id, DATA)).status).toBe(204);
    await finishUpload(owner, id);
  });

  it("serves private, cacheable bytes", async () => {
    const response = await get(await finished());
    expect(response.status).toBe(200);
    expect(Buffer.from(await response.arrayBuffer()).equals(DATA)).toBe(true);
    expect(Object.fromEntries(response.headers)).toMatchObject({
      "content-type": "application/octet-stream", "cache-control": "private, max-age=31536000, immutable", vary: "Cookie",
    });
  });

  it("saves the current page", async () => {
    const id = await finished();
    expect((await patch(id, '{"lastPage":2}')).status).toBe(204);
    for (const body of ['{"lastPage":0}', '{"lastPage":"2"}', "null", "{"]) expect((await patch(id, body)).status, body).toBe(400);
    expect(await getBookFile(owner, bookId)).toMatchObject({ lastPage: 2 });
  });
});
