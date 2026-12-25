# Đồng hồ đo thời gian đọc — Kế hoạch thực hiện

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Đo và hiện thời gian đọc trong trình đọc PDF, rồi đưa số phút đó vào form phiên đọc để người dùng xác nhận.

**Architecture:** Quy tắc đo là hàm thuần trong `timer.ts`. Hook `use-reading-timer.ts` nối các hàm đó với đồng hồ, sự kiện trình duyệt và `localStorage`. Lưu dùng lại `SessionForm` và action `createSession`, không thêm đường ghi dữ liệu mới.

**Tech Stack:** Next.js, React, TypeScript, Vitest, Playwright. Không thêm thư viện.

**Spec:** `docs/superpowers/specs/2026-12-25-reading-timer-design.md`

## Global Constraints

- Không đổi database, không thêm thư viện.
- Tiến độ và mục tiêu chỉ đổi khi người dùng bấm "Lưu phiên đọc".
- Dừng sau 5 phút không thao tác; 5 phút đó vẫn được tính.
- Phút làm tròn xuống, tối đa 1440; dưới 1 phút thì để trống.
- Giao diện tiếng Việt; code và comment tiếng Anh. Dùng `src/components/ui` và token màu; dùng được ở sáng/tối và 360 px.
- Không commit khi chủ dự án chưa đồng ý. Không đụng `index.html` ở thư mục gốc.

## Review Focus

1. Máy ngủ rồi thức: khoảng ngủ không được cộng (Task 1).
2. Hai tab cùng một sách: tab quay lại phải lấy số mới nhất, không ghi đè bằng số cũ (Task 3).
3. `localStorage` bị chặn hoặc chứa dữ liệu hỏng: vẫn đọc sách được, đồng hồ bắt đầu từ 0 (Task 1, 3).
4. Lưu phiên đọc bị lỗi: thời gian và nội dung form còn nguyên (Task 3).
5. Trang PDF vượt tổng số trang của sách: ô trang để trống, không điền số sai (Task 1).

---

### Task 1: Quy tắc đo thời gian

**Files:**
- Create: `src/features/reader/timer.ts`
- Test: `tests/reader-timer.test.ts`

**Interfaces — Produces:**

```ts
export const IDLE_MS = 300_000;
/** A longer gap between two ticks means that the device slept. */
export const MAX_GAP_MS = 5_000;
export type Reading = { ms: number; startedOn: string | null; startPage: number | null };
export const EMPTY: Reading; // { ms: 0, startedOn: null, startPage: null }
export type Tick = { from: number; to: number; lastActivity: number; today: string; page: number };
export function addTick(reading: Reading, tick: Tick): Reading;
export function wholeMinutes(ms: number): number; // floor, capped at 1440
export function formatElapsed(ms: number): string; // "12:35", "1:02:03"
export function parseReading(raw: string | null): Reading; // EMPTY when invalid
export type SessionDraft = { readOn: string; startPage: number | ""; endPage: number | ""; minutes: number | "" };
export function toDraft(reading: Reading, at: { today: string; page: number; totalPages: number | null }): SessionDraft;
export type MinutesGoal = { target: number; saved: number; date: string };
export function minutesToday(goal: MinutesGoal, reading: Reading, today: string): number;
```

- [ ] **Step 1: Viết test**, với `D = "2026-03-11"`, `tick = (from, to, lastActivity = from) => ({ from, to, lastActivity, today: D, page: 4 })`:

```ts
// counts the time and remembers where it began
expect(addTick(EMPTY, tick(0, 1000))).toEqual({ ms: 1000, startedOn: D, startPage: 4 });
// keeps the first day and page
const begun = { ms: 1000, startedOn: "2026-03-10", startPage: 2 };
expect(addTick(begun, tick(0, 1000))).toEqual({ ...begun, ms: 2000 });
// counts up to five idle minutes, and nothing after
expect(addTick(begun, tick(299_500, 300_500, 0)).ms).toBe(1500);
expect(addTick(begun, tick(300_500, 301_500, 0))).toEqual(begun);
// ignores sleep and a clock that went back
expect(addTick(begun, tick(0, 3_600_000, 3_600_000))).toEqual(begun);
expect(addTick(begun, tick(1000, 0))).toEqual(begun);
// minutes and text
expect([59_999, 60_000, 770_000, 90_000_000].map(wholeMinutes)).toEqual([0, 1, 12, 1440]);
expect([0, 755_000, 3_723_000].map(formatElapsed)).toEqual(["0:00", "12:35", "1:02:03"]);
// stored values: round trip, then null, "x", "{}", negative ms, bad date, page 0 and NaN all give EMPTY
expect(parseReading(JSON.stringify(begun))).toEqual(begun);
// draft
const read = { ms: 770_000, startedOn: "2026-03-10", startPage: 5 };
expect(toDraft(read, { today: D, page: 9, totalPages: 200 })).toEqual({ readOn: "2026-03-10", startPage: 5, endPage: 9, minutes: 12 });
expect(toDraft(read, { today: D, page: 2, totalPages: null }).endPage).toBe(5);
expect(toDraft(read, { today: D, page: 9, totalPages: 7 })).toMatchObject({ startPage: 5, endPage: "" });
expect(toDraft(read, { today: D, page: 9, totalPages: 3 })).toMatchObject({ startPage: "", endPage: "" });
expect(toDraft(EMPTY, { today: D, page: 9, totalPages: null })).toEqual({ readOn: D, startPage: 9, endPage: 9, minutes: "" });
// goal: today's reading is added, yesterday's is not, and a new day starts from 0
const goal = { target: 30, saved: 10, date: D };
expect(minutesToday(goal, { ...read, startedOn: D }, D)).toBe(22);
expect(minutesToday(goal, read, D)).toBe(10);
expect(minutesToday(goal, { ...read, startedOn: D }, "2026-03-12")).toBe(0);
```

- [ ] **Step 2:** `npx vitest run tests/reader-timer.test.ts` → FAIL vì chưa có module.
- [ ] **Step 3:** Viết `timer.ts` theo chữ ký trên.
- [ ] **Step 4:** Chạy lại → PASS.

### Task 2: Form phiên đọc nhận giá trị điền sẵn

**Files:** Modify `src/features/sessions/session-dialog.tsx`

**Interfaces:**
- Consumes: `SessionDraft` (Task 1), import dạng `type`.
- Produces: `SessionForm` được export, thêm prop tùy chọn `draft?: SessionDraft` và `onDiscard?: () => void`.

- [ ] **Step 1:** Khi có `draft`, bốn ô ngày, từ trang, đến trang, thời lượng lấy giá trị từ đó. Dưới "Từ trang" hiện "Lấy theo trang PDF, hãy sửa nếu khác số trang in." Khi có `onDiscard`, thêm nút phụ "Bỏ thời gian này" dưới nút lưu, khóa lúc đang lưu. Không có hai prop này thì giao diện như cũ.
- [ ] **Step 2:** `npm run typecheck` và `npx vitest run tests/sessions.test.ts` → PASS.

### Task 3: Đồng hồ trong trình đọc

**Files:**
- Create: `src/features/reader/use-reading-timer.ts`, `src/features/reader/reading-timer.tsx`
- Modify: `src/features/reader/reader.tsx`, `src/app/(reader)/library/[id]/read/page.tsx`
- Test: `tests/e2e/reading-timer.spec.ts`

**Interfaces:**
- Consumes: mọi export của Task 1; `SessionForm` của Task 2; `todayIn` từ `@/lib/dates`; `listGoalsWithProgress` từ `goals/service`.
- Produces:

```ts
export function useReadingTimer(options: { fileId: string; timezone: string; page: number; enabled: boolean }):
  { reading: Reading; paused: boolean; setPaused(paused: boolean): void; reset(): void };
// Reader gains props: book.totalPages: number | null; timezone: string; minutesGoal: MinutesGoal | null
```

- [ ] **Step 1: Viết E2E.** Dùng `page.clock.install()` trước khi mở trình đọc; `runFor` là đọc bình thường, `fastForward` là máy ngủ. Nhãn: vùng đồng hồ `role="timer"` tên "Thời gian đọc", nút "Tạm dừng đồng hồ", "Tiếp tục đồng hồ", "Kết thúc đọc". Chuyển `openReader`, `addBookWithPdf` và các hàm chúng cần sang `tests/e2e/reader-helpers.ts` để hai spec dùng chung. Các test:
  - `đo, tạm dừng và còn nguyên khi tải lại`: `runFor(125_000)` → đồng hồ từ 2:05; tạm dừng, `runFor(60_000)` → không đổi; tải lại → vẫn từ 2:05.
  - `máy ngủ không được tính`: sau `fastForward(3_600_000)` đồng hồ vẫn dưới 1 phút.
  - `chỉ tính vào mục tiêu sau khi lưu`: tạo mục tiêu 30 phút mỗi ngày; đọc hơn 2 phút, lật trang → trình đọc hiện "Hôm nay 2/30 phút", `/goals` ở tab khác vẫn 0; kết thúc → form có 2 phút và đúng khoảng trang; lưu → `/goals` là 2, đồng hồ về 0:00 rồi chạy lại.
  - `lưu lỗi vẫn giữ thời gian`: chặn POST tới `**/read` → form báo lỗi, còn số phút; đóng form thì đồng hồ giữ nguyên.
  - `gõ trong ghi chú không lật trang`: gõ "a b d" vào "Ghi chú ngắn" → ô có đúng "a b d", trang và chế độ 1/2 trang không đổi.
  - `hai tab dùng số mới nhất`: phát `visibilitychange` giả lập ẩn/hiện, đổi `localStorage` trong lúc ẩn → khi hiện lại, đồng hồ đếm tiếp từ số mới.
  - `bỏ thời gian`: bấm "Bỏ thời gian này" → form đóng, 0:00, không có phiên đọc.
  - `vừa màn hình 360 px`: có mục tiêu phút, `scrollWidth` ≤ 360 và ba phần tử đồng hồ đều thấy được.
- [ ] **Step 2:** `npm run build`, rồi `npx playwright test reading-timer` → FAIL vì chưa có đồng hồ.
- [ ] **Step 3: Viết hook.** Mỗi giây gọi `addTick` khi `enabled`, tab đang hiện và không tạm dừng. Thao tác là `pointerdown`, `pointermove`, `wheel`, `touchmove`, `keydown` trên `window`. Khóa lưu là `booknest:reader:time:<fileId>`, ghi sau mỗi nhịp có thay đổi, bọc `try/catch`. Khi tab hiện lại thì đọc lại từ bộ nhớ và bắt đầu nhịp mới. `reset` xóa khóa. Không tạo khác biệt giữa HTML của server và lần vẽ đầu.
- [ ] **Step 4: Viết `reading-timer.tsx`.** Hiện đồng hồ, các nút, "Hôm nay X/Y phút" hoặc "Đã đủ Y phút", và `Dialog` chứa `SessionForm`. Không dùng `aria-live` cho đồng hồ để trình đọc màn hình không đọc mỗi giây. Lưu xong: `reset()`, bỏ tạm dừng, đóng form, `router.refresh()`. Đóng form mà không lưu: giữ trạng thái tạm dừng. Bỏ thời gian: `reset()`, đóng form, đếm lại.
- [ ] **Step 5: Nối vào `reader.tsx`.** `enabled` là `ready` và form không mở. Trang bắt đầu là trang đầu đang hiện; trang kết thúc là trang cuối đang hiện, nên chế độ 2 trang tính cả trang bên phải. `onKeyDown` thoát sớm khi `target.closest("input, textarea, select, dialog")`. Ở màn hình hẹp, tiến độ hôm nay nằm trên dòng riêng dưới thanh đầu.
- [ ] **Step 6: Nối dữ liệu trong `page.tsx`.** Mục tiêu là mục `minutes_per_day`, `status === "active"`, `startsOn <= today`, `endsOn` trống hoặc `>= today`; truyền `{ target, saved: current, date: today }`, không có thì `null`.
- [ ] **Step 7:** `npm run build`, rồi `npx playwright test reading-timer reader` → PASS.

### Task 4: Tài liệu và kiểm tra toàn bộ

**Files:** Modify `docs/architecture.md`, `docs/testing-report.md`; cập nhật ghi chú trên máy `CHANGELOG.md`, `docs/STATUS.md`.

- [ ] **Step 1:** Thêm quy tắc đo vào mục "Đọc PDF" của `architecture.md`: khi nào dừng, giữ trong trình duyệt, chỉ vào mục tiêu khi lưu.
- [ ] **Step 2:** `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, `npm run test:e2e` → tất cả đạt.
- [ ] **Step 3:** Ghi số test thực tế vào `testing-report.md`, cập nhật ghi chú trên máy.
