import type { Page } from "@playwright/test";
import { addBook, expect, expectNotFound, newAccount, test } from "./fixtures";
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
  await page.route("**/api/book-files/*/chunks/*", (route) => route.abort());
  await pick(page, makePdf(portrait(1)));
  await expect(page.getByText("Tải lên bị gián đoạn. Vui lòng thử lại.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Đọc sách" })).toHaveCount(0);
  await page.unroute("**/api/book-files/*/chunks/*");
  await pick(page, makePdf(portrait(1)));
  await expect(page.getByRole("link", { name: "Đọc sách" })).toBeVisible();
});

test("tài nguyên pdf.js được phục vụ từ app", async ({ request }) => {
  for (const file of ["pdf.worker.min.mjs", "wasm/openjpeg.wasm", "wasm/jbig2.wasm", "standard_fonts/FoxitFixed.pfb", "cmaps/78-EUC-H.bcmap"]) {
    expect((await request.get(`/pdfjs/${file}`)).status(), file).toBe(200);
  }
  // Browsers may ask for it on any page; a 404 shows up as a console error.
  expect((await request.get("/favicon.ico")).status()).toBe(200);
});

const pageBox = (page: Page) => page.getByLabel("Trang hiện tại");
const next = (page: Page) => page.getByRole("button", { name: "Trang sau" });
const previous = (page: Page) => page.getByRole("button", { name: "Trang trước" });
const sheet = (page: Page, number: number) => page.getByRole("img", { name: `Trang ${number}`, exact: true });

async function openReader(page: Page, buffer?: Buffer): Promise<string> {
  const url = await addBookWithPdf(page, buffer);
  await page.getByRole("link", { name: "Đọc sách" }).click();
  await expect(sheet(page, 1)).toBeVisible();
  return url;
}

/** Bounds of the dark pixels (the text) of a drawn page, in canvas pixels. */
const inkBounds = (page: Page, number: number) => sheet(page, number).evaluate((canvas: HTMLCanvasElement) => {
  const { width, height } = canvas;
  const { data } = canvas.getContext("2d")!.getImageData(0, 0, width, height);
  let [left, top, right, bottom] = [width, height, -1, -1];
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    if (data[(y * width + x) * 4]! > 100) continue;
    [left, top, right, bottom] = [Math.min(left, x), Math.min(top, y), Math.max(right, x), Math.max(bottom, y)];
  }
  return { found: right >= 0, ratio: (right - left) / Math.max(1, bottom - top), share: (right - left) / width };
});

test("lật bằng nút, phím, ô trang và đọc tiếp đúng chỗ", async ({ account: { page } }) => {
  const errors: string[] = [];
  page.on("console", (message) => { if (message.type() === "error") errors.push(`${message.text()} ${message.location().url}`); });
  page.on("pageerror", (error) => errors.push(error.message));
  const bookUrl = await openReader(page);
  await expect(previous(page)).toBeDisabled();
  await next(page).click();
  await expect(pageBox(page)).toHaveValue("2");
  await expect(sheet(page, 3)).toBeVisible();
  // A turn takes 0.6 s and further turns are ignored until it ends.
  await expect(async () => { await page.keyboard.press("ArrowRight"); await expect(pageBox(page)).toHaveValue("4", { timeout: 100 }); }).toPass();
  await expect(next(page)).toBeDisabled();
  await page.keyboard.press("Home");
  await expect(pageBox(page)).toHaveValue("1");
  await page.keyboard.press("End");
  await expect(pageBox(page)).toHaveValue("4");
  const saved = page.waitForResponse((response) => response.request().method() === "PATCH" && response.request().postData() === '{"lastPage":2}');
  await pageBox(page).fill("3");
  await pageBox(page).press("Enter");
  await expect(pageBox(page)).toHaveValue("2");
  expect((await saved).status()).toBe(204);
  await page.reload();
  await expect(sheet(page, 2)).toBeVisible();
  await expect(pageBox(page)).toHaveValue("2");

  await page.getByRole("link", { name: "Về trang sách" }).click();
  await expect(page).toHaveURL(bookUrl);
  await expect(page.getByText("đang ở trang 2")).toBeVisible();
  await expect(page.getByText("Đã ghi nhận 0/200 trang")).toBeVisible();
  await expect(page.getByLabel("Trạng thái đọc")).toHaveValue("want_to_read");
  expect(errors).toEqual([]);
});

test("lật bằng chuột: bấm hai bên, vuốt và cuộn", async ({ account: { page } }) => {
  await openReader(page);
  const box = (await sheet(page, 1).boundingBox())!;
  const y = box.y + box.height / 2;
  await page.mouse.click(box.x + box.width - 20, y);
  await expect(pageBox(page)).toHaveValue("2");
  await expect(page.locator("[data-turning]")).toHaveCount(0);
  const left = (await sheet(page, 2).boundingBox())!;
  await page.mouse.click(left.x + 20, y);
  await expect(pageBox(page)).toHaveValue("1");
  await expect(page.locator("[data-turning]")).toHaveCount(0);
  await page.mouse.move(box.x + 200, y);
  await page.mouse.down();
  await page.mouse.move(box.x + 60, y, { steps: 4 });
  await page.mouse.up();
  await expect(pageBox(page)).toHaveValue("2");
  await expect(page.locator("[data-turning]")).toHaveCount(0);
  await page.mouse.wheel(0, 120);
  await expect(pageBox(page)).toHaveValue("4");
});

test("bấm liên tục không nhảy sai trang hay bị kẹt", async ({ account: { page } }) => {
  await openReader(page, makePdf(portrait(30)));
  await next(page).evaluate((button: HTMLButtonElement) => { for (let i = 0; i < 5; i++) button.click(); });
  await expect(pageBox(page)).toHaveValue("2");
  await expect(page.locator("[data-turning]")).toHaveCount(0);
  await expect(sheet(page, 2)).toBeVisible();
  await expect(sheet(page, 3)).toBeVisible();
  await next(page).click();
  // Jumping while a sheet is turning wins over the turn.
  await page.keyboard.press("End");
  await expect(pageBox(page)).toHaveValue("30");
  await expect(page.locator("[data-turning]")).toHaveCount(0);
  await expect(sheet(page, 30)).toBeVisible();
});

test("vẽ đúng trang dọc và trang ngang", async ({ account: { page } }) => {
  const sizes = [{ width: 400, height: 600 }, { width: 600, height: 400 }, { width: 400, height: 600 }];
  await openReader(page, makePdf(sizes));
  await next(page).click();
  await expect.poll(async () => (await inkBounds(page, 2)).found).toBe(true);
  await expect.poll(async () => (await inkBounds(page, 3)).found).toBe(true);
  const [wide, tall] = [await inkBounds(page, 2), await inkBounds(page, 3)];
  // Same text, so the same proportions unless a page is stretched; smaller because the wide page is scaled to fit.
  expect(Math.abs(wide.ratio / tall.ratio - 1)).toBeLessThan(0.1);
  expect(wide.share).toBeLessThan(tall.share);
});

test("sách một trang và chế độ 1 trang, phóng to", async ({ account: { page } }) => {
  await openReader(page, makePdf(portrait(1)));
  await expect(next(page)).toBeDisabled();
  await expect(previous(page)).toBeDisabled();
  const before = (await sheet(page, 1).boundingBox())!.width;
  await page.keyboard.press("+");
  await expect(page.getByText("110%")).toBeVisible();
  // Null while the page is being replaced by its redraw: measure again.
  await expect.poll(async () => (await sheet(page, 1).boundingBox())?.width ?? 0).toBeGreaterThan(before * 1.05);
  await page.keyboard.press("d");
  await expect(page.getByRole("button", { name: "1 trang", exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.reload();
  await expect(page.getByRole("button", { name: "1 trang", exact: true })).toHaveAttribute("aria-pressed", "true");
});

test("màn hình hẹp dùng 1 trang và không tràn ngang", async ({ account: { page } }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await openReader(page);
  await next(page).click();
  await expect(pageBox(page)).toHaveValue("2");
  await expect(sheet(page, 2)).toBeVisible();
  await expect(sheet(page, 3)).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test("báo lỗi khi file không còn và thử lại được", async ({ account: { page } }) => {
  await page.route("**/api/book-files/*/chunks/*", (route) => (route.request().method() === "GET" ? route.fulfill({ status: 404 }) : route.fallback()));
  await addBookWithPdf(page);
  await page.getByRole("link", { name: "Đọc sách" }).click();
  await expect(page.getByText("Không tải được trang sách.")).toBeVisible();
  await page.unroute("**/api/book-files/*/chunks/*");
  await page.getByRole("button", { name: "Thử lại" }).click();
  await expect(sheet(page, 1)).toBeVisible();
});

test("chỉ chủ sở hữu đọc được, sách chưa có PDF quay về trang sách", async ({ account: { page }, browser }) => {
  const url = await addBookWithPdf(page);
  const other = await newAccount(browser);
  await expectNotFound(other.page, `${url}/read`, "Sách có PDF");
  await other.page.context().close();
  const empty = await addBook(page, "Chưa có file");
  await page.goto(`${empty}/read`);
  await expect(page).toHaveURL(empty);
});

test("một trang hỏng không chặn cả cuốn sách", async ({ account: { page } }) => {
  await openReader(page, makePdf(portrait(6), { damaged: 4 }));
  const saved = page.waitForResponse((response) => response.request().postData() === '{"lastPage":4}');
  await page.keyboard.press("End");
  await expect(page.getByText("Không hiển thị được trang 4")).toBeVisible();
  await saved;
  await page.reload();
  await expect(page.getByText("Không hiển thị được trang 4")).toBeVisible();
  await previous(page).click();
  await expect(sheet(page, 3)).toBeVisible();
});

for (const change of ["thay", "xóa"] as const) {
  test(`thử lại sau khi file bị ${change} ở tab khác`, async ({ account: { page } }) => {
    const chunks = "**/api/book-files/*/chunks/*";
    const url = await addBookWithPdf(page);
    await page.route(chunks, (route) => route.abort());
    await page.goto(`${url}/read`);
    await expect(page.getByText("Không tải được trang sách.")).toBeVisible();
    const other = await page.context().newPage();
    await other.goto(url);
    if (change === "thay") {
      await expect(async () => {
        await pick(other, makePdf(portrait(3)), "ban-moi.pdf");
        await expect(other.getByText("ban-moi.pdf")).toBeVisible({ timeout: 3000 });
      }).toPass();
    } else {
      await other.getByRole("button", { name: "Xóa file" }).click();
      await other.getByRole("dialog").getByRole("button", { name: "Xóa file" }).click();
      await expect(other.getByRole("button", { name: "Tải PDF lên" })).toBeVisible();
    }
    await page.unroute(chunks);
    await page.getByRole("button", { name: "Thử lại" }).click();
    if (change === "xóa") return expect(page).toHaveURL(url);
    await expect(sheet(page, 1)).toBeVisible();
    await expect(page.getByText("/ 3")).toBeVisible();
  });
}

test("phóng to giữ chỗ đang xem và không vẽ lại ở từng nấc", async ({ account: { page } }) => {
  await openReader(page);
  await page.evaluate(() => {
    const create = document.createElement.bind(document);
    const counter = window as unknown as { canvases: number };
    counter.canvases = 0;
    document.createElement = ((tag: string, options?: ElementCreationOptions) => {
      if (tag === "canvas") counter.canvases++;
      return create(tag, options);
    }) as typeof document.createElement;
  });
  // Like holding the key down.
  await page.evaluate(async () => {
    for (let i = 0; i < 20; i++) {
      document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "+", bubbles: true }));
      await new Promise((resolve) => { setTimeout(resolve, 40); });
    }
  });
  await expect(page.getByText("300%")).toBeVisible();
  const middle = async (number: number) => {
    // The page is replaced when its redraw is ready; NaN makes the poll measure again.
    const box = await sheet(page, number).boundingBox();
    return box ? box.x + box.width / 2 : Number.NaN;
  };
  await expect.poll(async () => Math.abs((await middle(1)) - 640)).toBeLessThan(30);
  await page.waitForTimeout(1000);
  expect(await page.evaluate(() => (window as unknown as { canvases: number }).canvases)).toBeLessThan(40);

  // The fold of an open book stays in the middle too.
  for (let i = 0; i < 20; i++) await page.getByRole("button", { name: "Thu nhỏ" }).click();
  await next(page).click();
  await expect(sheet(page, 3)).toBeVisible();
  await expect(page.locator("[data-turning]")).toHaveCount(0);
  for (let i = 0; i < 10; i++) await page.getByRole("button", { name: "Phóng to" }).click();
  await expect.poll(async () => Math.abs(((await middle(2)) + (await middle(3))) / 2 - 640)).toBeLessThan(30);
});

test("thấy nút PDF ở Thư viện và Đang đọc", async ({ account: { page } }) => {
  await page.goto("/library");
  await expect(page.getByText("tải file PDF", { exact: false })).toBeVisible();

  const url = await addBook(page, "Sách mới");
  await page.getByLabel("Trạng thái đọc").selectOption("reading");
  await expect(page.getByText("Đã đổi trạng thái")).toBeVisible();
  for (const list of ["/library?view=grid", "/library?view=list", "/reading"]) {
    await page.goto(list);
    await page.getByRole("link", { name: "Thêm PDF cho Sách mới" }).click();
    await expect(page).toHaveURL(url);
  }
  await pick(page, makePdf(portrait(2)));
  await expect(page.getByRole("link", { name: "Đọc sách" })).toBeVisible();
  for (const list of ["/library?view=grid", "/library?view=list", "/reading"]) {
    await page.goto(list);
    await page.getByRole("link", { name: "Đọc PDF Sách mới" }).click();
    await expect(sheet(page, 1)).toBeVisible();
  }
});
