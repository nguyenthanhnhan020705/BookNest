import "server-only";
import { revalidatePath } from "next/cache";
import { unstable_rethrow } from "next/navigation";
import { ZodError } from "zod";
import { fieldErrorsOf } from "./validation";
import { UserError } from "./errors";
import { getSessionUser } from "./session";
import type { ActionResult } from "./result";

export type { ActionResult } from "./result";

/**
 * Runs a mutation for the signed-in user. Expected errors become messages;
 * anything else is logged and hidden behind a generic message.
 */
export async function runAction<T>(fn: (userId: string) => Promise<T>): Promise<ActionResult<T>> {
  try {
    const user = await getSessionUser();
    // Not a redirect: that would throw away what the user typed.
    if (!user) return { ok: false, error: "Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại ở một tab mới rồi quay lại đây lưu, nội dung bạn nhập vẫn còn." };
    const data = await fn(user.id);
    // Counts and progress appear on many pages, so refresh the whole signed-in area.
    revalidatePath("/", "layout");
    return { ok: true, data };
  } catch (error) {
    unstable_rethrow(error);
    if (error instanceof ZodError) {
      return { ok: false, error: "Vui lòng kiểm tra lại thông tin đã nhập.", fieldErrors: fieldErrorsOf(error) };
    }
    if (error instanceof UserError) {
      return { ok: false, error: error.message, fieldErrors: error.fieldErrors };
    }
    console.error(error);
    return { ok: false, error: "Có lỗi xảy ra, thay đổi chưa được lưu. Vui lòng thử lại." };
  }
}
