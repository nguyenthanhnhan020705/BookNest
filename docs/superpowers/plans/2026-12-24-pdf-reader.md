# Đọc PDF kiểu lật trang — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tải PDF lên cho từng cuốn sách và đọc nó trong BookNest với hiệu ứng lật trang.

**Architecture:** PDF được cắt thành các phần 2 MB lưu trong PostgreSQL. Trình duyệt tải lên và lấy về từng phần qua route handler có kiểm tra chủ sở hữu; pdf.js lấy các phần cần thiết qua `PDFDataRangeTransport`. Màn hình đọc là client component nằm ngoài layout có sidebar.

**Tech Stack:** Next.js 16, React 19, Drizzle, PostgreSQL/PGlite, `pdfjs-dist` 6, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-24-pdf-reader-design.md`

## Global Constraints

- Mỗi sách một file PDF hoàn tất, tối đa 50 MB (`50 * 1024 * 1024`); mỗi phần 2 MB (`2 * 1024 * 1024`).
- `userId` chỉ lấy từ session; mọi service nhận `userId` đầu tiên và lọc theo nó. File của người khác: 404.
- Lật trang không được đổi `books` hay `reading_sessions`. Số trang PDF không ghi vào `books.total_pages`.
- Migration chỉ thêm bảng. Không sửa hành vi hiện có; toàn bộ test cũ phải đạt.
- Giao diện tiếng Việt, dùng token màu và component trong `src/components/ui`, chạy ở cả sáng/tối.
- Không tải thư viện từ CDN. Không sửa `index.html` và `.env.example`, không đưa hai file đó vào commit.
- Làm trên nhánh `feat/pdf-reader`.

## Review Focus

1. PDF scan (JPEG2000/JBIG2) hoặc không nhúng font: chữ và ảnh vẫn hiện, vì tài nguyên wasm, font, cmap được phục vụ từ chính app. (Task 3)
2. File bị thay hoặc xóa ở tab khác, hay mất mạng khi đang đọc: báo lỗi và có nút "Thử lại", không treo ở trạng thái đang tải. (Task 5)
3. Bấm lật liên tục khi hiệu ứng đang chạy: không nhảy sai trang, không kẹt. (Task 5)
4. PDF có trang ngang lẫn trang dọc: mỗi trang nằm trọn trong khung, không méo. (Task 4)
5. PDF chỉ có một trang hoặc số trang chẵn: không lật quá trang cuối, ô trống không lỗi. (Task 4)

## File Structure

| File | Trách nhiệm |
|---|---|
| `src/db/schema.ts`, `drizzle/0001_*.sql` | Hai bảng mới |
| `src/features/reader/limits.ts` | Hằng số và phép tính phần, dùng chung client/server |
| `src/features/reader/service.ts` | Nghiệp vụ lưu file và trang đang đọc |
| `src/features/reader/http.ts` | Đổi lỗi service thành response |
| `src/features/reader/actions.ts` | Bắt đầu, hoàn tất, xóa |
| `src/app/api/book-files/[id]/route.ts` | `PATCH` trang đang đọc |
| `src/app/api/book-files/[id]/chunks/[index]/route.ts` | `PUT`, `GET` một phần |
| `src/features/reader/pdf.ts` | Bọc pdf.js: mở file, vẽ trang |
| `src/features/reader/file-card.tsx` | Khối PDF ở trang chi tiết sách |
| `src/features/reader/paging.ts` | Hàm thuần về trang đôi và kích thước |
| `src/features/reader/flip-book.tsx`, `flip-book.module.css` | Hiển thị trang và hiệu ứng lật |
| `src/features/reader/reader.tsx` | Thanh công cụ, phím, lưu trang, báo lỗi |
| `src/app/(reader)/layout.tsx`, `src/app/(reader)/library/[id]/read/page.tsx` | Route đọc |
| `scripts/copy-pdf-assets.mjs` | Chép tài nguyên pdf.js vào `public/pdfjs` |

---

### Task 1: Lưu file trong database

**Files:** Modify `src/db/schema.ts`; Create `src/features/reader/limits.ts`, `src/features/reader/service.ts`, migration; Test `tests/book-files.test.ts`

**Interfaces — Produces:**

```ts
// limits.ts
export const MAX_PDF_BYTES: number; export const CHUNK_BYTES: number;
export function chunkCount(size: number): number;
export function chunkLength(size: number, index: number): number; // phần cuối có thể ngắn hơn
// service.ts
export type BookFile = { id: string; bookId: string; name: string; size: number; pageCount: number; lastPage: number };
export function startUpload(userId: string, bookId: string, input: unknown): Promise<{ id: string }>; // input {name,size,pageCount}
export function saveChunk(userId: string, fileId: string, index: number, data: Buffer): Promise<void>;
export function finishUpload(userId: string, fileId: string): Promise<void>;
export function getBookFile(userId: string, bookId: string): Promise<BookFile | null>; // chỉ file hoàn tất
export function getChunk(userId: string, fileId: string, index: number): Promise<Buffer>;
export function setLastPage(userId: string, fileId: string, page: number): Promise<void>;
export function deleteBookFile(userId: string, bookId: string): Promise<void>;
```

- [ ] **Step 1:** Tạo nhánh `feat/pdf-reader`.
- [ ] **Step 2: Viết test**, dùng `createUser`, `createBook` như `tests/books.test.ts`. Helper `upload(userId, bookId, data: Buffer)` chạy trọn ba bước; dữ liệu mẫu là `Buffer.alloc(n)` với `%PDF-1.7` ở đầu.
  - `ghép lại đúng từng byte`: file `CHUNK_BYTES + 10` → `chunkCount` là 2; nối hai `getChunk` bằng dữ liệu gốc; `getBookFile` trả `{ lastPage: 1, pageCount: 3 }`.
  - `từ chối`: size 0 và `MAX_PDF_BYTES + 1` ở `startUpload` → rejects; phần sai độ dài hoặc index ngoài khoảng → `UserError`; thiếu phần khi `finishUpload` → `UserError`; phần đầu không chứa `%PDF-` trong 1024 byte đầu → `UserError`.
  - `gửi lại cùng một phần không lỗi`: `saveChunk` hai lần, hoàn tất vẫn đúng.
  - `tải dở dang giữ file cũ`: file A hoàn tất, `startUpload` B rồi dừng → `getBookFile` vẫn là A; `getChunk(B)` → `NotFoundError`.
  - `thay file`: B hoàn tất → `getBookFile` là B, `getChunk(A)` → `NotFoundError`, bảng chunks không còn dòng của A.
  - `cách ly tài khoản`: người dùng khác gọi từng hàm → `NotFoundError`, riêng `getBookFile` → `null`.
  - `xóa sách xóa file`: sau `deleteBook`, cả hai bảng rỗng.
  - `trang đang đọc không đụng tiến độ`: so `getBook` trước/sau `setLastPage(…, 2)` bằng `toEqual`; `lastPage` là 2; trang 0 và 4 (file 3 trang) → `UserError`.
- [ ] **Step 3:** `npx vitest run tests/book-files.test.ts` → FAIL vì thiếu module.
- [ ] **Step 4: Thêm bảng.** `book_files`: các cột trong spec, `book_id` cascade, `last_page` mặc định 1, check `size > 0`, `page_count > 0`, `last_page between 1 and page_count`, index `book_id`, unique index `book_files_book_ready_unique` trên `book_id` với `where completed_at is not null`. `book_file_chunks`: khóa chính (`file_id`, `index`), `file_id` cascade, `data` bytea. Chạy `npm run db:generate`; kiểm tra SQL chỉ có `CREATE` và `ALTER TABLE` trên hai bảng mới.
- [ ] **Step 5: Viết service.** Tên file: `requiredText(255, …)`. `startUpload`, `finishUpload`, `deleteBookFile` khóa sách bằng `lockBook` trong transaction. `startUpload` xóa bản ghi chưa hoàn tất của sách. `saveChunk` dùng upsert và chỉ nhận file chưa hoàn tất. `finishUpload` kiểm tra số phần và tổng `octet_length`, xóa file hoàn tất cũ rồi đặt `completed_at`.
- [ ] **Step 6:** Chạy lại test → PASS; `npm run typecheck` → không lỗi.
- [ ] **Step 7:** Commit `feat: store book PDF files in chunks`.

### Task 2: Route và action

**Files:** Create `src/features/reader/http.ts`, `actions.ts`, hai route; Test `tests/book-file-routes.test.ts`

**Interfaces**
- Consumes: service của Task 1.
- Produces: `startUpload(bookId, input)`, `finishUpload(fileId)`, `deleteBookFile(bookId)` trong `actions.ts`, đều trả `ActionResult`; `PUT|GET /api/book-files/:id/chunks/:index` (body nhị phân); `PATCH /api/book-files/:id` với JSON `{ lastPage }`.

- [ ] **Step 1: Viết test**, `vi.mock("@/lib/session")` để đặt người dùng:
  - chưa đăng nhập → 401 cho cả ba method; id không phải uuid, index `-1`, `abc`, file người khác → 404;
  - `PUT` đúng → 204; `PUT` có body lớn hơn `CHUNK_BYTES` → 413; `PUT` sai độ dài → 400 kèm `{ error }`;
  - `GET` → 200, body đúng byte, `Content-Type: application/octet-stream`, `Cache-Control: private, max-age=31536000, immutable`, `Vary: Cookie`;
  - `PATCH { lastPage: 2 }` → 204; `{ lastPage: 0 }` và JSON hỏng → 400.
- [ ] **Step 2:** Chạy → FAIL.
- [ ] **Step 3: Viết** `respond(fn: (userId: string) => Promise<Response>): Promise<Response>` trong `http.ts`: 401 khi không có session, `NotFoundError` → 404, `UserError`/`ZodError` → 400 `{ error }`, còn lại `console.error` và 500. Action dùng `runAction`. Lưu trang dùng route thay vì action, vì `runAction` làm mới toàn bộ giao diện sau mỗi lần gọi. Kiểm tra `Content-Length` trước khi đọc body, và độ dài thật sau khi đọc.
- [ ] **Step 4:** Chạy → PASS. Commit `feat: add PDF upload and download routes`.

### Task 3: Tải lên từ trang chi tiết sách

**Files:** Create `src/features/reader/pdf.ts`, `file-card.tsx`, `scripts/copy-pdf-assets.mjs`, `tests/e2e/pdf.ts`, `tests/e2e/reader.spec.ts`; Modify `package.json`, `.gitignore`, `eslint.config.mjs`, `src/app/(app)/library/[id]/page.tsx`, `src/features/books/book-controls.tsx`, `src/features/export/section.tsx`, `src/features/export/service.ts`

**Interfaces**
- Consumes: action và route của Task 2, `getBookFile`.
- Produces:

```ts
// pdf.ts (chỉ chạy ở trình duyệt, import động pdfjs-dist)
export function openLocalPdf(file: File): Promise<PDFDocumentProxy>;
export function openStoredPdf(file: BookFile, onError: (error: Error) => void): Promise<PDFDocumentProxy>;
export function renderPage(pdf: PDFDocumentProxy, page: number, width: number, height: number): Promise<HTMLCanvasElement>;
// file-card.tsx
export function FileCard(props: { bookId: string; file: BookFile | null }): ReactNode;
// tests/e2e/pdf.ts
export function makePdf(pages: { width: number; height: number }[]): Buffer; // mỗi trang ghi "Trang N" bằng Helvetica không nhúng
```

- [ ] **Step 1:** `npm install pdfjs-dist@^6.5.438`. Script chép `cmaps`, `standard_fonts`, `wasm` và `build/pdf.worker.min.mjs` vào `public/pdfjs`; gọi ở `predev` và `prebuild`; thêm `public/pdfjs` vào `.gitignore` và phần ignore của ESLint. Nâng `engines.node` thành `>=22.13`.
- [ ] **Step 2: Viết E2E:**
  - `tải PDF lên`: thêm sách, chọn file 5 trang qua input "Chọn file PDF" → thấy tên file, "5 trang", link "Đọc sách"; tải lại trang vẫn còn; "Tổng số trang" của sách không đổi.
  - `từ chối file hỏng`: file `.pdf` chứa chữ thường → thấy "Không mở được file PDF này. File có thể bị hỏng."
  - `xóa file`: xác nhận → nút "Tải PDF lên" trở lại, sách vẫn còn.
  - `tài nguyên pdf.js`: `/pdfjs/pdf.worker.min.mjs`, một file trong `wasm`, một trong `standard_fonts` và một trong `cmaps` trả 200.
- [ ] **Step 3:** `npm run build; npm run test:e2e -- reader` → FAIL.
- [ ] **Step 4: Viết `pdf.ts`.** `getDocument` nhận `workerSrc`, `cMapUrl`, `standardFontDataUrl`, `wasmUrl` trỏ tới `/pdfjs/…`. `openStoredPdf` dùng `PDFDataRangeTransport` với `rangeChunkSize: CHUNK_BYTES`, `disableAutoFetch` và `disableStream`; `requestDataRange(begin, end)` lấy các phần giao với khoảng rồi cắt đúng byte; phần lỗi thử lại một lần rồi gọi `onError`.
- [ ] **Step 5: Viết `FileCard`.** Kiểm tra dung lượng trước khi mở. Gửi tuần tự từng phần, mỗi phần thử lại một lần, hiện `ProgressBar` nhãn "Đang tải PDF lên". Thông báo cố định: quá lớn "File PDF tối đa 50 MB."; có mật khẩu "File PDF có mật khẩu. Hãy gỡ mật khẩu rồi thử lại."; mất mạng "Tải lên bị gián đoạn. Vui lòng thử lại." Xóa dùng `ConfirmDialog`, mô tả nêu rõ sách và phiên đọc được giữ.
- [ ] **Step 6: Gắn vào giao diện.** Đặt `FileCard` trên khối "Tiến độ". Hộp xóa sách: "thông tin sách, ảnh bìa, file PDF và N phiên đọc". Phần xuất dữ liệu: "Không gồm ảnh bìa và file PDF của sách."; ghi chú trong gói sao lưu: "Ảnh bìa và file PDF của sách không nằm trong file này." Cập nhật test hiện có nếu nó so đúng câu cũ.
- [ ] **Step 7:** Chạy lại E2E → PASS. Commit `feat: upload PDF files from the book page`.

### Task 4: Tính trang và hiệu ứng lật

**Files:** Create `src/features/reader/paging.ts`, `flip-book.tsx`, `flip-book.module.css`; Test `tests/reader-paging.test.ts`

**Interfaces — Produces:**

```ts
// paging.ts
export type Spread = { left: number | null; right: number | null }; // null = ô trống
export function spreadIndex(page: number, single: boolean): number;
export function lastSpread(pageCount: number, single: boolean): number;
export function pagesOf(index: number, pageCount: number, single: boolean): Spread; // single: chỉ dùng right
export function firstPage(spread: Spread): number;
export function clampPage(page: number, pageCount: number): number;
export function fitPage(area: { width: number; height: number }, aspect: number, single: boolean, zoom: number): { width: number; height: number };
// flip-book.tsx
export type FlipBookHandle = { flip(direction: 1 | -1): void; goTo(page: number): void };
export function FlipBook(props: {
  pdf: PDFDocumentProxy; pageCount: number; page: number; single: boolean; zoom: number;
  onPageChange: (page: number) => void; onError: (error: Error) => void; ref: Ref<FlipBookHandle>;
}): ReactNode;
```

- [ ] **Step 1: Viết test:**

```ts
expect(pagesOf(0, 5, false)).toEqual({ left: null, right: 1 });
expect(pagesOf(1, 5, false)).toEqual({ left: 2, right: 3 });
expect(pagesOf(2, 4, false)).toEqual({ left: 4, right: null });
expect(pagesOf(3, 5, true)).toEqual({ left: null, right: 4 });
expect([lastSpread(1, false), lastSpread(4, false), lastSpread(5, false), lastSpread(5, true)]).toEqual([0, 2, 2, 4]);
expect([spreadIndex(1, false), spreadIndex(3, false), spreadIndex(3, true)]).toEqual([0, 1, 2]);
expect([clampPage(0, 5), clampPage(9, 5), clampPage(Number.NaN, 5)]).toEqual([1, 5, 1]);
expect(fitPage({ width: 1000, height: 400 }, 0.5, false, 1)).toEqual({ width: 200, height: 400 });
expect(fitPage({ width: 300, height: 900 }, 0.5, true, 2)).toEqual({ width: 600, height: 1200 });
```

- [ ] **Step 2:** Chạy → FAIL; viết `paging.ts`; chạy → PASS.
- [ ] **Step 3: Viết `FlipBook`** theo `mountPage`, `compose`, `makeLeaf`, `animLeaf`, `flip` của `index.html`: tờ giấy hai mặt xoay `rotateY` 620 ms, `cubic-bezier(.42,.02,.3,1)`, có bóng đổ. Khung trang lấy tỉ lệ của trang 1; trang khác tỉ lệ được căn giữa, thu vừa khung. Giữ tối đa 16 canvas, tải trước trang đôi liền kề, giới hạn DPR 2. Bỏ kết quả vẽ của kích thước cũ.
- [ ] **Step 4: Khóa khi đang lật.** Lệnh lật tiếp theo trong lúc chạy hiệu ứng bị bỏ qua. `prefers-reduced-motion` hoặc nhảy quá một trang đôi: đổi trang ngay. Lỗi giữa chừng vẫn mở khóa và gỡ tờ giấy.
- [ ] **Step 5:** `npm run typecheck; npm run lint` → không lỗi. Commit `feat: add page-flip book component`.

### Task 5: Màn hình đọc

**Files:** Create `src/features/reader/reader.tsx`, `src/app/(reader)/layout.tsx`, `src/app/(reader)/library/[id]/read/page.tsx`; Modify `tests/e2e/reader.spec.ts`

**Interfaces**
- Consumes: `FlipBook`, `openStoredPdf`, `PATCH /api/book-files/:id`, `loadBook`, `getBookFile`.
- Produces: `Reader(props: { book: { id: string; title: string }; file: BookFile })`.

- [ ] **Step 1: Viết E2E** (ô "Trang" là `getByLabel("Trang hiện tại")`, viewport 1280×800):
  - `lật và đọc tiếp`: file 5 trang; nút "Trang sau" → ô trang 2; phím `ArrowRight` → 4; `Home` → 1; nhập 3 → 2 (trang trái của trang đôi); chờ `PATCH` rồi tải lại → vẫn 2. Tiến độ ở trang sách không đổi.
  - `bấm liên tục`: bấm "Trang sau" 5 lần nhanh → sau khi dừng, ô trang là 2 hoặc 4, và "Trang trước" vẫn đưa về 1.
  - `trang cuối`: `End` rồi "Trang sau" bị vô hiệu hóa; file 1 trang có cả hai nút vô hiệu hóa.
  - `vẽ thật`: canvas của trang có điểm ảnh tối, với file có trang dọc 400×600 xen trang ngang 600×400 và font không nhúng.
  - `màn hình hẹp`: 360×740 → chế độ 1 trang, không tràn ngang.
  - `file bị xóa ở tab khác`: chặn route chunks trả 404 → thấy "Không tải được trang sách." và nút "Thử lại".
  - `cách ly`: tài khoản khác mở URL đọc → `expectNotFound`; sách chưa có PDF → chuyển về trang chi tiết.
  - Không có lỗi console ở màn hình đọc.
- [ ] **Step 2:** Build và chạy → FAIL.
- [ ] **Step 3: Viết route.** Layout gồm `requireUser`, `ThemeScript`, không có sidebar. Trang dùng `loadBook`; `getBookFile` trả `null` thì `redirect` về `/library/[id]`.
- [ ] **Step 4: Viết `Reader`** theo sơ đồ trong spec: thanh trên, sách, thanh dưới; dùng token màu của BookNest. Đủ cách lật và phím tắt như spec; bỏ qua phím khi đang gõ trong ô nhập hoặc giữ Ctrl/Meta/Alt. Zoom 50–300%, bước 10%. Chế độ 1/2 trang lưu ở `localStorage` khóa `booknest:reader:single`; chiều rộng dưới 768 px luôn dùng 1 trang. Lưu trang sau 800 ms ngừng lật và khi `pagehide` (`keepalive`); lưu lỗi thì thử lại ở lần lật sau, không chặn việc đọc.
- [ ] **Step 5:** Chạy lại → PASS. Mở app, chụp màn hình sáng/tối ở 1440, 820 và 360 px để xem hiệu ứng và bố cục.
- [ ] **Step 6:** Commit `feat: add flip-page PDF reader`.

### Task 6: Tài liệu và kiểm tra cuối

**Files:** Modify `README.md`, `docs/architecture.md`, `docs/database-schema.md`, `docs/erd.md`, `docs/deployment-guide.md`, `docs/testing-report.md`

- [ ] **Step 1:** Cập nhật tính năng, hai bảng mới, lý do lưu trong database, giới hạn 50 MB và việc chưa có giới hạn tổng. Hướng dẫn triển khai nhắc theo dõi dung lượng database, chạy migration trước khi deploy, và gói JSON không chứa PDF.
- [ ] **Step 2:** `npm run lint; npm run typecheck; npm test; npm run build; npm run test:e2e` → tất cả đạt. Ghi kết quả thật vào `testing-report.md`.
- [ ] **Step 3:** Commit `docs: describe the PDF reader`, gồm cả spec và plan.
