import type { Page } from "@playwright/test";
import { addBook, expect } from "./fixtures";
import { makePdf, portrait } from "./pdf";

export const pick = (page: Page, buffer: Buffer, name = "sach-cua-toi.pdf") =>
  page.getByLabel("Chọn file PDF").setInputFiles({ name, mimeType: "application/pdf", buffer });

export async function addBookWithPdf(page: Page, buffer = makePdf(portrait(5)), title = "Sách có PDF", pages?: string): Promise<string> {
  const url = await addBook(page, title, pages);
  await pick(page, buffer);
  await expect(page.getByRole("link", { name: "Đọc sách" })).toBeVisible();
  return url;
}

export const finish = (page: Page) => page.getByRole("button", { name: "Kết thúc đọc" });

/** From the page of a book with a PDF: opens the reader and submits a session. The pages may go beyond the PDF. */
export async function submitSession(page: Page, from: string, to: string) {
  await page.getByRole("link", { name: "Đọc sách" }).click();
  await finish(page).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Từ trang").fill(from);
  await dialog.getByLabel("Đến trang").fill(to);
  await dialog.getByRole("button", { name: "Lưu phiên đọc" }).click();
}

/** Like `submitSession`, and waits until the app is back on the book page. */
export async function addSession(page: Page, from: string, to: string) {
  const url = page.url();
  await submitSession(page, from, to);
  await expect(page).toHaveURL(url);
}

export const pageBox = (page: Page) => page.getByLabel("Trang hiện tại");
export const next = (page: Page) => page.getByRole("button", { name: "Trang sau" });
export const previous = (page: Page) => page.getByRole("button", { name: "Trang trước" });
export const sheet = (page: Page, number: number) => page.getByRole("img", { name: `Trang ${number}`, exact: true });

export async function openReader(page: Page, buffer?: Buffer): Promise<string> {
  const url = await addBookWithPdf(page, buffer);
  await page.getByRole("link", { name: "Đọc sách" }).click();
  await expect(sheet(page, 1)).toBeVisible();
  return url;
}
