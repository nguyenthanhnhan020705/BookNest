import type { Page } from "@playwright/test";
import { addBook, expect, test } from "./fixtures";
import { makePdf, portrait } from "./pdf";

const pick = (page: Page, buffer: Buffer, name = "sach-cua-toi.pdf") =>
  page.getByLabel("Chọn file PDF").setInputFiles({ name, mimeType: "application/pdf", buffer });

async function addBookWithPdf(page: Page, buffer = makePdf(portrait(5))): Promise<string> {
  const url = await addBook(page, "Sách có PDF");
  await pick(page, buffer);
  await expect(page.getByRole("link", { name: "Đọc sách" })).toBeVisible();
  return url;
}

test("tải PDF lên, thay và xóa", async ({ account: { page } }) => {
  await addBookWithPdf(page);
  await page.reload();
  await expect(page.getByText("sach-cua-toi.pdf")).toBeVisible();
  await expect(page.getByText("5 trang", { exact: false }).first()).toBeVisible();
  await expect(page.getByText("Đã ghi nhận 0/200 trang")).toBeVisible();

  // Larger than one chunk: padding after the end of the file is allowed in PDF.
  await pick(page, Buffer.concat([makePdf(portrait(3)), Buffer.alloc(2 * 1024 * 1024, "\n")]), "ban-moi.pdf");
  await expect(page.getByText("ban-moi.pdf")).toBeVisible();
  await expect(page.getByText("sach-cua-toi.pdf")).toHaveCount(0);

  await page.getByRole("button", { name: "Xóa file" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Xóa file" }).click();
  await expect(page.getByRole("button", { name: "Tải PDF lên" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: "Sách có PDF" })).toBeVisible();
});

test("từ chối file hỏng, có mật khẩu, quá lớn và báo khi mất mạng", async ({ account: { page } }) => {
  await addBook(page, "Sách");
  await pick(page, Buffer.from("đây không phải PDF"));
  await expect(page.getByText("Không mở được file PDF này. File có thể bị hỏng.")).toBeVisible();
  await pick(page, makePdf(portrait(1), { locked: true }));
  await expect(page.getByText("File PDF có mật khẩu. Hãy gỡ mật khẩu rồi thử lại.")).toBeVisible();
  await page.getByLabel("Chọn file PDF").evaluate((input: HTMLInputElement) => {
    const transfer = new DataTransfer();
    transfer.items.add(new File([new Uint8Array(50 * 1024 * 1024 + 1)], "to.pdf", { type: "application/pdf" }));
    input.files = transfer.files;
    input.dispatchEvent(new Event("change", { bubbles: true }));
  });
  await expect(page.getByText("File PDF tối đa 50 MB.")).toBeVisible();
  await page.route("**/chunks/*", (route) => route.abort());
  await pick(page, makePdf(portrait(1)));
  await expect(page.getByText("Tải lên bị gián đoạn. Vui lòng thử lại.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Đọc sách" })).toHaveCount(0);
  await page.unroute("**/chunks/*");
  await pick(page, makePdf(portrait(1)));
  await expect(page.getByRole("link", { name: "Đọc sách" })).toBeVisible();
});

test("tài nguyên pdf.js được phục vụ từ app", async ({ request }) => {
  for (const file of ["pdf.worker.min.mjs", "wasm/openjpeg.wasm", "wasm/jbig2.wasm", "standard_fonts/FoxitFixed.pfb", "cmaps/78-EUC-H.bcmap"]) {
    expect((await request.get(`/pdfjs/${file}`)).status(), file).toBe(200);
  }
});
