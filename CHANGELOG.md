# Changelog

Theo [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Thêm
- Lưu PDF ở Object Storage chuẩn S3 (Neon, R2) qua các biến `S3_*`; không cấu hình thì vẫn lưu trong database. Lệnh `npm run files:migrate` chuyển PDF cũ (migration `0003_object_storage`).
- Hạn mức PDF mỗi tài khoản, mặc định 1 GB, đổi bằng `PDF_QUOTA_MB`.
- Đọc PDF ngay trong app với hiệu ứng lật trang, nhớ trang đang đọc.
- Tải lên, thay và xóa file PDF của sách; liên kết đọc PDF ở Thư viện và Đang đọc.
- Thêm sách nhanh bằng form ngắn kèm PDF, bìa lấy từ trang đầu.
- Đồng hồ đo thời gian đọc trong trình đọc PDF, hiện tiến độ mục tiêu phút hôm nay và điền sẵn form phiên đọc.
- Khung Trích dẫn trong trình đọc PDF: bôi đen đoạn văn để tự điền nội dung, sách và số trang.
- Gợi ý thể loại để chọn ngay dưới ô nhập khi thêm sách.
- Lịch đọc ở trang Mục tiêu đọc: giờ và ngày trong tuần, nhắc khi đến giờ và khi lỡ buổi trước, thông báo trình duyệt tùy chọn (migration `0002_reading_schedules`).
- Khối Đọc tiếp ở đầu Tổng quan, mở thẳng trang đang đọc dở; thanh nhắc đọc cũng mở thẳng cuốn đang đọc.
- Thanh điều hướng dưới màn hình trên điện thoại.
- Chấm sao ngay trên trang sách; thêm PDF ngay từ Thư viện, Đang đọc và Tổng quan.
- Hiệu ứng: bìa sách hé mở khi rê chuột, thẻ ghi chú nổi lên, nút lún khi nhấn, hộp thoại và thông báo hiện mượt; tắt chuyển động theo cài đặt của máy.

### Thay đổi
- Thư viện hiển thị dạng kệ sách và nhớ kiểu Lưới/Danh sách đã chọn.
- Thêm sách: chọn PDF trước, tên sách tự điền theo tên file, file lỗi được báo ngay.
- Thêm PDF cho sách chưa có tổng số trang thì tự điền số trang. Mở đọc sách Muốn đọc thì sách chuyển sang Đang đọc.
- Đóng form lưu phiên đọc thì đồng hồ chạy tiếp.
- Mục tiêu đọc hiện trước Lịch đọc. Ctrl+Enter để lưu ghi chú.
- Trên điện thoại, lưu trích dẫn xong thì khung tự đóng. Bỏ thời gian đọc từ 1 phút phải xác nhận.
- Trang chi tiết sách hiện mọi trích dẫn của sách.
- Lưu phiên đọc xong thì trình đọc PDF tự đóng và về trang sách.
- Kéo chuột trên trang PDF có chữ là bôi đen thay vì lật trang.

### Bỏ
- Mục Trích dẫn ở menu, trang danh sách và form thêm trích dẫn riêng.
- Nút Ghi phiên đọc ở sách đã có PDF; sách không có PDF vẫn tự ghi được.
- Nhật ký đọc. Tạm bỏ Chủ đề & Thẻ và Kết nối tri thức. Dữ liệu cũ vẫn giữ và vẫn xuất được.

### Sửa
- Không còn cảnh báo "1 Issue" về thẻ script khi mở trình đọc PDF lúc chạy `npm run dev`.
- Gõ được ngày bằng bàn phím ở bộ lọc lịch sử đọc.
- Thẻ Đọc tiếp không còn bỏ sót sách có PDF khi đang đọc nhiều sách; xóa mục cuối của trang cuối không còn hiện trang trống.
- Phím Escape chỉ đóng hộp thoại trên cùng; sửa vài lỗi hiển thị ở bìa sách, bộ lọc, bảng trong ghi chú.
- Bấm lưu lần nữa khi trang sau tải chậm không còn tạo trùng sách hoặc ghi chú.
- Gõ sai ô số (ví dụ `12e`) được báo lỗi thay vì xóa giá trị đã lưu; con trỏ nhảy tới ô sai đầu tiên.
- Thay file PDF không còn làm mất trang đang đọc và thời gian chưa lưu.
- Chọn đoạn trích mới không còn đè nội dung đang viết; ghi chú phiên đọc còn nguyên khi đóng form.
- Ghi chú viết từ một cuốn sách không còn lấy bản nháp của cuốn khác.
- Đổi bộ lọc không còn bỏ qua từ khóa chưa gửi.
- Mục tiêu đã quá ngày kết thúc không còn hiện trong "Mục tiêu đang thực hiện" ở Tổng quan.
- Trình đọc PDF vẫn dùng được khi có trang hỏng, file bị thay hoặc khi phóng to.
- Chấp nhận mọi cổng localhost khi phát triển.

## [1.0.0] - 2026-12-24

### Thêm
- Tài khoản, thư viện sách, phiên đọc, mục tiêu, nhật ký, kho ghi chú, trích dẫn, chủ đề và thẻ, liên kết ghi chú, tìm kiếm, tổng quan, xuất dữ liệu, cài đặt.
