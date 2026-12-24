import { respond } from "@/features/reader/http";
import { CHUNK_BYTES } from "@/features/reader/limits";
import { getChunk, saveChunk } from "@/features/reader/service";
import { NotFoundError } from "@/lib/errors";
import { isUuid } from "@/lib/validation";

type Context = { params: Promise<{ id: string; index: string }> };

async function parseParams({ params }: Context) {
  const { id, index } = await params;
  if (!isUuid(id) || !/^\d{1,4}$/.test(index)) throw new NotFoundError();
  return { id, index: Number(index) };
}

export async function PUT(request: Request, context: Context) {
  return respond(async (userId) => {
    const { id, index } = await parseParams(context);
    const tooLarge = () => new Response(null, { status: 413 });
    if (Number(request.headers.get("content-length")) > CHUNK_BYTES) return tooLarge();
    const data = Buffer.from(await request.arrayBuffer());
    if (data.length > CHUNK_BYTES) return tooLarge();
    await saveChunk(userId, id, index, data);
    return new Response(null, { status: 204 });
  });
}

export async function GET(_request: Request, context: Context) {
  return respond(async (userId) => {
    const { id, index } = await parseParams(context);
    const data = await getChunk(userId, id, index);
    return new Response(new Uint8Array(data), {
      headers: {
        "Content-Type": "application/octet-stream",
        // A finished file never changes; replacing it creates a new id.
        "Cache-Control": "private, max-age=31536000, immutable",
        Vary: "Cookie",
      },
    });
  });
}
