import { addBook, addNote, expect, test } from "./fixtures";

test("ghi chú, tìm không dấu, xóa", async ({ account: { page } }) => {
  const a = await addNote(page, "Thói quen nhỏ", "**Bắt đầu** từ hai phút");
  await expect(page.locator(".prose strong")).toHaveText("Bắt đầu");
  const b = await addNote(page, "Động lực", "Đến sau hành động");

  await page.getByLabel("Tìm trong toàn bộ BookNest").fill("hanh dong");
  await page.getByLabel("Tìm trong toàn bộ BookNest").press("Enter");
  await expect(page).toHaveURL(/\/search\?q=/);
  await page.locator("main").getByRole("link", { name: /Động lực/ }).click();
  await expect(page).toHaveURL(b);

  await page.getByRole("button", { name: "Xóa", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: /^Xóa/ }).click();
  await expect(page).toHaveURL(/\/vault$/);
  await expect(page.locator("main").getByRole("link", { name: "Động lực" })).toHaveCount(0);
  await page.goto(a);
  await expect(page.getByRole("heading", { level: 1, name: "Thói quen nhỏ" })).toBeVisible();
});

test("không còn mục Nhật ký đọc, Chủ đề & Thẻ và Kết nối tri thức", async ({ account: { page } }) => {
  await page.goto("/dashboard");
  const nav = page.getByRole("navigation", { name: "Điều hướng chính" });
  await expect(nav.getByRole("link")).toHaveText(["Tổng quan", "Thư viện sách", "Đang đọc", "Mục tiêu đọc", "Kho tri thức", "Cài đặt"]);
  for (const path of ["/journal", "/topics", "/connections"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { name: "Không tìm thấy trang" }), path).toBeVisible();
  }
});

test("cảnh báo khi bản nháp cũ hơn nội dung đã lưu ở nơi khác", async ({ account: { page } }) => {
  const note = await addNote(page, "Bản gốc", "Nội dung đầu");
  await page.goto(`${note}/edit`);
  await page.getByLabel("Tiêu đề").fill("Bản nháp ở máy này");
  const elsewhere = await page.context().browser()!.newContext({ storageState: { cookies: await page.context().cookies(), origins: [] } });
  const other = await elsewhere.newPage();
  await other.goto(`${note}/edit`);
  await other.getByLabel("Tiêu đề").fill("Sửa ở điện thoại");
  await other.getByRole("button", { name: "Lưu ghi chú" }).click();
  await expect(other.getByRole("heading", { level: 1, name: "Sửa ở điện thoại" })).toBeVisible();
  await elsewhere.close();

  await page.reload();
  await expect(page.getByLabel("Tiêu đề")).toHaveValue("Bản nháp ở máy này");
  await expect(page.getByText(/đã được sửa ở nơi khác/)).toBeVisible();
  await page.getByRole("button", { name: "Bỏ bản nháp" }).click();
  await expect(page.getByLabel("Tiêu đề")).toHaveValue("Sửa ở điện thoại");
});

test("cài đặt giao diện tối được áp dụng và giữ lại", async ({ account: { page } }) => {
  await page.goto("/settings");
  await page.getByLabel(/Giao diện|Chủ đề màu|Màu/).first().selectOption("dark");
  await page.getByRole("button", { name: /^Lưu/ }).last().click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});

const LONG = "Mộttựađềrấtdàikhôngcókhoảngtrắngđểkiểmtratrànngang".repeat(3);

for (const [name, width, height] of [["mobile", 360, 740], ["tablet", 820, 1180], ["desktop", 1440, 900]] as const) {
  test(`${name}: mọi trang hiển thị, không tràn ngang, không lỗi console`, async ({ account: { page } }) => {
    test.setTimeout(120_000);
    const errors: string[] = [];
    page.on("console", (m) => { if (m.type() === "error") errors.push(`${page.url()}: ${m.text()}`); });
    page.on("pageerror", (e) => errors.push(`${page.url()}: ${e.message}`));
    await page.setViewportSize({ width, height });
    const check = async (path: string) => {
      const response = await page.goto(path);
      expect(response!.status(), path).toBe(200);
      await expect(page.locator("main h1").first(), path).toBeVisible();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, `${path} tràn ngang`).toBeLessThanOrEqual(0);
    };
    const lists = ["/dashboard", "/library", "/reading", "/goals", "/vault", "/search", "/settings"];
    for (const path of lists) await check(path);
    const book = await addBook(page, LONG);
    const note = await addNote(page, LONG, LONG);
    for (const path of [...lists, book, `${book}/edit`, note, `${note}/edit`, "/library/new", "/library?view=list", `/search?q=${LONG}`]) await check(path);
    if (width < 1024) {
      await page.getByRole("button", { name: "Mở menu" }).click();
      await page.getByRole("link", { name: "Mục tiêu đọc" }).click();
      await expect(page).toHaveURL(/\/goals$/);
      await expect(page.getByRole("button", { name: "Mở menu" })).toBeVisible();
    }
    expect(errors).toEqual([]);
  });
}
