import { addBook, expect, test } from "./fixtures";
import { makePdf, portrait } from "./pdf";
import { addBookWithPdf, finish, next, openReader, pageBox, pick, sheet } from "./reader-helpers";

const pdfFile = (name: string, pages = 3) => ({ name, mimeType: "application/pdf", buffer: makePdf(portrait(pages)) });

test("Tổng quan mở thẳng trang đang đọc dở", async ({ account: { page } }) => {
  const url = await addBookWithPdf(page);
  await page.getByLabel("Trạng thái đọc").selectOption("reading");
  await expect(page.getByText("Đã đổi trạng thái")).toBeVisible();
  await page.goto("/dashboard");
  await page.getByRole("link", { name: "Bắt đầu đọc" }).click();
  await expect(sheet(page, 1)).toBeVisible();
  await next(page).click();
  await expect(pageBox(page)).toHaveValue("2");
  await expect(async () => {
    await page.goto("/dashboard");
    await expect(page.getByRole("link", { name: "Đọc từ trang 2" })).toBeVisible({ timeout: 1000 });
  }).toPass();
  await page.getByRole("link", { name: "Đọc từ trang 2" }).click();
  await expect(page).toHaveURL(`${url}/read`);
  await expect(pageBox(page)).toHaveValue("2");
});

test("chọn PDF thì điền sẵn tên sách, báo lỗi ngay và bỏ được file", async ({ account: { page } }) => {
  await page.goto("/library/new");
  const title = page.getByLabel("Tên sách");
  await expect(page.getByLabel("File PDF")).toBeEnabled();
  await page.getByLabel("File PDF").setInputFiles({ ...pdfFile("hong.pdf"), buffer: Buffer.from("hỏng") });
  await expect(page.getByText("Không mở được file PDF này. File có thể bị hỏng.")).toBeVisible();
  await page.getByRole("button", { name: "Bỏ file" }).click();
  await expect(page.getByText("Không mở được file PDF này.")).toHaveCount(0);
  await expect(title).toHaveValue("");

  await page.getByLabel("File PDF").setInputFiles(pdfFile("Nhà_giả-kim.pdf"));
  await expect(title).toHaveValue("Nhà giả kim");
  await expect(page.getByText("3 trang", { exact: true })).toBeVisible();
  await title.fill("Tên tôi đặt");
  await page.getByLabel("File PDF").setInputFiles(pdfFile("ban-khac.pdf", 4));
  await expect(page.getByText("4 trang", { exact: true })).toBeVisible();
  await expect(title).toHaveValue("Tên tôi đặt");
  await page.getByRole("button", { name: "Thêm sách" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Tên tôi đặt" })).toBeVisible();
  await expect(page.getByText("Đã ghi nhận 0/4 trang")).toBeVisible();
});

test("bấm lưu nhiều lần khi trang sau tải chậm chỉ tạo một bản", async ({ account: { page } }) => {
  await page.route(/\/(library|vault)\/[0-9a-f-]{36}/, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    await route.continue();
  });
  await page.goto("/library/new");
  await page.getByLabel("Tên sách").fill("Chỉ một cuốn");
  await page.getByRole("button", { name: "Thêm sách" }).click();
  await expect(page.getByText("Đã thêm sách")).toBeVisible();
  await expect(page.locator("main form button[type=submit]")).toBeDisabled();
  await expect(page.getByRole("heading", { level: 1, name: "Chỉ một cuốn" })).toBeVisible();

  await page.goto("/vault/new");
  await page.getByLabel("Tiêu đề").fill("Chỉ một ghi chú");
  await page.getByLabel(/^Nội dung/).fill("Nội dung");
  await page.keyboard.press("Control+Enter");
  await expect(page.getByText("Đã tạo ghi chú")).toBeVisible();
  await expect(page.locator("main form button[type=submit]")).toBeDisabled();
  await expect(page.getByRole("heading", { level: 1, name: "Chỉ một ghi chú" })).toBeVisible();
});

test("số trang gõ sai không xóa số đã lưu, con trỏ tới đúng ô lỗi", async ({ account: { page } }) => {
  const url = await addBook(page, "Sách 200 trang");
  await page.goto(`${url}/edit`);
  const pages = page.getByLabel("Tổng số trang");
  await pages.fill("");
  await pages.pressSequentially("12e");
  await page.getByRole("button", { name: "Lưu thay đổi" }).click();
  await expect(page.getByText("Giá trị này không hợp lệ.")).toBeVisible();
  await expect(pages).toBeFocused();
  await page.goto(url);
  await expect(page.getByText("Đã ghi nhận 0/200 trang")).toBeVisible();
});

test("chấm sao ngay trên trang sách và bỏ được", async ({ account: { page } }) => {
  await addBook(page, "Sách hay");
  const stars = page.getByRole("group", { name: "Đánh giá cá nhân" });
  await stars.getByRole("button", { name: "4 sao" }).click();
  await expect(stars.getByRole("button", { name: "4 sao" })).toHaveAttribute("aria-pressed", "true");
  await expect(stars.getByRole("button", { name: "4 sao" })).toBeEnabled();
  await page.reload();
  await expect(stars.getByRole("button", { name: "4 sao" })).toHaveAttribute("aria-pressed", "true");
  await stars.getByRole("button", { name: "4 sao" }).click();
  await expect(stars.getByRole("button", { name: "4 sao" })).toBeEnabled();
  await page.reload();
  await expect(stars.locator("[aria-pressed=true]")).toHaveCount(0);
});

test("ghi chú viết từ một cuốn sách không lẫn bản nháp của cuốn khác", async ({ account: { page } }) => {
  const write = async (title: string) => {
    await addBook(page, title);
    await page.getByRole("link", { name: "Tạo ghi chú" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Viết ghi chú" })).toBeVisible();
  };
  await write("Cuốn A");
  await page.getByLabel("Tiêu đề").fill("Nháp của A");
  await write("Cuốn B");
  await expect(page.getByLabel("Tiêu đề")).toHaveValue("");
  await expect(page.getByLabel("Sách liên quan").locator("option:checked")).toContainText("Cuốn B");
});

test("bộ lọc giữ từ khóa chưa gửi, kiểu hiển thị được nhớ", async ({ account: { page } }) => {
  await addBook(page, "Lịch sử Việt Nam");
  await addBook(page, "Toán học");
  await page.goto("/library");
  const search = page.getByRole("searchbox", { name: "Tìm theo tên sách hoặc tác giả" });
  await search.fill("lich su");
  await page.getByLabel("Trạng thái").selectOption("want_to_read");
  await expect(page).toHaveURL(/q=lich\+su/);
  await expect(page.getByRole("link", { name: /Toán học/ })).toHaveCount(0);
  await page.getByRole("button", { name: "Xóa bộ lọc" }).click();
  await expect(search).toHaveValue("");
  await expect(page.getByRole("link", { name: /Toán học/ }).first()).toBeVisible();

  const saved = page.waitForResponse((response) => response.request().method() === "POST");
  await page.getByRole("link", { name: "Danh sách", exact: true }).click();
  await saved;
  await page.goto("/dashboard");
  await page.goto("/library");
  await expect(page.getByRole("link", { name: "Danh sách", exact: true })).toHaveAttribute("aria-current", "true");
});

test("thay file PDF giữ trang đang đọc và thời gian chưa lưu", async ({ account: { page } }) => {
  const url = await openReader(page);
  await next(page).click();
  await expect(pageBox(page)).toHaveValue("2");
  await page.waitForTimeout(1500);
  await page.goto(url);
  await page.evaluate(() => {
    const key = Object.keys(localStorage).find((name) => name.startsWith("booknest:reader:time:"))!;
    localStorage.setItem(key, JSON.stringify({ ...JSON.parse(localStorage.getItem(key)!), ms: 600_000 }));
  });
  await expect(page.getByText("đang ở trang 2")).toBeVisible();
  await pick(page, makePdf(portrait(8)), "ban-dep.pdf");
  await expect(page.getByText("ban-dep.pdf")).toBeVisible();
  await expect(page.getByText("đang ở trang 2")).toBeVisible();
  await page.getByRole("link", { name: "Đọc sách" }).click();
  await expect(page.getByRole("timer")).toHaveText(/^10:/);
});

test("ghi chú phiên đọc còn nguyên khi đóng form để xem lại sách", async ({ account: { page } }) => {
  await openReader(page);
  await finish(page).click();
  await page.getByLabel("Ghi chú ngắn").fill("Đoạn mở đầu hay");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await finish(page).click();
  await expect(page.getByLabel("Ghi chú ngắn")).toHaveValue("Đoạn mở đầu hay");
});

test("điện thoại: chuyển mục bằng một chạm ở thanh dưới", async ({ account: { page } }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/dashboard");
  const tabs = page.getByRole("navigation", { name: "Điều hướng nhanh" });
  await tabs.getByRole("link", { name: "Thư viện" }).click();
  await expect(page).toHaveURL(/\/library$/);
  await expect(tabs.getByRole("link", { name: "Thư viện" })).toHaveAttribute("aria-current", "page");
});

test("Đọc tiếp ưu tiên sách có PDF dù nhiều sách giấy mới hơn", async ({ account: { page } }) => {
  const markReading = async () => {
    await page.getByLabel("Trạng thái đọc").selectOption("reading");
    await expect(page.getByText("Đã đổi trạng thái").first()).toBeVisible();
  };
  const url = await addBookWithPdf(page);
  await markReading();
  for (const title of ["Giấy một", "Giấy hai", "Giấy ba", "Giấy bốn"]) {
    await addBook(page, title);
    await markReading();
  }
  await page.goto("/dashboard");
  await expect(page.getByRole("link", { name: "Bắt đầu đọc" })).toHaveAttribute("href", `${new URL(url).pathname}/read`);
});

test("gõ được ngày bằng bàn phím ở bộ lọc lịch sử đọc", async ({ account: { page } }) => {
  await addBook(page, "Sách lọc ngày");
  await page.getByRole("button", { name: "Ghi phiên đọc" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Đến trang").fill("5");
  await dialog.getByRole("button", { name: "Lưu phiên đọc" }).click();
  await expect(dialog).toBeHidden();
  await page.goto("/reading");
  for (const [label, name] of [["Từ ngày", "from"], ["Đến ngày", "to"]] as const) {
    const input = page.getByLabel(label);
    // Day and month are the same number, so the order the browser shows them in does not matter.
    await input.click({ position: { x: 16, y: 20 } });
    await page.keyboard.type("01012026", { delay: 60 });
    await expect(input).toHaveValue("2026-01-01");
    await expect(page).toHaveURL(new RegExp(`${name}=2026-01-01`));
  }
  await expect(page.getByText("Không có phiên đọc phù hợp")).toBeVisible();
  await page.getByRole("button", { name: "Xóa bộ lọc" }).click();
  await expect(page.getByLabel("Từ ngày")).toHaveValue("");
});
