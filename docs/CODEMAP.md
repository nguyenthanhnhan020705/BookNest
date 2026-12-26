# Bản đồ code

Cập nhật: 25/12/2026. Mỗi module một dòng; giữ dưới khoảng 80 dòng.

## Điểm vào

| Việc | File |
|---|---|
| Khung trang đã đăng nhập | `src/app/(app)/layout.tsx` |
| Khung đăng nhập, màn hình đọc PDF | `src/app/(auth)/layout.tsx`, `src/app/(reader)/layout.tsx` |
| Khởi động server | `src/instrumentation.ts` |
| Kết nối database, schema | `src/db/index.ts`, `src/db/pool.ts`, `src/db/schema.ts` |
| Cấu hình xác thực, lấy người dùng | `src/lib/auth.ts`, `src/lib/session.ts` |
| Chạy mutation | `src/lib/action.ts` |
| Test | `tests/setup.ts`, `tests/helpers.ts`, `tests/e2e/fixtures.ts` |

## Module trong `src/features`

Thường có `service.ts` (nghiệp vụ, truy vấn), `schema.ts` (Zod), `actions.ts` (server action); còn lại là giao diện.

| Module | Trách nhiệm | Dùng module | Trang (`src/app`) | Test (`tests/`) |
|---|---|---|---|---|
| `auth` | Form đăng ký, đăng nhập, đặt lại mật khẩu | — | `(auth)/*` | `e2e/auth` |
| `books` | Sách, bìa, trạng thái, chấm sao, kệ sách | `reader`, `taxonomy` | `library` | `books`, `consistency`, `e2e/add-book`, `e2e/convenience` (thao tác nhanh ở nhiều trang) |
| `sessions` | Phiên đọc, tiến độ | `books` | `reading` | `sessions`, `e2e/reading` |
| `reader` | Lưu PDF theo phần, đọc lật trang, đo thời gian đọc, bôi đen để trích dẫn | `books`, `sessions`, `goals`, `highlights` | `(reader)/library/[id]/read`, `api/book-files` | `book-files`, `book-files-object`, `pdf-quota`, `move-files`, `book-file-routes`, `reader-paging`, `reader-timer`, `reader-passage`, `e2e/reader`, `e2e/reading-timer`, `e2e/quotes` |
| `goals` | Mục tiêu đọc; lịch đọc và nhắc nhở (`schedule-*`, `reading-reminder`) | — | `goals`, thanh nhắc ở `(app)/layout` | `goals`, `reading-schedule`, `e2e/reading-schedule` |
| `notes` | Kho ghi chú | `taxonomy` | `vault` | `notes`, `e2e/knowledge` |
| `highlights` | Xem, sửa, xóa trích dẫn (thêm ở `reader`) | `books`, `taxonomy` | `highlights/[id]` | `highlights` |
| `taxonomy` | Chủ đề và thẻ (đang ẩn, không có trang) | — | — | `taxonomy-manage` |
| `links` | Liên kết ghi chú, đồ thị (đang ẩn, không có trang) | — | — | `links` |
| `search` | Tìm kiếm toàn cục | — | `search` | `search` |
| `dashboard` | Tổng quan, biểu đồ | `goals` | `dashboard` | `dashboard` |
| `export` | CSV, JSON, sao lưu | — | `api/export` | `export` |
| `settings` | Hồ sơ, múi giờ, mật khẩu | `auth` | `settings` | `settings` |

## Dùng chung

| Thư mục | Nội dung |
|---|---|
| `src/components/ui` | Nút, form, hộp thoại, toast, Markdown, phân trang, bản nháp |
| `src/components/layout` | Điều hướng, sáng/tối |
| `src/lib` | `dates` ngày và múi giờ; `intervals` khoảng trang; `text` tìm không dấu; `owned` kiểm tra chủ sở hữu; `object-store`, `s3-store` nơi lưu PDF; `limit` giới hạn việc chạy cùng lúc; `errors`, `result`, `validation`; `labels` nhãn tiếng Việt (test: `lib`) |
| `drizzle` | Migration SQL được sinh ra |
| `scripts` | Migration, chuyển PDF cũ, dữ liệu mẫu, chép tài nguyên pdf.js |

## Không cần đọc

`node_modules/`, `.next/`, `.data/`, `public/pdfjs/`, `test-results/`, `playwright-report/`, `drizzle/meta/`, `package-lock.json`, `*.tsbuildinfo`, trừ khi việc liên quan trực tiếp. `index.html` ở thư mục gốc là app "Sổ Sách" dùng làm mẫu tham khảo, không thuộc BookNest: không sửa, không commit.
