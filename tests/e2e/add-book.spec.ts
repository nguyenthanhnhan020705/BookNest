import { expect, test } from "./fixtures";
import { makePdf, portrait } from "./pdf";

const pdfFile = (pages = 3) => ({ name: "sach.pdf", mimeType: "application/pdf", buffer: makePdf(portrait(pages)) });
const COVERS = 'main img[src*="/api/covers/"]';

test("thêm sách chỉ với tên, trạng thái, thể loại và PDF; bìa lấy từ trang đầu", async ({ account: { page } }) => {
  await page.goto("/library/new");
  const form = page.locator("main form");
  await expect(form.locator("input:not([type=hidden]), select, textarea")).toHaveCount(4);
  await form.getByLabel("Tên sách").fill("Nhà giả kim");
  await form.getByLabel("Trạng thái").selectOption("reading");
  await form.getByLabel("Thể loại", { exact: true }).fill("Tiểu thuyết");
  await expect(form.getByLabel("File PDF")).toBeEnabled();
  await form.getByLabel("File PDF").setInputFiles(pdfFile());
  await expect(form.getByText("sach.pdf")).toBeVisible();
  await form.getByRole("button", { name: "Thêm sách" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Nhà giả kim" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Đọc sách" })).toBeVisible();
  await expect(page.getByText("Đã ghi nhận 0/3 trang")).toBeVisible();
  await expect(page.getByLabel("Trạng thái đọc")).toHaveValue("reading");

  await page.goto("/library");
  const cover = page.locator(COVERS);
  await expect(cover).toHaveCount(1);
  await expect.poll(() => cover.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBe(600);
  await expect(page.locator("main li").getByText("Tiểu thuyết")).toBeVisible();
});

test("PDF hỏng thì chưa tạo sách và giữ nội dung đã nhập", async ({ account: { page } }) => {
  await page.goto("/library/new");
  await page.getByLabel("Tên sách").fill("Sách thử");
  await expect(page.getByLabel("File PDF")).toBeEnabled();
  await page.getByLabel("File PDF").setInputFiles({ name: "x.pdf", mimeType: "application/pdf", buffer: Buffer.from("hỏng") });
  await page.getByRole("button", { name: "Thêm sách" }).click();
  await expect(page.getByText("Không mở được file PDF này. File có thể bị hỏng.")).toBeVisible();
  await expect(page.getByLabel("Tên sách")).toHaveValue("Sách thử");
  await page.goto("/library");
  await expect(page.getByText("Thư viện của bạn đang trống")).toBeVisible();
});

test("mất mạng khi tải PDF: sách vẫn được tạo và tải lại được", async ({ account: { page } }) => {
  await page.goto("/library/new");
  await page.getByLabel("Tên sách").fill("Sách mạng yếu");
  await expect(page.getByLabel("File PDF")).toBeEnabled();
  await page.getByLabel("File PDF").setInputFiles(pdfFile());
  await page.route("**/api/book-files/*/chunks/*", (route) => route.abort());
  await page.getByRole("button", { name: "Thêm sách" }).click();
  await expect(page.getByText(/Đã thêm sách nhưng chưa tải được PDF/)).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: "Sách mạng yếu" })).toBeVisible();
  await page.unroute("**/api/book-files/*/chunks/*");
  await page.getByLabel("Chọn file PDF").setInputFiles(pdfFile());
  await expect(page.getByRole("link", { name: "Đọc sách" })).toBeVisible();
  await expect(page.locator(COVERS)).toBeVisible();
});

test("sách có PDF nhưng chưa có bìa được bổ sung bìa ở Thư viện", async ({ account: { page } }) => {
  await page.goto("/library/new");
  await page.getByLabel("Tên sách").fill("Sách cũ");
  await expect(page.getByLabel("File PDF")).toBeEnabled();
  await page.getByLabel("File PDF").setInputFiles(pdfFile());
  await page.getByRole("button", { name: "Thêm sách" }).click();
  await expect(page.locator(COVERS)).toBeVisible();
  await page.getByRole("link", { name: "Sửa" }).click();
  await page.getByLabel("Bỏ ảnh bìa hiện tại").check();
  await page.getByRole("button", { name: "Lưu thay đổi" }).click();
  await expect(page.getByRole("link", { name: "Đọc sách" })).toBeVisible();
  await expect(page.locator(COVERS)).toHaveCount(0);
  await page.goto("/library");
  await expect(page.locator(COVERS)).toBeVisible();
});

test("vẫn thêm được sách khi người dùng chuyển sang tab khác", async ({ account: { page } }) => {
  await page.goto("/library/new");
  await page.getByLabel("Tên sách").fill("Sách chạy nền");
  await expect(page.getByLabel("File PDF")).toBeEnabled();
  await page.getByLabel("File PDF").setInputFiles(pdfFile());
  // Browsers stop animation frames in background tabs.
  await page.evaluate(() => { window.requestAnimationFrame = () => 0; });
  await page.getByRole("button", { name: "Thêm sách" }).click();
  await expect(page.getByRole("link", { name: "Đọc sách" })).toBeVisible();
  await expect(page.locator(COVERS)).toBeVisible();
});

test("chọn thể loại từ gợi ý bên dưới ô nhập", async ({ account: { page } }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/library/new");
  const genre = page.getByLabel("Thể loại", { exact: true });
  const suggestions = page.getByRole("group", { name: "Gợi ý thể loại" });
  await suggestions.getByRole("button", { name: "Tiểu thuyết" }).click();
  await expect(genre).toHaveValue("Tiểu thuyết");
  await expect(suggestions.getByRole("button", { name: "Tiểu thuyết" })).toHaveAttribute("aria-pressed", "true");
  await suggestions.getByRole("button", { name: "Tiểu thuyết" }).click();
  await expect(genre).toHaveValue("");

  await genre.fill("lich");
  await expect(suggestions.getByRole("button")).toHaveText(["Lịch sử"]);
  await suggestions.getByRole("button", { name: "Lịch sử" }).click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);

  // A genre of one's own is still allowed, and is offered first the next time.
  await genre.fill("Truyện tranh");
  await page.getByLabel("Tên sách").fill("Doraemon");
  await page.getByRole("button", { name: "Thêm sách" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Doraemon" })).toBeVisible();
  await page.goto("/library/new");
  await expect(suggestions.getByRole("button").first()).toHaveText("Truyện tranh");
});
