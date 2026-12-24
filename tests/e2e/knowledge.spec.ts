import { addBook, addNote, expect, test } from "./fixtures";

test("ghi chú, thẻ, liên kết hai chiều, tìm không dấu, xóa", async ({ account: { page } }) => {
  const a = await addNote(page, "Thói quen nhỏ", "**Bắt đầu** từ hai phút", "Năng suất");
  await expect(page.locator(".prose strong")).toHaveText("Bắt đầu");
  const b = await addNote(page, "Động lực", "Đến sau hành động", "năng  suất");

  await page.getByRole("button", { name: "Thêm liên kết" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Tìm ghi chú").fill("thoi quen");
  await dialog.getByRole("radio", { name: /Thói quen nhỏ/ }).check();
  await dialog.getByLabel("Vì sao hai ghi chú này liên quan?").fill("Bổ trợ nhau");
  await dialog.getByRole("button", { name: "Liên kết", exact: true }).click();
  await expect(dialog).toBeHidden();
  await page.goto(a);
  await expect(page.getByText("Bổ trợ nhau")).toBeVisible();
  await page.getByRole("link", { name: "Động lực" }).first().click();
  await expect(page).toHaveURL(b);

  await page.goto("/connections");
  await expect(page.getByText("Bổ trợ nhau")).toBeVisible();
  await page.goto("/connections?view=graph");
  await expect(page.locator("main svg a")).toHaveCount(2);

  await page.goto("/topics");
  await expect(page.getByRole("button", { name: /^Xóa thẻ/ })).toHaveCount(1);
  await page.getByRole("button", { name: "Thêm chủ đề Lập trình" }).click();
  await expect(page.getByRole("button", { name: "Xóa chủ đề Lập trình" })).toBeVisible();

  await page.getByLabel("Tìm trong toàn bộ BookNest").fill("hanh dong");
  await page.getByLabel("Tìm trong toàn bộ BookNest").press("Enter");
  await expect(page).toHaveURL(/\/search\?q=/);
  await page.locator("main").getByRole("link", { name: /Động lực/ }).click();
  await expect(page).toHaveURL(b);

  await page.getByRole("button", { name: "Xóa", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: /^Xóa/ }).click();
  await expect(page).toHaveURL(/\/vault$/);
  await page.goto(a);
  await expect(page.getByText("Bổ trợ nhau")).toHaveCount(0);
});

test("trích dẫn tách khỏi suy nghĩ cá nhân, có thể không gắn sách", async ({ account: { page } }) => {
  await page.goto("/highlights/new");
  await page.getByLabel("Nội dung trích dẫn").fill("Sách là bạn hiền");
  await page.getByLabel("Suy nghĩ của tôi").fill("Mình đồng ý");
  await page.getByRole("button", { name: "Lưu trích dẫn" }).click();
  await expect(page.locator("blockquote")).toContainText("Sách là bạn hiền");
  await expect(page.locator("blockquote")).not.toContainText("Mình đồng ý");
  await page.goto("/search?q=khong-ton-tai-xyz");
  await expect(page.locator("main")).toContainText(/Không/);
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
    const lists = ["/dashboard", "/library", "/reading", "/goals", "/journal", "/vault", "/highlights", "/topics", "/connections", "/connections?view=graph", "/search", "/settings"];
    for (const path of lists) await check(path);
    const book = await addBook(page, LONG);
    const note = await addNote(page, LONG, LONG, "Thẻ thử");
    for (const path of [...lists, book, `${book}/edit`, note, `${note}/edit`, "/library/new", "/library?view=list", "/journal/new", "/highlights/new", `/search?q=${LONG}`]) await check(path);
    if (width < 1024) {
      await page.getByRole("button", { name: "Mở menu" }).click();
      await page.getByRole("link", { name: "Mục tiêu đọc" }).click();
      await expect(page).toHaveURL(/\/goals$/);
      await expect(page.getByRole("button", { name: "Mở menu" })).toBeVisible();
    }
    expect(errors).toEqual([]);
  });
}
