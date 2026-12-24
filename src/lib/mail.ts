import "server-only";
import nodemailer from "nodemailer";

export async function sendPasswordResetEmail(to: string, url: string): Promise<void> {
  const host = process.env.SMTP_HOST;
  if (!host) {
    if (process.env.NODE_ENV === "production") {
      console.error("Password reset email not sent: SMTP_HOST is not configured.");
      return;
    }
    console.log(`\n[BookNest] Link đặt lại mật khẩu cho ${to}:\n${url}\n`);
    return;
  }
  const port = Number(process.env.SMTP_PORT || 587);
  const transport = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD } : undefined,
  });
  await transport.sendMail({
    from: process.env.MAIL_FROM || "BookNest <no-reply@localhost>",
    to,
    subject: "Đặt lại mật khẩu BookNest",
    text: `Bạn vừa yêu cầu đặt lại mật khẩu BookNest.\n\nMở liên kết sau trong vòng 1 giờ:\n${url}\n\nNếu không phải bạn yêu cầu, hãy bỏ qua email này.`,
  });
}
