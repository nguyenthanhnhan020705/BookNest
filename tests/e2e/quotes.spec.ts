import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { makePdf, portrait } from "./pdf";
import { next, openReader, pageBox, previous, sheet } from "./reader-helpers";

const LINES = ["Reading is a remark-", "able way to live", "many other lives."];
const textBook = () => makePdf(portrait(5), { lines: LINES });

const panel = (page: Page) => page.getByRole("complementary", { name: "Trích dẫn" });
const quote = (page: Page) => panel(page).getByLabel("Nội dung trích dẫn");
const line = (page: Page, number: number, text: string) => page.locator(`[data-text-page="${number}"]`).getByText(text);
const settled = (page: Page) => expect(page.locator("[data-turning]")).toHaveCount(0);

/** Drags the mouse from the start of one line to the end of another. */
async function mark(page: Page, number: number, first: string, last: string) {
  await expect(line(page, number, first)).toBeVisible();
  const [from, to] = [(await line(page, number, first).boundingBox())!, (await line(page, number, last).boundingBox())!];
  await page.mouse.move(from.x + 1, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 5 });
  await page.mouse.move(to.x + to.width - 1, to.y + to.height / 2, { steps: 5 });
  await page.mouse.up();
}

test("bôi đen để điền, viết suy nghĩ, lưu rồi đọc tiếp", async ({ account: { page } }) => {
  const errors: string[] = [];
  page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
  page.on("pageerror", (error) => errors.push(error.message));
  const bookUrl = await openReader(page, textBook());
  await expect(panel(page)).toBeHidden();
  await next(page).click();
  await settled(page);
  await mark(page, 3, LINES[0]!, LINES[2]!);
  await expect(quote(page)).toHaveValue("Reading is a remarkable way to live many other lives.");
  await expect(panel(page).getByLabel("Số trang")).toHaveValue("3");
  await expect(panel(page)).toContainText("Sách liên quan: Sách có PDF");
  await expect(pageBox(page)).toHaveValue("2");

  // Typing must not turn pages.
  await panel(page).getByLabel("Suy nghĩ của tôi").pressSequentially("Rất đúng với mình");
  await expect(panel(page).getByLabel("Suy nghĩ của tôi")).toHaveValue("Rất đúng với mình");
  await expect(pageBox(page)).toHaveValue("2");
  await panel(page).getByRole("button", { name: "Lưu trích dẫn" }).click();
  await expect(panel(page)).toContainText("Đã lưu từ sách này (1)");
  await expect(quote(page)).toHaveValue("");
  await expect(pageBox(page)).toHaveValue("2");

  // The next passage replaces the previous one, and turning the page does not mark anything.
  await mark(page, 2, LINES[1]!, LINES[1]!);
  await expect(quote(page)).toHaveValue(LINES[1]!);
  await next(page).click();
  await settled(page);
  await page.waitForTimeout(700);
  await expect(quote(page)).toHaveValue(LINES[1]!);
  await page.reload();
  await page.getByRole("button", { name: "Trích dẫn", exact: true }).click();
  await expect(quote(page)).toHaveValue(LINES[1]!);
  await panel(page).getByRole("button", { name: "Bỏ bản nháp" }).click();

  await panel(page).getByRole("link", { name: /Reading is/ }).click();
  await expect(page.locator("blockquote")).toHaveText("Reading is a remarkable way to live many other lives.");
  await expect(page.locator("blockquote")).not.toContainText("Rất đúng");
  await expect(page.getByText("Rất đúng với mình")).toBeVisible();
  await page.getByRole("button", { name: "Xóa", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: /^Xóa/ }).click();
  await expect(page).toHaveURL(bookUrl);
  await expect(page.getByRole("heading", { name: "Trích dẫn (0)" })).toBeVisible();
  expect(errors).toEqual([]);
});

test("lớp chữ nằm đúng trên chữ đã vẽ, cả khi mở khung và phóng to", async ({ account: { page } }) => {
  await openReader(page, textBook());
  const drift = async () => {
    const [text, canvas] = [await line(page, 1, LINES[1]!).boundingBox(), await sheet(page, 1).boundingBox()];
    if (!text || !canvas) return 1;
    // The second line starts 40 pt from the left; its baseline is 104 pt from the top of a 400 x 600 pt page.
    return Math.max(Math.abs((text.x - canvas.x) / canvas.width - 0.1), Math.abs((text.y + text.height * 0.8 - canvas.y) / canvas.height - 104 / 600));
  };
  await expect.poll(drift).toBeLessThan(0.02);
  await page.getByRole("button", { name: "Trích dẫn", exact: true }).click();
  await expect.poll(drift).toBeLessThan(0.02);
  for (let i = 0; i < 5; i++) await page.getByRole("button", { name: "Phóng to" }).click();
  await expect.poll(drift).toBeLessThan(0.02);
});

test("bấm để bỏ bôi đen không lật trang", async ({ account: { page } }) => {
  await openReader(page, textBook());
  // Open beforehand, so that marking does not resize the page.
  await page.getByRole("button", { name: "Trích dẫn", exact: true }).click();
  await page.waitForTimeout(500);
  await mark(page, 1, LINES[0]!, LINES[1]!);
  await expect(quote(page)).toHaveValue("Reading is a remarkable way to live");
  const box = (await sheet(page, 1).boundingBox())!;
  await page.mouse.click(box.x + box.width - 20, box.y + box.height - 40);
  await page.waitForTimeout(700);
  await expect(previous(page)).toBeDisabled();
  await page.mouse.click(box.x + box.width - 20, box.y + box.height - 40);
  await expect(pageBox(page)).toHaveValue("2");
});

test("chọn đoạn khác khi đang viết suy nghĩ thì hỏi trước khi thay", async ({ account: { page } }) => {
  await openReader(page, textBook());
  await page.getByRole("button", { name: "Trích dẫn", exact: true }).click();
  await page.waitForTimeout(500);
  await mark(page, 1, LINES[0]!, LINES[1]!);
  await expect(quote(page)).toHaveValue("Reading is a remarkable way to live");
  const thought = panel(page).getByLabel("Suy nghĩ của tôi");
  await thought.fill("Ý của mình");
  await mark(page, 1, LINES[2]!, LINES[2]!);
  await expect(panel(page)).toContainText("Bạn đang viết dở");
  await expect(quote(page)).toHaveValue("Reading is a remarkable way to live");
  await panel(page).getByRole("button", { name: "Dùng đoạn mới" }).click();
  await expect(quote(page)).toHaveValue(LINES[2]!);
  await expect(thought).toHaveValue("Ý của mình");
  await expect(panel(page)).not.toContainText("Bạn đang viết dở");
});

test("trang scan: gõ tay, số trang tự điền; 360 px không tràn", async ({ account: { page } }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await openReader(page, makePdf(portrait(3), { lines: [] }));
  await next(page).click();
  await settled(page);
  await expect(page.locator("[data-text-page]")).toHaveCount(0);
  await page.getByRole("button", { name: "Trích dẫn", exact: true }).click();
  await quote(page).fill("Sách là bạn hiền");
  await expect(panel(page).getByLabel("Số trang")).toHaveValue("2");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  // On a phone the button is in view without scrolling, and saving goes back to the page.
  await expect(panel(page).getByRole("button", { name: "Lưu trích dẫn" })).toBeInViewport({ ratio: 1 });
  await panel(page).getByRole("button", { name: "Lưu trích dẫn" }).click();
  await expect(page.getByText("Đã thêm trích dẫn")).toBeVisible();
  await expect(panel(page)).toBeHidden();
  await page.getByRole("button", { name: "Trích dẫn", exact: true }).click();
  await expect(panel(page)).toContainText("Đã lưu từ sách này (1)");
  await page.keyboard.press("Tab");
  await panel(page).getByRole("button", { name: "Đóng trích dẫn" }).click();
  await expect(panel(page)).toBeHidden();
});
