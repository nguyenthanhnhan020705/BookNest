import { getCover } from "@/features/books/cover";
import { NotFoundError } from "@/lib/errors";
import { getSessionUser } from "@/lib/session";
import { isUuid } from "@/lib/validation";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) return new Response(null, { status: 401 });
  const { id } = await params;
  if (!isUuid(id)) return new Response(null, { status: 404 });
  try {
    const cover = await getCover(user.id, id);
    // The ?v= key changes with every new cover, so such a response never goes stale.
    const versioned = new URL(request.url).searchParams.has("v");
    return new Response(new Uint8Array(cover.data), {
      headers: {
        "Content-Type": cover.contentType,
        "Cache-Control": versioned ? "private, max-age=31536000, immutable" : "private, no-cache",
        Vary: "Cookie",
      },
    });
  } catch (error) {
    if (error instanceof NotFoundError) return new Response(null, { status: 404 });
    console.error(error);
    return new Response(null, { status: 500 });
  }
}
