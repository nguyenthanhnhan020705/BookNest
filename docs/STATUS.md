# Tình trạng dự án

> Bộ nhớ giữa các phiên làm việc. Viết lại cho đúng hiện tại, giữ dưới khoảng 60 dòng; lịch sử để ở `CHANGELOG.md`.

**Cập nhật:** 26/12/2026. **Nhánh:** `main`, đã gồm toàn bộ `feat/pdf-reader`.

## Đang làm

Lưu PDF ở Object Storage: code xong, chưa thử trên bucket Neon thật và chưa chuyển PDF cũ. Cần tạo bucket và khóa truy cập theo `docs/deployment-guide.md`, rồi thử tải lên, đọc, xóa trước khi chạy `npm run files:migrate`.

## Tiếp theo

Chưa có thứ tự được chủ dự án chốt. Việc còn mở:

- Triển khai production.
- Nhắc đọc khi đã đóng app (push hoặc email), nếu cần.

## Vướng mắc, cần chủ dự án

- Tài khoản hosting và database để triển khai; bucket và khóa truy cập Neon Object Storage.
- Tài khoản SMTP để gửi email thật.

## Lỗi và giới hạn đã biết

Xem `docs/testing-report.md` và mục "Giới hạn đã biết" trong `docs/architecture.md`.

## Lần làm gần nhất

- **Đã làm:** lưu PDF ở Object Storage chuẩn S3, hạn mức mỗi tài khoản, lệnh chuyển PDF cũ. Migration mới `0003_object_storage.sql`: PGlite tự chạy khi khởi động, PostgreSQL cần `npm run db:migrate`.
- **Kiểm tra code gần nhất:** 26/12/2026: Vitest 212/212, build đạt. Playwright 76/76 ở chế độ database và 40/40 test liên quan PDF với server S3 giả; sáu test hết giờ khi chạy ba bộ cùng lúc và đạt khi chạy lại nhẹ tải.
- **Lưu ý:** dữ liệu PGlite chỉ mở được bởi một tiến trình; dừng dev server trước khi chạy `db:seed`. E2E cần `npm run build` trước.
