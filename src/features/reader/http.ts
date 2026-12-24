import { ZodError } from "zod";
import { NotFoundError, UserError } from "@/lib/errors";
import { getSessionUser } from "@/lib/session";

/** Runs a route handler for the signed-in user and turns expected errors into responses. */
export async function respond(fn: (userId: string) => Promise<Response>): Promise<Response> {
  try {
    const user = await getSessionUser();
    if (!user) return new Response(null, { status: 401 });
    return await fn(user.id);
  } catch (error) {
    if (error instanceof NotFoundError) return new Response(null, { status: 404 });
    if (error instanceof UserError) return Response.json({ error: error.message }, { status: 400 });
    if (error instanceof ZodError) return Response.json({ error: "Dữ liệu gửi lên không hợp lệ." }, { status: 400 });
    console.error(error);
    return new Response(null, { status: 500 });
  }
}
