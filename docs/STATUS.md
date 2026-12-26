# Tình trạng dự án

> Bộ nhớ giữa các phiên làm việc. Viết lại cho đúng hiện tại, giữ dưới khoảng 60 dòng; lịch sử để ở `CHANGELOG.md`.

**Cập nhật:** 26/12/2026. **Nhánh:** `main`, đã gồm toàn bộ `feat/pdf-reader`.

## Đang làm

Không có việc dở dang.

## Tiếp theo

Chưa có thứ tự được chủ dự án chốt. Việc còn mở:

- Triển khai production.
- Nhắc đọc khi đã đóng app (push hoặc email), nếu cần.

## Vướng mắc, cần chủ dự án

- Tài khoản hosting và database để triển khai.
- Tài khoản SMTP để gửi email thật.

## Lỗi và giới hạn đã biết

Xem `docs/testing-report.md` và mục "Giới hạn đã biết" trong `docs/architecture.md`.

## Lần làm gần nhất

- **Đã làm:** sửa cảnh báo "1 Issue" khi chạy `npm run dev`, đưa `feat/pdf-reader` vào `main`. Trước đó: làm lại Tổng quan, thêm hiệu ứng, sửa lỗi do 3 agent dùng thử tìm ra. Migration mới `0002_reading_schedules.sql`: PGlite tự chạy khi khởi động, PostgreSQL cần `npm run db:migrate`.
- **Kiểm tra code gần nhất:** 26/12/2026: Vitest 166/166, Playwright 76/76 (hai nửa song song, mỗi nửa 2 worker; một test tải PDF phải chạy lại vì máy quá tải).
- **Lưu ý:** dữ liệu PGlite chỉ mở được bởi một tiến trình; dừng dev server trước khi chạy `db:seed`. E2E cần `npm run build` trước.
