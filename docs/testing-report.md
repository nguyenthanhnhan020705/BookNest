# Báo cáo kiểm thử

Chạy ngày 25/12/2026 trên Windows 11, Node.js 26.15, Microsoft Edge.

## Kết quả

| Kiểm tra | PGlite | PostgreSQL 17 |
|---|---|---|
| Unit và integration (Vitest) | 143/143 đạt | 102/102 đạt (trước khi có trình đọc PDF) |
| End-to-end (Playwright) | 56/56 đạt (*) | 17/17 đạt (trước khi có trình đọc PDF) |

(*) Khi chạy hai nửa bộ test cùng lúc, test "tải PDF lên, thay và xóa" hết thời gian chờ vì thay file chậm hơn 10 giây; test đạt khi chạy lại không song song.

ESLint, TypeScript và `next build` đều không lỗi.

E2E kiểm tra: đăng ký, đăng nhập, đăng xuất, giới hạn đăng nhập sai, đặt lại mật khẩu qua SMTP, đổi mật khẩu; sách, ảnh bìa, phiên đọc chồng lấn, hoàn thành sách; mục tiêu, nhật ký, bản nháp; ghi chú, thẻ, liên kết, đồ thị, tìm không dấu; cách ly hai tài khoản; xuất dữ liệu; thêm sách kèm PDF, bìa lấy từ trang đầu; tải, thay, xóa và đọc PDF, lật trang, phóng to, trang hỏng, file bị thay hoặc xóa khi đang đọc; đồng hồ đo thời gian đọc và lưu vào mục tiêu; bôi đen để lưu trích dẫn khi đang đọc; mọi trang chính ở 360, 820 và 1440 px không tràn ngang và không có lỗi console.

## Trạng thái tính năng

| Tính năng | Trạng thái |
|---|---|
| Tài khoản và xác thực | Completed |
| Tổng quan và thống kê | Completed |
| Thư viện sách | Completed |
| Đọc PDF kiểu lật trang | Completed |
| Đồng hồ đo thời gian đọc PDF | Completed |
| Theo dõi tiến độ đọc | Completed |
| Mục tiêu đọc | Completed |
| Nhật ký đọc | Completed |
| Kho tri thức | Completed |
| Trích dẫn | Completed |
| Chủ đề và thẻ | Completed |
| Kết nối tri thức (danh sách và đồ thị) | Completed |
| Tìm kiếm toàn cục | Completed |
| Xuất dữ liệu | Completed |
| Cài đặt | Completed |
| Email thật qua nhà cung cấp SMTP | Blocked: cần tài khoản SMTP (đã thử với máy chủ SMTP giả lập) |
| Triển khai production | Blocked: cần tài khoản hosting và database |
| Nhập lại từ file sao lưu | Not implemented (spec không bắt buộc) |

## Giới hạn đã biết

- Trạng thái lỗi của trang (`error.tsx`) và khung loading chưa có test tự động.
- Chỉ kiểm tra trên Edge (Chromium); chưa chạy trên Firefox và Safari.
- Trang của bản ghi không tồn tại hiện đúng thông báo nhưng trả mã HTTP 200, vì khung loading đã được gửi trước.
- Trình đọc PDF chưa thử với file scan thật và màn hình cảm ứng thật.
- Trình đọc PDF: trang tải chậm hiện giấy trắng, chưa có dấu hiệu đang tải; mất mạng khi tải trước trang kế tiếp cũng hiện màn hình lỗi; lật trang khi đang phóng to giữ nguyên vị trí cuộn; trình duyệt chặn lưu trữ thì nút 1/2 trang không có tác dụng; hết bộ nhớ đồ họa có thể làm việc lật trang ngừng tới khi nhảy trang.
- Bôi đen để trích dẫn: trang scan không có chữ nên phải gõ tay; sách nhiều cột có thể ghép sai thứ tự dòng; mở khung cạnh sách thì trang co lại và vệt bôi đen biến mất, nội dung đã điền vẫn còn. Chưa thử với PDF tiếng Việt thật.
- Đồng hồ đọc: mở cùng một sách ở hai cửa sổ cạnh nhau thì thời gian bị đếm hai lần; thay file PDF khi còn thời gian chưa lưu thì mất phần đó; ngày lấy theo đồng hồ của thiết bị.
- Sửa cùng một nội dung ở hai nơi: lần lưu sau cùng được giữ. App chỉ cảnh báo khi bản nháp cũ hơn bản đã lưu.
- Lịch sử mục tiêu so với mức mục tiêu hiện tại và tính cả thời gian tạm dừng.
- Email chưa được xác minh khi đăng ký.
- `npm audit --omit=dev` báo 4 mục mức trung bình trong chuỗi phụ thuộc của `drizzle-kit`. Lỗi chỉ ảnh hưởng dev server của esbuild, công cụ này không chạy trong ứng dụng.
