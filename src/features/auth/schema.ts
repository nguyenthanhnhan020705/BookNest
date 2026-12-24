import { z } from "zod";
import { requiredText } from "@/lib/validation";

const email = z.string().trim().toLowerCase().pipe(z.email("Email không hợp lệ."));
export const newPassword = z.string().min(8, "Mật khẩu cần ít nhất 8 ký tự.").max(128, "Mật khẩu tối đa 128 ký tự.");

export const loginSchema = z.object({ email, password: z.string().min(1, "Vui lòng nhập mật khẩu.") });
export const registerSchema = z.object({ name: requiredText(100, "Vui lòng nhập tên hiển thị."), email, password: newPassword });
export const forgotSchema = z.object({ email });
export const resetSchema = z
  .object({ password: newPassword, confirm: z.string() })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "Mật khẩu nhập lại chưa khớp." });
