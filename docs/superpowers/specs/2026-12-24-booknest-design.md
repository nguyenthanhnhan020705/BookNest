# BookNest v1.0 — Thiết kế đã duyệt

Nguồn yêu cầu: `BOOKNEST_PROJECT_SPEC.md`. Tài liệu này chỉ ghi các quyết định mà spec để mở.

## Mục đích
Web app cá nhân tiếng Việt: quản lý đọc sách và kho tri thức có liên kết, dùng được hằng ngày. Không AI, không mạng xã hội, không chức năng giả.

## Các hướng đã cân nhắc
- **A (đã chọn, chủ dự án duyệt 24/12/2026):** Next.js + PostgreSQL, xác thực trong app. Chạy local không cần tài khoản ngoài; đổi lại phải tự cấu hình SMTP.
- **B:** Next.js + Supabase. Có sẵn auth/storage/RLS nhưng phụ thuộc nhà cung cấp và cần key trước khi làm.

## Quyết định
- **Công nghệ:** Next.js App Router, TypeScript strict, Tailwind, Drizzle (migration SQL), Better Auth (email + mật khẩu).
- **Database:** `DATABASE_URL` → PostgreSQL; khi trống và không phải production → PGlite tại `.data/pglite`. Production thiếu biến thì báo lỗi ngay.
- **Phân quyền:** `userId` chỉ lấy từ session ở server. Mọi hàm service nhận `userId` là tham số đầu và lọc theo nó; mọi id liên quan được gửi lên phải được kiểm tra quyền sở hữu.
- **Tiến độ:** lưu `start_page`/`end_page`; tổng trang = độ dài hợp các khoảng theo từng sách. Trang của một ngày/tháng = số trang lần đầu được đọc trong kỳ đó, nên tổng các ngày bằng tổng chung.
- **Xóa sách:** xóa phiên đọc; nhật ký, trích dẫn, ghi chú được giữ (`book_id` = null). Hộp xác nhận nêu rõ số lượng.
- **Liên kết ghi chú:** không hướng, lưu cặp đã sắp xếp với unique constraint; xóa ghi chú thì cascade liên kết.
- **Tìm kiếm:** cột `search_text` đã bỏ dấu và viết thường; so khớp mọi từ bằng `LIKE`.
- **Ảnh bìa:** nén WebP bằng sharp, lưu trong DB, phục vụ qua route có kiểm tra chủ sở hữu.
- **Tags:** unique theo tên chuẩn hóa (trim, gộp khoảng trắng, lowercase); giữ dấu vì "ma" và "má" khác nghĩa.
- **Quên mật khẩu:** SMTP; ở dev không có SMTP thì in link ra terminal.
- **Soạn thảo:** Markdown có xem trước, nháp lưu ở localStorage tới khi lưu thành công.
- **Ngày:** ngày đọc là `date` theo lịch người dùng; "hôm nay" tính theo múi giờ trong cài đặt (mặc định Asia/Ho_Chi_Minh). Tuần bắt đầu thứ Hai.
- **Giao diện:** nền giấy, xanh rêu đậm làm màu nhấn, tiêu đề serif; chế độ sáng/tối.

## Ngoài phạm vi lần này
Đưa lên Internet: cần tài khoản hosting của chủ dự án. Mã nguồn và hướng dẫn phải sẵn sàng deploy.
