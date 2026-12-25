import { randomInt, randomUUID } from "node:crypto";
import { test as base, expect, type Browser, type Page } from "@playwright/test";

export const PASSWORD = "mat-khau-thu-1";
const ip = () => `10.${randomInt(255)}.${randomInt(255)}.${randomInt(1, 255)}`;

/** A signed-in page of a new account. Each has its own client IP, so rate limits do not mix. */
export async function newAccount(browser: Browser, name = "Người đọc"): Promise<{ page: Page; email: string }> {
  const email = `${randomUUID()}@example.com`;
  const context = await browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": ip() } });
  const page = await context.newPage();
  const origin = test.info().project.use.baseURL!;
  const response = await page.request.post("/api/auth/sign-up/email", {
    headers: { origin }, data: { name, email, password: PASSWORD },
  });
  expect(response.ok(), await response.text()).toBe(true);
  return { page, email };
}

export const test = base.extend<{ account: { page: Page; email: string } }>({
  // The signed-out `page` gets its own IP per test too.
  extraHTTPHeaders: async ({}, provide) => { await provide({ "x-forwarded-for": ip() }); },
  account: async ({ browser }, provide) => {
    const account = await newAccount(browser);
    await provide(account);
    await account.page.context().close();
  },
});

export { expect };

/** Pages stream their loading state first, so a missing record shows the not-found page with HTTP 200. */
export async function expectNotFound(page: Page, url: string, secret: string) {
  const body = await (await page.request.get(url)).text();
  expect(body, url).not.toContain(secret);
  await page.goto(url);
  await expect(page.getByRole("heading", { name: "Không tìm thấy trang" }), url).toBeVisible();
}

export async function addBook(page: Page, title: string, pages = "200"): Promise<string> {
  await page.goto("/library/new");
  await page.getByLabel("Tên sách").fill(title);
  await page.getByRole("button", { name: "Thêm sách" }).click();
  // The address, because a title such as "Sách" also matches the heading of the form.
  await expect(page).toHaveURL(/\/library\/[0-9a-f-]{36}$/);
  const url = page.url();
  await page.goto(`${url}/edit`);
  await page.getByLabel("Tổng số trang").fill(pages);
  await page.getByRole("button", { name: "Lưu thay đổi" }).click();
  await expect(page).toHaveURL(url);
  await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
  return url;
}

export async function addSession(page: Page, from: string, to: string) {
  await page.getByRole("button", { name: "Ghi phiên đọc" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Từ trang").fill(from);
  await dialog.getByLabel("Đến trang").fill(to);
  await dialog.getByRole("button", { name: "Lưu phiên đọc" }).click();
}

export async function addNote(page: Page, title: string, content: string, tag?: string): Promise<string> {
  await page.goto("/vault/new");
  await page.getByLabel("Tiêu đề").fill(title);
  await page.getByLabel("Nội dung", { exact: false }).first().fill(content);
  if (tag) { await page.getByLabel("Thẻ", { exact: true }).fill(tag); await page.getByLabel("Thẻ", { exact: true }).press("Enter"); }
  await page.getByRole("button", { name: "Lưu ghi chú" }).click();
  await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
  return page.url();
}
