import type { Page } from "@playwright/test";
import { addBook, addNote, expect, newAccount, PASSWORD, test } from "./fixtures";
import { makePdf, portrait } from "./pdf";

const PHONE = { width: 360, height: 740 };
const pdf = (name = "sach.pdf") => ({ name, mimeType: "application/pdf", buffer: makePdf(portrait(3)) });

/** Starts saving a book whose upload waits until the returned function is called. */
async function startSlowUpload(page: Page) {
  let release = () => {};
  const held = new Promise<void>((resolve) => { release = resolve; });
  await page.route("**/api/book-files/*/chunks/*", async (route) => { await held; await route.continue().catch(() => {}); });
  await page.goto("/library/new");
  await expect(page.getByLabel("File PDF")).toBeEnabled();
  await page.getByLabel("File PDF").setInputFiles(pdf());
  await page.getByLabel("Tên sách").fill("Sách đang tải");
  await page.getByRole("button", { name: "Thêm sách" }).click();
  await expect(page.getByRole("button", { name: "Đang tải PDF…" })).toBeVisible();
  return release;
}

test("tải PDF xong không kéo người dùng khỏi trang đang dùng", async ({ account: { page } }) => {
  const release = await startSlowUpload(page);
  await page.getByRole("navigation", { name: "Điều hướng chính" }).getByRole("link", { name: "Mục tiêu đọc" }).click();
  await page.getByRole("button", { name: "Tạo mục tiêu" }).first().click();
  const target = page.getByRole("dialog").getByLabel(/^Mục tiêu \(/);
  await target.fill("12");
  release();
  await expect(page.getByText("Đã thêm sách")).toBeVisible();
  await expect(page).toHaveURL(/\/goals$/);
  await expect(target).toHaveValue("12");
});

test("bấm Hủy khi đang tải PDF thì không thêm sách", async ({ account: { page } }) => {
  await startSlowUpload(page);
  await page.getByRole("link", { name: "Hủy" }).click();
  await expect(page.locator(".toast", { hasText: "Đã hủy thêm sách." })).toBeVisible();
  await expect(page).toHaveURL(/\/library$/);
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByText("Sách đang tải")).toHaveCount(0);
});

test("tên và ghi chú có emoji không làm hỏng giao diện tối", async ({ browser }) => {
  const { page } = await newAccount(browser, "🌸 Hoa");
  const errors: string[] = [];
  page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
  page.on("pageerror", (error) => errors.push(error.message));
  await addNote(page, "Emoji", `${"a".repeat(179)}😀 ${"b".repeat(50)}`);
  await page.emulateMedia({ colorScheme: "dark" });
  for (const path of ["/vault", "/search?q=emoji", "/dashboard"]) {
    await page.goto(path);
    await expect(page.getByRole("link", { name: "Tài khoản 🌸 Hoa" })).toContainText("🌸");
    await page.waitForLoadState("networkidle");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  }
  expect(errors).toEqual([]);
  await page.context().close();
});

test("hết phiên đăng nhập khi đang điền form thì giữ nội dung và lưu được sau khi đăng nhập lại", async ({ account: { page, email } }) => {
  const url = await addBook(page, "Sách đang sửa");
  await page.goto(`${url}/edit`);
  await page.getByLabel("Tác giả").fill("Vũ Trọng Phụng");
  await page.context().clearCookies();
  await page.getByRole("button", { name: "Lưu thay đổi" }).click();
  await expect(page.getByText("Phiên đăng nhập đã hết hạn.")).toBeVisible();
  await expect(page.getByLabel("Tác giả")).toHaveValue("Vũ Trọng Phụng");

  const other = await page.context().newPage();
  await other.goto("/login");
  await other.getByLabel("Email").fill(email);
  await other.getByLabel("Mật khẩu").fill(PASSWORD);
  await other.getByRole("button", { name: "Đăng nhập" }).click();
  await expect(other).toHaveURL(/\/dashboard$/);
  await page.getByRole("button", { name: "Lưu thay đổi" }).click();
  await expect(page).toHaveURL(url);
  await expect(page.getByText("Vũ Trọng Phụng").first()).toBeVisible();
});

test("sửa sách xong, bấm Back một lần là rời trang sách", async ({ account: { page } }) => {
  const url = await addBook(page, "Tên cũ");
  await page.goto("/library");
  await page.locator(`a[href="${new URL(url).pathname}"]`).first().click();
  await expect(page).toHaveURL(url);
  await page.getByRole("link", { name: "Sửa", exact: true }).click();
  await page.getByLabel("Tên sách").fill("Tên mới");
  await page.getByRole("button", { name: "Lưu thay đổi" }).click();
  await expect(page).toHaveURL(url);
  await expect(page.getByRole("heading", { level: 1, name: "Tên mới" })).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/\/library$/);
});

test("nút Đăng ký không sáng lại khi đang vào app", async ({ page }) => {
  await page.goto("/register");
  await page.route("**/dashboard", async (route) => { await new Promise((resolve) => setTimeout(resolve, 2000)); await route.continue().catch(() => {}); });
  await page.getByLabel("Tên hiển thị").fill("Minh");
  await page.getByLabel("Email").fill(`${crypto.randomUUID()}@example.com`);
  await page.getByLabel("Mật khẩu").fill(PASSWORD);
  // Watched from inside the page: locators wait for the navigation to finish first.
  await page.evaluate(() => {
    let busy = false;
    setInterval(() => {
      const { disabled } = document.querySelector<HTMLButtonElement>("form button[type=submit]")!;
      if (busy && !disabled) sessionStorage.setItem("pressable-again", "yes");
      busy ||= disabled;
      if (busy) sessionStorage.setItem("busy", "yes");
    }, 20);
  });
  await page.getByRole("button", { name: "Đăng ký" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  expect(await page.evaluate(() => [sessionStorage.getItem("busy"), sessionStorage.getItem("pressable-again")])).toEqual(["yes", null]);
});

test("không gõ được vào form trước khi trang sẵn sàng", async ({ account: { page } }) => {
  // Without JavaScript the page stays as the server sent it.
  const context = await page.context().browser()!.newContext({ javaScriptEnabled: false, storageState: await page.context().storageState(), baseURL: test.info().project.use.baseURL });
  const plain = await context.newPage();
  const html = async (path: string) => (await plain.request.get(path)).text();
  expect(await html("/library/new")).toMatch(/<fieldset disabled/);
  expect(await html("/vault/new")).toMatch(/<fieldset disabled/);
  await context.clearCookies();
  await plain.goto("/login");
  await expect(plain.getByRole("button", { name: "Đăng nhập" })).toBeDisabled();
  await context.close();
  await page.goto("/vault/new");
  await expect(page.getByLabel("Tiêu đề")).toBeEnabled();
});

test("đăng xuất khi mất mạng thì báo lỗi và thử lại được", async ({ account: { page } }) => {
  await page.goto("/dashboard");
  const button = page.getByRole("button", { name: "Đăng xuất" });
  await page.context().setOffline(true);
  await button.click();
  await expect(page.getByText("Chưa đăng xuất được.")).toBeVisible();
  await page.context().setOffline(false);
  await button.click();
  await expect(page).toHaveURL(/\/login$/);
});

test("trên điện thoại, chữ dài xuống dòng trong hộp thoại và thông báo", async ({ account: { page } }) => {
  await page.setViewportSize(PHONE);
  const url = await addNote(page, "Ghi_chú_".repeat(15), "Nội dung");
  await page.goto(url);
  await page.getByRole("button", { name: "Xóa" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  expect(await dialog.evaluate((element) => element.scrollWidth - element.clientWidth)).toBeLessThanOrEqual(0);
});

test("bàn phím: phần tử đang focus không bị thanh dưới che, menu đóng khi rời khỏi", async ({ account: { page } }) => {
  await page.setViewportSize(PHONE);
  await page.goto(`${await addBook(page, "Sách")}/edit`);
  await expect(page.getByRole("button", { name: "Lưu thay đổi" })).toBeEnabled();
  await page.getByLabel("Tên sách").focus();
  const covered = () => page.evaluate(() => {
    const element = document.activeElement!;
    const box = element.getBoundingClientRect();
    const bar = document.querySelector(".tab-bar")!;
    return !bar.contains(element) && box.height < 300 && box.bottom > bar.getBoundingClientRect().top;
  });
  for (let i = 0; i < 16; i++) {
    await page.keyboard.press("Tab");
    await expect.poll(covered).toBe(false);
  }

  const menu = page.getByRole("button", { name: "Mở menu" });
  await menu.click();
  await page.locator("#mobile-menu").getByRole("button", { name: "Đăng xuất" }).focus();
  await page.keyboard.press("Tab");
  await expect(page.locator("#mobile-menu")).toHaveCount(0);
  await menu.click();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Escape");
  await expect(menu).toBeFocused();
});

test("bàn phím: trạng thái chỉ lưu nấc cuối, chấm sao không mất focus", async ({ account: { page } }) => {
  const url = await addBook(page, "Sách");
  const saves: string[] = [];
  page.on("request", (request) => { if (request.method() === "POST" && request.url() === url) saves.push(request.postData() ?? ""); });
  const status = page.getByLabel("Trạng thái đọc");
  await status.focus();
  for (let i = 0; i < 3; i++) await page.keyboard.press("ArrowDown");
  await expect(status).toHaveValue("paused");
  await expect(page.getByText("Đã đổi trạng thái")).toBeVisible();
  expect(saves).toHaveLength(1);
  await expect(status).toBeFocused();
  await page.reload();
  await expect(status).toHaveValue("paused");
  await expect(page.getByText("Hoàn thành", { exact: true })).toHaveCount(0);

  const star = page.getByRole("button", { name: "3 sao" });
  await star.focus();
  await page.keyboard.press("Enter");
  await expect(star).toHaveAttribute("aria-pressed", "true");
  await expect.poll(() => saves.length).toBe(2);
  await expect(star).toBeFocused();
});

test("đọc PDF khi xoay ngang điện thoại: trang sách và khung trích dẫn đủ chỗ", async ({ account: { page } }) => {
  const url = await addBook(page, "Một cuốn sách có tên rất dài nói về lịch sử và văn hóa");
  await page.getByLabel("Chọn file PDF").setInputFiles(pdf());
  await expect(page.getByRole("link", { name: "Đọc sách" })).toBeVisible();
  await page.setViewportSize({ width: 740, height: 360 });
  await page.goto(`${url}/read`);
  const sheet = page.getByRole("img", { name: "Trang 1", exact: true });
  await expect(sheet).toBeVisible();
  expect((await sheet.boundingBox())!.height).toBeGreaterThan(220);
  await page.getByRole("button", { name: "Trích dẫn" }).click();
  await expect(page.getByLabel("Nội dung trích dẫn")).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole("button", { name: "Lưu trích dẫn" })).toBeInViewport({ ratio: 1 });
  await page.screenshot({ path: test.info().outputPath("landscape.png") });
});
