# Tình trạng dự án

> Bộ nhớ giữa các phiên làm việc. Viết lại cho đúng hiện tại, giữ dưới khoảng 60 dòng; lịch sử để ở `CHANGELOG.md`.

**Cập nhật:** 26/12/2026. **Nhánh:** `main`, đã gồm toàn bộ `feat/pdf-reader`.

## Đang làm

Bản đầu đã chạy ở https://book-nest-rouge.vercel.app (Vercel + Neon). Chủ dự án đã dùng thử trên trang thật. Không có việc đang làm dở.

## Tiếp theo

Chưa có thứ tự được chủ dự án chốt. Việc còn mở:

- Tách database và bucket của máy phát triển khỏi production: hiện dùng chung.
- Nhắc đọc khi đã đóng app (push hoặc email), nếu cần.

## Vướng mắc, cần chủ dự án

- Database và bucket Neon riêng cho máy phát triển.
- Tài khoản SMTP để gửi email thật.

## Lỗi và giới hạn đã biết

Xem `docs/testing-report.md` và mục "Giới hạn đã biết" trong `docs/architecture.md`.

## Lần làm gần nhất

- **Đã làm:** triển khai lên Vercel; kiểm thử tổng thể rồi sửa các lỗi tìm được (xem mục Sửa trong `CHANGELOG.md`). Không có migration mới.
- **Kiểm tra code gần nhất:** 26/12/2026: Vitest 219/219 trên PGlite và trên PostgreSQL 17 giờ UTC; build đạt. Playwright 88/88 ở cấu hình chuẩn và ở cấu hình PostgreSQL + S3 giả + UTC; lượt chạy chung bị dừng vì thiếu bộ nhớ, các test hết giờ chờ và chưa chạy đã đạt khi chạy tiếp từng phần.
- **Lưu ý:** dữ liệu PGlite chỉ mở được bởi một tiến trình; dừng dev server trước khi chạy `db:seed`. E2E cần `npm run build` trước.
