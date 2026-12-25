import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { finish, next, openReader, pageBox, sheet } from "./reader-helpers";

const clock = (page: Page) => page.getByRole("timer", { name: "Thời gian đọc" });
const pause = (page: Page) => page.getByRole("button", { name: "Tạm dừng đồng hồ" });
const resume = (page: Page) => page.getByRole("button", { name: "Tiếp tục đồng hồ" });

async function seconds(page: Page): Promise<number> {
  return (await clock(page).innerText()).split(":").reduce((total, part) => total * 60 + Number(part), 0);
}

async function openTimedReader(page: Page): Promise<string> {
  await page.clock.install();
  const url = await openReader(page);
  await expect(clock(page)).toBeVisible();
  return url;
}

/** Opens the reader again from the book page. */
async function reopen(page: Page) {
  await page.getByRole("link", { name: "Đọc sách" }).click();
  await expect(pause(page)).toBeEnabled();
}

const savedTime = (page: Page) => page.evaluate(() => (
  Object.entries(localStorage).filter(([key]) => key.startsWith("booknest:reader:time:")).map(([, value]) => value as string)
));

async function addMinutesGoal(page: Page) {
  await page.goto("/goals");
  await page.getByRole("button", { name: "Tạo mục tiêu" }).first().click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Loại mục tiêu").selectOption("minutes_per_day");
  await dialog.getByLabel("Mục tiêu (phút)").fill("30");
  await dialog.getByRole("button", { name: "Lưu mục tiêu" }).click();
  await expect(page.getByText("0 / 30 phút")).toBeVisible();
}

test("đo, tạm dừng và còn nguyên khi tải lại", async ({ account: { page } }) => {
  await openTimedReader(page);
  await page.clock.runFor(125_000);
  await expect.poll(() => seconds(page)).toBeGreaterThanOrEqual(125);
  await pause(page).click();
  await expect(resume(page)).toBeVisible();
  const paused = await seconds(page);
  await page.clock.runFor(60_000);
  expect(await seconds(page)).toBe(paused);
  await page.reload();
  await expect(sheet(page, 1)).toBeVisible();
  await expect.poll(() => seconds(page)).toBeGreaterThanOrEqual(paused);
  expect(await seconds(page)).toBeLessThan(paused + 30);
});

test("dừng sau năm phút không thao tác và chạy lại khi có thao tác", async ({ account: { page } }) => {
  await openTimedReader(page);
  await page.clock.runFor(400_000);
  await expect.poll(() => seconds(page)).toBeGreaterThanOrEqual(299);
  const idle = await seconds(page);
  expect(idle).toBeLessThan(330);
  await page.mouse.move(300, 300);
  await page.clock.runFor(10_000);
  await expect.poll(() => seconds(page)).toBeGreaterThanOrEqual(idle + 9);
});

test("máy ngủ không được tính", async ({ account: { page } }) => {
  await openTimedReader(page);
  await page.clock.fastForward(3_600_000);
  // Someone is back at the device.
  await page.mouse.move(300, 300);
  await page.clock.runFor(2_000);
  await expect.poll(() => seconds(page)).toBeGreaterThan(0);
  expect(await seconds(page)).toBeLessThan(60);
});

test("chỉ tính vào mục tiêu sau khi lưu", async ({ account: { page } }) => {
  await addMinutesGoal(page);
  const url = await openTimedReader(page);
  await next(page).click();
  await expect(pageBox(page)).toHaveValue("2");
  await page.clock.runFor(125_000);
  await expect(page.getByText("Hôm nay 2/30 phút")).toBeVisible();

  const goals = await page.context().newPage();
  await goals.goto("/goals");
  await expect(goals.getByText("0 / 30 phút")).toBeVisible();

  await finish(page).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByLabel("Thời lượng (phút)")).toHaveValue("2");
  await expect(dialog.getByLabel("Từ trang")).toHaveValue("1");
  // Pages 2 and 3 are both open.
  await expect(dialog.getByLabel("Đến trang")).toHaveValue("3");
  await dialog.getByRole("button", { name: "Lưu phiên đọc" }).click();
  await expect(page).toHaveURL(url);
  await expect(page.getByText("Đã lưu phiên đọc")).toBeVisible();
  await expect(page.getByText("Đã ghi nhận 3/200 trang")).toBeVisible();
  // Leaving the reader must not store the time again.
  expect(await savedTime(page)).toEqual([]);
  await reopen(page);
  expect(await seconds(page)).toBeLessThan(60);
  await expect(page.getByText("Hôm nay 2/30 phút")).toBeVisible();

  await goals.reload();
  await expect(goals.getByText("2 / 30 phút")).toBeVisible();
  await goals.goto(url);
  await expect(goals.getByText("Đã ghi nhận 3/200 trang")).toBeVisible();
});

test("lưu lỗi vẫn giữ thời gian", async ({ account: { page } }) => {
  const url = await openTimedReader(page);
  await page.clock.runFor(65_000);
  await finish(page).click();
  const before = await seconds(page);
  await page.route("**/read", (route) => (route.request().method() === "POST" ? route.abort() : route.fallback()));
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Lưu phiên đọc" }).click();
  await expect(dialog.getByText("Không kết nối được máy chủ.", { exact: false })).toBeVisible();
  await expect(dialog.getByLabel("Thời lượng (phút)")).toHaveValue("1");
  await expect(page).toHaveURL(`${url}/read`);
  await dialog.getByRole("button", { name: "Đóng" }).click();
  // Closing the form goes on reading: nothing is lost and the clock runs again by itself.
  await expect(pause(page)).toBeVisible();
  await page.clock.runFor(5_000);
  await expect.poll(() => seconds(page)).toBeGreaterThan(before);

  // A pause chosen by the reader is kept.
  await pause(page).click();
  await finish(page).click();
  await dialog.getByRole("button", { name: "Đóng" }).click();
  await expect(resume(page)).toBeVisible();
});

test("gõ trong ghi chú không lật trang hay đổi chế độ", async ({ account: { page } }) => {
  await openTimedReader(page);
  await finish(page).click();
  const note = page.getByRole("dialog").getByLabel("Ghi chú ngắn");
  await note.click();
  await page.keyboard.type("a b d");
  await expect(note).toHaveValue("a b d");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(pageBox(page)).toHaveValue("1");
  await expect(page.getByRole("button", { name: "2 trang", exact: true })).toHaveAttribute("aria-pressed", "true");
});

test("tab ẩn không đếm và dùng số mới nhất khi quay lại", async ({ account: { page } }) => {
  await openTimedReader(page);
  await page.clock.runFor(10_000);
  const show = (state: "hidden" | "visible") => page.evaluate((value) => {
    Object.defineProperty(document, "visibilityState", { value, configurable: true });
    Object.defineProperty(document, "hidden", { value: value === "hidden", configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
  }, state);
  await show("hidden");
  const hidden = await seconds(page);
  await page.clock.runFor(60_000);
  expect(await seconds(page)).toBe(hidden);
  // Another tab of the same book went on to ten minutes.
  await page.evaluate(() => {
    const key = Object.keys(localStorage).find((name) => name.startsWith("booknest:reader:time:"))!;
    localStorage.setItem(key, JSON.stringify({ ...JSON.parse(localStorage.getItem(key)!), ms: 600_000 }));
  });
  await show("visible");
  await page.clock.runFor(5_000);
  await expect.poll(() => seconds(page)).toBeGreaterThanOrEqual(604);
});

test("bỏ thời gian đã đo", async ({ account: { page } }) => {
  const url = await openTimedReader(page);
  await page.clock.runFor(125_000);
  await finish(page).click();
  await page.getByRole("button", { name: "Bỏ thời gian này" }).click();
  const question = page.getByRole("dialog", { name: "Bỏ 2 phút vừa đọc?" });
  await question.getByRole("button", { name: "Hủy" }).click();
  const form = page.getByRole("dialog", { name: "Ghi phiên đọc" });
  await expect(form).toBeVisible();
  // Escape closes the question only, and keeps what was typed.
  await form.getByLabel("Đến trang").fill("5");
  await page.getByRole("button", { name: "Bỏ thời gian này" }).click();
  await expect(question).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(question).toBeHidden();
  await expect(form.getByLabel("Đến trang")).toHaveValue("5");
  await page.getByRole("button", { name: "Bỏ thời gian này" }).click();
  await question.getByRole("button", { name: "Bỏ thời gian" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page).toHaveURL(`${url}/read`);
  await expect(pause(page)).toBeVisible();
  expect(await seconds(page)).toBeLessThan(60);
  await page.goto(url);
  await expect(page.getByText("Đã ghi nhận 0/200 trang")).toBeVisible();
});

test("vẫn đọc và đo được khi trình duyệt chặn lưu trữ", async ({ account: { page } }) => {
  await page.addInitScript(() => {
    const blocked = () => { throw new DOMException("blocked", "SecurityError"); };
    Storage.prototype.getItem = blocked;
    Storage.prototype.setItem = blocked;
    Storage.prototype.removeItem = blocked;
  });
  await openTimedReader(page);
  await page.clock.runFor(65_000);
  await expect.poll(() => seconds(page)).toBeGreaterThanOrEqual(65);
});

test("không đóng được form khi đang lưu", async ({ account: { page } }) => {
  const url = await openTimedReader(page);
  await page.clock.runFor(65_000);
  await finish(page).click();
  let release = () => {};
  const held = new Promise<void>((resolve) => { release = resolve; });
  await page.route("**/read", async (route) => {
    if (route.request().method() === "POST") await held;
    await route.fallback();
  });
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Lưu phiên đọc" }).click();
  await expect(dialog.getByRole("button", { name: "Đang lưu…" })).toBeVisible();
  await dialog.getByRole("button", { name: "Đóng" }).click();
  await expect(dialog).toBeVisible();
  release();
  await expect(page).toHaveURL(url);
  await expect(page.getByText("Đã lưu phiên đọc")).toBeVisible();
  await expect(dialog).toHaveCount(0);
});

test("hai tab: giữ phần đọc thêm và báo khi thời gian đã lưu ở tab khác", async ({ account: { page } }) => {
  const url = await openTimedReader(page);
  await page.clock.runFor(125_000);
  const store = (ms: number) => page.evaluate((value) => {
    const key = Object.keys(localStorage).find((name) => name.startsWith("booknest:reader:time:"))!;
    localStorage.setItem(key, JSON.stringify({ ...JSON.parse(localStorage.getItem(key)!), ms: value }));
    window.dispatchEvent(new StorageEvent("storage", { key }));
  }, ms);
  const dialog = page.getByRole("dialog");
  await finish(page).click();
  await store(1_000_000);
  await dialog.getByRole("button", { name: "Lưu phiên đọc" }).click();
  await expect(page).toHaveURL(url);
  await expect(dialog).toHaveCount(0);
  await reopen(page);
  expect(await seconds(page)).toBeGreaterThan(800);

  await finish(page).click();
  await store(1_000);
  await expect(dialog.getByRole("alert")).toContainText("đã được lưu hoặc bỏ ở tab khác");
});

test("vẫn lưu được thời gian khi file không còn đọc được", async ({ account: { page } }) => {
  await openTimedReader(page);
  await page.clock.runFor(125_000);
  await page.route("**/api/book-files/*/chunks/*", (route) => route.abort());
  await page.reload();
  await expect(page.getByText("Không tải được trang sách.")).toBeVisible();
  await finish(page).click();
  await expect(page.getByRole("dialog").getByLabel("Thời lượng (phút)")).toHaveValue("2");
});

test("vừa màn hình 360 px", async ({ account: { page } }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await addMinutesGoal(page);
  await openTimedReader(page);
  await page.clock.runFor(3_725_000);
  for (const item of [clock(page), pause(page), finish(page), page.getByText(/^Hôm nay \d+\/30 phút$/)]) {
    await expect(item).toBeInViewport({ ratio: 1 });
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});
