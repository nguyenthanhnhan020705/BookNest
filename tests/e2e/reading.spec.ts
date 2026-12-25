import sharp from "sharp";
import { addBook, addNote, expect, expectNotFound, newAccount, test } from "./fixtures";
import { makePdf, portrait } from "./pdf";
import { addBookWithPdf, addSession, pick, submitSession } from "./reader-helpers";

test("thêm sách, đọc chồng lấn, hoàn thành, dashboard khớp", async ({ account: { page } }) => {
  await page.goto("/dashboard");
  await expect(page.getByRole("link", { name: /Thêm.*sách/ }).first()).toBeVisible();

  await page.goto("/library/new");
  await page.getByRole("button", { name: "Thêm sách" }).click();
  await expect(page.locator("[aria-invalid=true]")).toHaveCount(1);

  const bookUrl = await addBookWithPdf(page, undefined, "Đắc nhân tâm");
  await submitSession(page, "1", "201");
  await expect(page.getByRole("dialog").getByText(/200/).first()).toBeVisible();
  await expect(page.getByRole("dialog").locator("[aria-invalid=true]")).toHaveCount(1);
  await expect(page).toHaveURL(`${bookUrl}/read`);
  await page.getByRole("dialog").getByLabel("Đến trang").fill("100");
  await page.getByRole("dialog").getByRole("button", { name: "Lưu phiên đọc" }).click();
  await expect(page).toHaveURL(bookUrl);
  await expect(page.getByText("Đã ghi nhận 100/200 trang")).toBeVisible();
  await expect(page.getByLabel("Trạng thái đọc")).toHaveValue("reading");

  await addSession(page, "51", "150");
  await expect(page.getByText("Đã ghi nhận 150/200 trang")).toBeVisible();
  await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "75");
  await page.reload();
  await expect(page.getByText("Đã ghi nhận 150/200 trang")).toBeVisible();

  await page.getByRole("button", { name: "Xóa phiên đọc" }).first().click();
  await page.getByRole("dialog").getByRole("button", { name: "Hủy" }).click();
  await expect(page.getByText("Đã ghi nhận 150/200 trang")).toBeVisible();

  await addSession(page, "151", "200");
  await expect(page.getByLabel("Trạng thái đọc")).toHaveValue("completed");
  await page.getByLabel("Trạng thái đọc").selectOption("paused");
  await expect(page.getByRole("dialog")).toContainText("Ngày hoàn thành sẽ bị xóa");
  await page.getByRole("dialog").getByRole("button", { name: "Hủy" }).click();
  await expect(page.getByLabel("Trạng thái đọc")).toHaveValue("completed");

  await page.goto("/dashboard");
  await expect(page.locator("main")).toContainText("200");
  await expect(page.locator("main")).toContainText("Đã hoàn thành");

  await page.goto("/library?q=dac+nhan");
  await expect(page.getByRole("link", { name: /Đắc nhân tâm/ }).first()).toBeVisible();
  await page.goto("/library?q=khong-co");
  await expect(page.getByRole("link", { name: /Đắc nhân tâm/ })).toHaveCount(0);
});

test("xóa sách giữ ghi chú", async ({ account: { page } }) => {
  const bookUrl = await addBook(page, "Sách sẽ xóa");
  await page.getByRole("link", { name: "Tạo ghi chú" }).click();
  await page.getByLabel("Tiêu đề").fill("Ghi chú còn lại");
  await page.getByLabel(/^Nội dung/).fill("Điều đã học");
  await page.getByRole("button", { name: "Lưu ghi chú" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Ghi chú còn lại" })).toBeVisible();
  const noteUrl = page.url();

  await page.goto(bookUrl);
  await page.getByRole("button", { name: "Xóa", exact: true }).click();
  await expect(page.getByRole("dialog")).toContainText("1 ghi chú");
  await page.getByRole("dialog").getByRole("button", { name: "Xóa sách" }).click();
  await expect(page).toHaveURL(/\/library$/);
  await page.goto(noteUrl);
  await expect(page.getByText("Điều đã học")).toBeVisible();
  await expectNotFound(page, bookUrl, "Sách sẽ xóa");
});

test("ảnh bìa: tải lên, chỉ chủ sở hữu xem được, từ chối file giả", async ({ account: { page }, browser }) => {
  const bookUrl = await addBook(page, "Có bìa");
  await page.goto(`${bookUrl}/edit`);
  await page.getByLabel("Ảnh bìa").setInputFiles({ name: "x.png", mimeType: "image/png", buffer: Buffer.from("not an image") });
  await page.getByRole("button", { name: "Lưu thay đổi" }).click();
  await expect(page.getByText(/chưa cập nhật được ảnh bìa/)).toBeVisible();

  const png = await sharp({ create: { width: 1200, height: 1800, channels: 3, background: "#2f5545" } }).png().toBuffer();
  await page.goto(`${bookUrl}/edit`);
  await page.getByLabel("Ảnh bìa").setInputFiles({ name: "b.png", mimeType: "image/png", buffer: png });
  await page.getByRole("button", { name: "Lưu thay đổi" }).click();
  const image = page.locator('main img[src*="/api/covers/"]').first();
  await expect(image).toBeVisible();
  await expect.poll(() => image.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBe(600);
  const src = (await image.getAttribute("src"))!;
  const own = await page.request.get(src);
  expect(own.status()).toBe(200);
  expect(own.headers()["cache-control"]).toContain("private");
  const other = await newAccount(browser);
  expect((await other.page.request.get(src)).status()).toBe(404);
});

test("mục tiêu, bản nháp ghi chú không mất khi rời trang", async ({ account: { page } }) => {
  await addBookWithPdf(page, undefined, "Sách mục tiêu", "300");
  await addSession(page, "1", "30");
  await expect(page.getByText("Đã ghi nhận 30/300 trang")).toBeVisible();
  await page.goto("/goals");
  await page.getByRole("button", { name: "Tạo mục tiêu" }).first().click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Loại mục tiêu").selectOption("pages_per_day");
  await dialog.getByLabel(/^Mục tiêu \(/).fill("20");
  await dialog.getByRole("button", { name: "Lưu mục tiêu" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.locator("main")).toContainText("30");

  await page.goto("/vault/new");
  await page.getByLabel("Tiêu đề").fill("Ghi chú nháp");
  await page.getByLabel(/^Nội dung/).fill("Hôm nay đọc được nhiều điều hay");
  await page.getByRole("link", { name: "Đang đọc" }).first().click();
  await expect(page).toHaveURL(/\/reading/);
  await page.goto("/vault/new");
  await expect(page.getByText("Đã khôi phục bản nháp bạn chưa lưu.")).toBeVisible();
  await expect(page.getByLabel("Tiêu đề")).toHaveValue("Ghi chú nháp");
  await expect(page.getByLabel(/^Nội dung/)).toHaveValue("Hôm nay đọc được nhiều điều hay");
  await page.getByRole("button", { name: "Lưu ghi chú" }).click();
  await expect(page).toHaveURL(/\/vault\/[0-9a-f-]{36}$/);
  await page.goto("/vault/new");
  await expect(page.getByLabel(/^Nội dung/)).toHaveValue("");
});

test("tài khoản khác không mở hoặc tìm thấy dữ liệu", async ({ account: { page }, browser }) => {
  const bookUrl = await addBook(page, "Bí mật của A");
  const noteUrl = await addNote(page, "Ghi chú bí mật", "nội dung riêng");
  const other = await newAccount(browser);
  for (const url of [bookUrl, `${bookUrl}/edit`]) await expectNotFound(other.page, url, "Bí mật của A");
  for (const url of [noteUrl, `${noteUrl}/edit`]) await expectNotFound(other.page, url, "Ghi chú bí mật");
  await other.page.goto("/search?q=bi+mat");
  await expect(other.page.locator("main")).not.toContainText("Bí mật của A");
  const backup = await (await other.page.request.get("/api/export/backup")).text();
  expect(backup).not.toContain("mật");
  const own = await (await page.request.get("/api/export/backup")).text();
  expect(own).toContain("Bí mật của A");
  expect(own).not.toContain("userId");
  const csv = await page.request.get("/api/export/books?format=csv");
  expect(csv.headers()["content-type"]).toContain("csv");
  expect(await csv.text()).toContain("Bí mật của A");
});

test("sách không có PDF tự ghi phiên đọc; có PDF thì ghi qua trình đọc", async ({ account: { page } }) => {
  const url = await addBook(page, "Sách giấy");
  const add = page.getByRole("button", { name: "Ghi phiên đọc" });
  await add.click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Đến trang").fill("20");
  await dialog.getByRole("button", { name: "Lưu phiên đọc" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText("Đã ghi nhận 20/200 trang")).toBeVisible();
  await page.goto("/reading");
  await add.click();
  await expect(dialog.getByLabel("Từ trang")).toHaveValue("21");

  await page.goto(url);
  await pick(page, makePdf(portrait(2)));
  await expect(page.getByRole("link", { name: "Đọc sách" })).toBeVisible();
  await expect(add).toHaveCount(0);
  await page.goto("/reading");
  await expect(page.getByRole("link", { name: "Đọc PDF Sách giấy" })).toBeVisible();
  await expect(add).toHaveCount(0);
});
