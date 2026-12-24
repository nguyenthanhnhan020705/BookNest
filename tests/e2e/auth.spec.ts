import { randomUUID } from "node:crypto";
import net from "node:net";
import { expect, newAccount, PASSWORD, test } from "./fixtures";

const PRIVATE = ["/dashboard", "/library", "/reading", "/goals", "/journal", "/vault", "/highlights", "/topics", "/connections", "/search?q=a", "/settings"];

test("khách không vào được trang riêng tư và API", async ({ page, request }) => {
  for (const path of PRIVATE) {
    await page.goto(path);
    await expect(page, path).toHaveURL(/\/login$/);
  }
  expect((await request.get("/api/export/backup")).status()).toBe(401);
  expect((await request.get(`/api/covers/${randomUUID()}`)).status()).toBe(401);
});

test("đăng ký qua form, từ chối dữ liệu sai, đăng xuất, đăng nhập lại", async ({ page }) => {
  const email = `${randomUUID()}@example.com`;
  await page.goto("/register");
  await page.getByLabel("Tên hiển thị").fill("Minh");
  await page.getByLabel("Email").fill("sai-email");
  await page.getByLabel("Mật khẩu").fill("ngan");
  await page.getByRole("button", { name: "Đăng ký" }).click();
  await expect(page.getByText("Email không hợp lệ.")).toBeVisible();
  await expect(page.getByText("Mật khẩu cần ít nhất 8 ký tự.")).toBeVisible();
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Mật khẩu").fill(PASSWORD);
  await page.getByRole("button", { name: "Đăng ký" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);

  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "Đăng xuất" }).first().click();
  await expect(page).toHaveURL(/\/login$/);
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login$/);

  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Mật khẩu").fill("sai-mat-khau");
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await expect(page.getByText("Email hoặc mật khẩu không đúng.")).toBeVisible();
  await page.getByLabel("Mật khẩu").fill(PASSWORD);
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
});

/** Minimal SMTP server: resolves with the first message it receives. */
function receiveMail(port: number): Promise<{ message: Promise<string>; close: () => void }> {
  return new Promise((ready, fail) => {
    let resolve!: (value: string) => void;
    const message = new Promise<string>((r) => { resolve = r; });
    const server = net.createServer((socket) => {
      let body: string | null = null;
      let buffer = "";
      socket.write("220 test\r\n");
      socket.on("data", (chunk) => {
        buffer += chunk.toString("utf8");
        for (let end = buffer.indexOf("\r\n"); end >= 0; end = buffer.indexOf("\r\n")) {
          const line = buffer.slice(0, end);
          buffer = buffer.slice(end + 2);
          if (body !== null) {
            if (line === ".") { resolve(body); body = null; socket.write("250 ok\r\n"); }
            else body += `${line}\n`;
          } else if (line === "DATA") { body = ""; socket.write("354 go\r\n"); }
          else if (line === "QUIT") socket.end("221 bye\r\n");
          else socket.write("250 ok\r\n");
        }
      });
      socket.on("error", () => {});
    });
    server.on("error", fail);
    server.listen(port, "127.0.0.1", () => ready({ message, close: () => server.close() }));
  });
}

function decodeBody(message: string): string {
  const [head = "", ...rest] = message.split("\n\n");
  const body = rest.join("\n\n");
  if (/base64/i.test(head)) return Buffer.from(body, "base64").toString("utf8");
  return body.replace(/=\n/g, "").replace(/=([0-9A-F]{2})/g, (_, hex: string) => String.fromCharCode(parseInt(hex, 16)));
}

test("đặt lại mật khẩu qua email; link chỉ dùng được một lần", async ({ browser, page, baseURL }) => {
  const { email, page: oldSession } = await newAccount(browser);
  const mail = await receiveMail(Number(new URL(baseURL!).port) + 1000);
  await page.goto("/forgot-password");
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Gửi liên kết đặt lại" }).click();
  await expect(page.getByRole("heading", { name: "Kiểm tra email của bạn" })).toBeVisible();
  const url = decodeBody(await mail.message).match(/http:\/\/\S+/)![0];
  mail.close();

  await page.goto(url);
  const resetUrl = page.url();
  await page.getByLabel("Mật khẩu mới", { exact: true }).fill("mat-khau-moi-2");
  await page.getByLabel("Nhập lại mật khẩu mới").fill("khac-nhau-3");
  await page.getByRole("button", { name: "Đổi mật khẩu" }).click();
  await expect(page.getByText("Mật khẩu nhập lại chưa khớp.")).toBeVisible();
  await page.getByLabel("Nhập lại mật khẩu mới").fill("mat-khau-moi-2");
  await page.getByRole("button", { name: "Đổi mật khẩu" }).click();
  await expect(page.getByRole("heading", { name: "Đã đổi mật khẩu" })).toBeVisible();

  await oldSession.goto("/dashboard");
  await expect(oldSession).toHaveURL(/\/login$/);

  await page.goto(resetUrl);
  await page.getByLabel("Mật khẩu mới", { exact: true }).fill("mat-khau-moi-4");
  await page.getByLabel("Nhập lại mật khẩu mới").fill("mat-khau-moi-4");
  await page.getByRole("button", { name: "Đổi mật khẩu" }).click();
  await expect(page.getByText("Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn.")).toBeVisible();

  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Mật khẩu").fill("mat-khau-moi-2");
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
});

test("đổi mật khẩu trong cài đặt đăng xuất thiết bị khác", async ({ browser, page: other }) => {
  const { email, page } = await newAccount(browser);
  await other.goto("/login");
  await other.getByLabel("Email").fill(email);
  await other.getByLabel("Mật khẩu").fill(PASSWORD);
  await other.getByRole("button", { name: "Đăng nhập" }).click();
  await expect(other).toHaveURL(/\/dashboard$/);

  await page.goto("/settings");
  await page.getByLabel("Mật khẩu hiện tại").fill("sai-mat-khau");
  await page.getByLabel(/^Mật khẩu mới/).fill("mat-khau-doi-5");
  await page.getByLabel("Nhập lại mật khẩu mới").fill("mat-khau-doi-5");
  await page.getByRole("button", { name: "Đổi mật khẩu" }).click();
  await expect(page.getByText("Mật khẩu hiện tại không đúng.")).toBeVisible();
  await page.getByLabel("Mật khẩu hiện tại").fill(PASSWORD);
  await page.getByLabel(/^Mật khẩu mới/).fill("mat-khau-doi-5");
  await page.getByLabel("Nhập lại mật khẩu mới").fill("mat-khau-doi-5");
  await page.getByRole("button", { name: "Đổi mật khẩu" }).click();
  await expect(page.getByText(/Đã đổi mật khẩu/)).toBeVisible();
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/dashboard$/);
  await other.goto("/dashboard");
  await expect(other).toHaveURL(/\/login$/);
});

test("đăng nhập sai liên tục bị giới hạn", async ({ request, baseURL }) => {
  const attempt = () => request.post("/api/auth/sign-in/email", {
    headers: { origin: baseURL! }, data: { email: "khong-co@example.com", password: "sai-mat-khau" },
  });
  const statuses: number[] = [];
  for (let i = 0; i < 6; i++) statuses.push((await attempt()).status());
  expect(statuses[0]).toBe(401);
  expect(statuses).toContain(429);
});
