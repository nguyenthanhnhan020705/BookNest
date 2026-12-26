# Tình trạng dự án

> Bộ nhớ giữa các phiên làm việc. Viết lại cho đúng hiện tại, giữ dưới khoảng 60 dòng; lịch sử để ở `CHANGELOG.md`.

**Cập nhật:** 25/12/2026. **Nhánh:** `feat/pdf-reader`, chưa merge vào `main`.

## Đang làm

Giao diện mới, phần giảm thao tác và các sửa lỗi sau đợt thử từng chức năng đã xong và commit vào `feat/pdf-reader`, chưa push (xem `CHANGELOG.md`).

## Tiếp theo

Chưa có thứ tự được chủ dự án chốt. Việc còn mở:

- Merge `feat/pdf-reader` vào `main`.
- Triển khai production.
- Nhắc đọc khi đã đóng app (push hoặc email), nếu cần.

## Vướng mắc, cần chủ dự án

- Tài khoản hosting và database để triển khai.
- Tài khoản SMTP để gửi email thật.

## Lỗi và giới hạn đã biết

Xem `docs/testing-report.md` và mục "Giới hạn đã biết" trong `docs/architecture.md`.

## Lần làm gần nhất

- **Đã làm:** làm lại Tổng quan, thêm hiệu ứng, sửa lỗi do 3 agent dùng thử tìm ra. Migration mới `0002_reading_schedules.sql`: PGlite tự chạy khi khởi động, PostgreSQL cần `npm run db:migrate`.
- **Kiểm tra code gần nhất:** 25/12/2026, theo `docs/testing-report.md`: Vitest 166/166, Playwright 76/76 (hai nửa song song, mỗi nửa 2 worker).
- **Lưu ý:** dữ liệu PGlite chỉ mở được bởi một tiến trình; dừng dev server trước khi chạy `db:seed`. E2E cần `npm run build` trước.
