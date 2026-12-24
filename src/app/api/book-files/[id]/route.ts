import { z } from "zod";
import { respond } from "@/features/reader/http";
import { setLastPage } from "@/features/reader/service";
import { NotFoundError } from "@/lib/errors";
import { isUuid } from "@/lib/validation";

const bodySchema = z.object({ lastPage: z.number().int() });

/** A route rather than a server action: an action would refresh the whole app after every page turn. */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return respond(async (userId) => {
    const { id } = await params;
    if (!isUuid(id)) throw new NotFoundError();
    const { lastPage } = bodySchema.parse(await request.json().catch(() => null));
    await setLastPage(userId, id, lastPage);
    return new Response(null, { status: 204 });
  });
}
