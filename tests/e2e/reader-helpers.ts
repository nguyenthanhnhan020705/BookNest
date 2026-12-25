import type { Page } from "@playwright/test";
import { addBook, expect } from "./fixtures";
import { makePdf, portrait } from "./pdf";

export const pick = (page: Page, buffer: Buffer, name = "sach-cua-toi.pdf") =>
  page.getByLabel("Chọn file PDF").setInputFiles({ name, mimeType: "application/pdf", buffer });

export async function addBookWithPdf(page: Page, buffer = makePdf(portrait(5))): Promise<string> {
  const url = await addBook(page, "Sách có PDF");
  await pick(page, buffer);
  await expect(page.getByRole("link", { name: "Đọc sách" })).toBeVisible();
  return url;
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
