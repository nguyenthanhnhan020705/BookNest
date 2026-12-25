import type { Page } from "@playwright/test";
import { addDays, DEFAULT_TIMEZONE, todayIn } from "../../src/lib/dates";
import { expect, test } from "./fixtures";

const reminder = (page: Page) => page.getByRole("status", { name: "Nhắc đọc sách" });
/** Rendered only in the browser, so the page is ready once it shows. */
const enableNotifications = (page: Page) => page.getByRole("button", { name: "Bật thông báo trình duyệt" });

/**
 * Sets the browser's clock, `days` after the server's date, and replaces the Notification API.
 * Returns the titles of the notifications shown in any tab.
 */
async function openGoals(page: Page, time: string, days = 0): Promise<string[]> {
  const shown: string[] = [];
  await page.context().exposeFunction("recordNotification", (title: string) => { shown.push(title); });
  await page.context().addInitScript(() => {
    const KEY = "test:permission";
    class FakeNotification {
      onclick: (() => void) | null = null;
      static get permission() { return localStorage.getItem(KEY) ?? "default"; }
      static async requestPermission() {
        localStorage.setItem(KEY, "granted");
        return "granted";
      }
      constructor(title: string) {
        (window as unknown as { recordNotification: (title: string) => void }).recordNotification(title);
      }
      close() {}
    }
    Object.defineProperty(window, "Notification", { value: FakeNotification, configurable: true });
  });
  await page.clock.install({ time: new Date(`${addDays(todayIn(DEFAULT_TIMEZONE), days)}T${time}:00+07:00`) });
  await page.goto("/goals");
  await expect(enableNotifications(page)).toBeVisible();
  return shown;
}

async function saveSchedule(page: Page, time: string) {
  await page.getByLabel("Giờ đọc").fill(time);
  await page.getByRole("button", { name: "Lưu lịch đọc" }).click();
  await expect(page.getByText("Đang bật", { exact: true })).toBeVisible();
}

test("đặt lịch, báo lỗi tại ô và còn nguyên khi tải lại", async ({ account: { page } }) => {
  await openGoals(page, "08:00");
  await expect(page.getByText("Chưa đặt lịch", { exact: true })).toBeVisible();
  const days = page.getByRole("group", { name: "Ngày đọc" }).getByRole("checkbox");
  await expect(days).toHaveCount(7);
  await page.getByLabel("Giờ đọc").fill("");
  for (const day of await days.all()) await day.uncheck();
  await page.getByRole("button", { name: "Lưu lịch đọc" }).click();
  await expect(page.getByText("Vui lòng chọn giờ đọc.")).toBeVisible();
  await expect(page.getByText("Vui lòng chọn ít nhất một ngày.")).toBeVisible();

  await page.getByRole("checkbox", { name: "Thứ Ba" }).check();
  await page.getByRole("checkbox", { name: "Chủ nhật" }).check();
  await saveSchedule(page, "21:15");
  await page.reload();
  await expect(page.getByLabel("Giờ đọc")).toHaveValue("21:15");
  await expect(page.getByRole("checkbox", { name: "Thứ Ba" })).toBeChecked();
  await expect(page.getByRole("checkbox", { name: "Chủ nhật" })).toBeChecked();
  await expect(page.getByRole("checkbox", { name: "Thứ Hai" })).not.toBeChecked();

  await expect(enableNotifications(page)).toBeVisible();
  await page.getByRole("checkbox", { name: "Nhắc tôi đọc sách" }).uncheck();
  await page.getByRole("button", { name: "Lưu lịch đọc" }).click();
  await expect(page.getByText("Đang tắt", { exact: true })).toBeVisible();
  await expect(reminder(page)).toHaveCount(0);
});

test("nhắc khi tới giờ mà không cần tải lại, ẩn được và nhớ đã ẩn", async ({ account: { page } }) => {
  await openGoals(page, "19:50");
  await saveSchedule(page, "20:00");
  await expect(reminder(page)).toBeEmpty();
  await page.clock.runFor(11 * 60_000);
  await expect(reminder(page)).toContainText("Đến giờ đọc sách rồi");
  await expect(reminder(page)).toContainText("20:00");
  await expect(reminder(page).getByRole("link", { name: "Đọc sách" })).toHaveAttribute("href", "/reading");

  await page.goto("/library");
  await expect(reminder(page)).toContainText("Đến giờ đọc sách rồi");
  await reminder(page).getByRole("button", { name: "Ẩn nhắc nhở" }).click();
  await expect(reminder(page)).toBeEmpty();
  await page.goto("/goals");
  await expect(enableNotifications(page)).toBeVisible();
  await expect(reminder(page)).toBeEmpty();
});

test("nhắc buổi đọc bị lỡ hôm qua; ẩn đi vẫn được nhắc khi tới giờ", async ({ account: { page } }) => {
  // The server starts the schedule on its own date, which is yesterday for this browser.
  await openGoals(page, "08:00", 1);
  await saveSchedule(page, "20:00");
  await expect(reminder(page)).toContainText("Hôm qua bạn lỡ buổi đọc");
  await expect(reminder(page)).toContainText("Giờ hẹn hôm nay là 20:00.");
  await reminder(page).getByRole("button", { name: "Ẩn nhắc nhở" }).click();
  await expect(reminder(page)).toBeEmpty();
  await page.clock.fastForward("12:00:00");
  await expect(reminder(page)).toContainText("Đến giờ đọc sách rồi");
  await expect(reminder(page)).not.toContainText("Hôm qua");
});

test("thông báo trình duyệt hiện một lần dù mở hai tab", async ({ account: { page } }) => {
  const shown = await openGoals(page, "19:50");
  await saveSchedule(page, "20:00");
  await enableNotifications(page).click();
  await expect(page.getByText("Đã bật trên trình duyệt này.")).toBeVisible();
  const second = await page.context().newPage();
  await second.goto("/goals");
  await expect(second.getByText("Đã bật trên trình duyệt này.")).toBeVisible();
  expect(shown).toEqual([]);

  await page.clock.runFor(11 * 60_000);
  for (const tab of [page, second]) await expect(reminder(tab)).toContainText("Đến giờ đọc sách rồi");
  await expect.poll(() => shown).toEqual(["Đến giờ đọc sách rồi"]);
  await page.clock.runFor(2 * 60_000);
  await page.reload();
  await expect(reminder(page)).toContainText("Đến giờ đọc sách rồi");
  await page.clock.runFor(2 * 60_000);
  expect(shown).toHaveLength(1);
});

test("vừa màn hình 360 px", async ({ account: { page } }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await openGoals(page, "20:30");
  await saveSchedule(page, "20:00");
  await expect(reminder(page)).toContainText("Đến giờ đọc sách rồi");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});
