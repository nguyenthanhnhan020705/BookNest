import { createAuthClient } from "better-auth/react";

export const authClient = createAuthClient();

const MESSAGES: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: "Email hoặc mật khẩu không đúng.",
  USER_ALREADY_EXISTS: "Email này đã được đăng ký.",
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: "Email này đã được đăng ký.",
  INVALID_EMAIL: "Email không hợp lệ.",
  INVALID_PASSWORD: "Mật khẩu hiện tại không đúng.",
  PASSWORD_TOO_SHORT: "Mật khẩu cần ít nhất 8 ký tự.",
  PASSWORD_TOO_LONG: "Mật khẩu tối đa 128 ký tự.",
  INVALID_TOKEN: "Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn.",
};

export function authErrorMessage(error: { code?: string; status?: number } | null | undefined): string {
  if (error?.status === 429) return "Bạn thử quá nhiều lần. Vui lòng đợi một lát rồi thử lại.";
  return MESSAGES[error?.code ?? ""] ?? "Có lỗi xảy ra. Vui lòng thử lại.";
}
