# Nhật ký quyết định

Chỉ ghi thêm, mới nhất ở cuối. Quyết định bị thay thì thêm mục mới dẫn về mục cũ. Mẫu:

```
## DD/MM/YYYY — <quyết định>
- **Bối cảnh:** … **Chọn:** … **Phương án khác:** … **Hệ quả:** …
```

Các lựa chọn công nghệ ban đầu nằm ở "Lý do chọn" trong `docs/architecture.md` và `docs/superpowers/specs/2026-12-24-booknest-design.md`; không chép lại ở đây.

## 24/12/2026 — Lưu PDF trong PostgreSQL, chia phần 2 MB
- **Bối cảnh:** cần đọc PDF trong app, mở được trên mọi máy.
- **Chọn:** lưu trong database, dùng chung phân quyền.
- **Phương án khác:** IndexedDB (đổi máy là mất file); S3/R2 (cần tài khoản và cấu hình ngay khi phát triển).
- **Hệ quả:** database lớn dần theo số sách; dữ liệu nhiều thì nên chuyển sang dịch vụ lưu file.

## 24/12/2026 — Lật trang PDF không tính là tiến độ đọc
- **Bối cảnh:** số trang PDF có thể khác số trang sách, và mở xem chưa phải là đã đọc.
- **Chọn:** `book_files.last_page` chỉ để đọc tiếp; tiến độ chỉ đến từ phiên đọc.
- **Phương án khác:** tự ghi phiên đọc khi lật trang.
- **Hệ quả:** người dùng vẫn phải tự ghi phiên đọc.

## 25/12/2026 — Cách làm việc với AI để ở cấu hình chung, không đưa vào repo
- **Bối cảnh:** cách làm việc trên Notion áp dụng cho mọi dự án, không riêng BookNest.
- **Chọn:** quy tắc, quyền hạn và skill nằm ở `~/.claude`; dự án chỉ giữ ghi chú riêng, loại khỏi git bằng `.git/info/exclude`.
- **Phương án khác:** commit vào từng repo (lặp lại, lẫn với sản phẩm).
- **Hệ quả:** clone sang máy khác sẽ không có các file này; phải chép tay.

## 25/12/2026 — Chỉ thêm trích dẫn trong trình đọc PDF
- **Bối cảnh:** chủ dự án muốn lưu đoạn hay ngay khi đang đọc, không phải mở mục Trích dẫn riêng.
- **Chọn:** bỏ mục ở menu, trang danh sách và form thêm; bôi đen chữ trong PDF để điền vào khung cạnh sách.
- **Phương án khác:** giữ trang danh sách, chỉ bỏ form thêm.
- **Hệ quả:** sách không có PDF không thêm được trích dẫn mới; trích dẫn cũ không gắn sách chỉ còn tìm qua Tìm kiếm và thẻ.

## 25/12/2026 — Thu gọn bản đầu: bỏ Nhật ký, tạm bỏ Chủ đề & Thẻ và Kết nối tri thức
- **Bối cảnh:** chủ dự án thấy Nhật ký trùng với Kho tri thức và muốn bản đầu tập trung vào việc đọc.
- **Chọn:** xóa trang và ô nhập; giữ bảng, dữ liệu, phần xuất, `features/taxonomy` và `features/links`. Form không gửi chủ đề, thẻ thì service giữ nguyên giá trị cũ.
- **Phương án khác:** xóa bảng bằng migration (mất dữ liệu, khó làm lại); chỉ ẩn menu (trang vẫn mở được bằng địa chỉ).
- **Hệ quả:** nhật ký cũ chỉ xem được qua Xuất dữ liệu.

## 25/12/2026 — Phiên đọc chỉ tạo từ trình đọc PDF, lưu xong thì thoát
- **Bối cảnh:** chủ dự án muốn đọc xong, lưu là ra ngoài, và bỏ nút Ghi phiên đọc.
- **Chọn:** giữ form điền sẵn để kiểm tra trang, lưu xong về trang sách.
- **Phương án khác:** lưu thẳng không hỏi (số trang PDF có thể khác số trang in).
- **Hệ quả:** sách không có PDF không ghi được phiên đọc mới.

## 25/12/2026 — Một lịch đọc cho mỗi người dùng, nhắc trong trình duyệt
- **Bối cảnh:** cần giờ đọc, nhắc khi đến giờ và khi lỡ buổi hôm trước.
- **Chọn:** bảng `reading_schedules` riêng; thanh nhắc trong app, thông báo trình duyệt tùy chọn.
- **Phương án khác:** gắn giờ vào từng mục tiêu (nhắc trùng khi có nhiều mục tiêu); push hoặc email (cần dịch vụ và tác vụ định kỳ).
- **Hệ quả:** không nhắc được khi app đã đóng.

## 25/12/2026 — Sách không có PDF vẫn có nút Ghi phiên đọc
- **Bối cảnh:** bỏ hẳn nút này (xem mục "Phiên đọc chỉ tạo từ trình đọc PDF, lưu xong thì thoát") thì sách giấy không ghi được tiến độ.
- **Chọn:** chỉ hiện nút ở sách không có PDF; chủ dự án đồng ý.
- **Phương án khác:** không ghi tiến độ cho sách giấy.
- **Hệ quả:** thay cho hệ quả của mục cũ.

## 25/12/2026 — Bớt thao tác quanh việc đọc PDF
- **Bối cảnh:** dùng thử cho thấy người dùng phải tự nhập tổng số trang, tự bấm chạy lại đồng hồ và tự đổi trạng thái.
- **Chọn:** PDF điền tổng số trang khi đang trống; đóng form thì đồng hồ chạy tiếp; mở được PDF thì Muốn đọc thành Đang đọc. Chủ dự án đồng ý.
- **Phương án khác:** ô "Đến trang" lấy trang xa nhất đã mở; loại vì lướt tới cuối sách sẽ làm sai tiến độ.
- **Hệ quả:** số trang PDF có thể lệch sách in, người dùng sửa ở trang Sửa sách.

## 26/12/2026 — Theo dõi tiến độ và tài liệu dự án bằng git
- **Bối cảnh:** các ghi chú chỉ ở trên máy thì dễ mất, không có lịch sử và không đi theo repo.
- **Chọn:** commit `CHANGELOG.md`, `docs/README.md`, `docs/CODEMAP.md`, `docs/STATUS.md`, `docs/DECISIONS.md`; cấu hình AI vẫn chỉ ở trên máy. Chủ dự án đồng ý.
- **Phương án khác:** giữ tất cả trên máy; commit cả cấu hình AI (lẫn với sản phẩm).
- **Hệ quả:** thay một phần mục "Cách làm việc với AI để ở cấu hình chung, không đưa vào repo"; ai xem được repo cũng đọc được các file này.

## 26/12/2026 — Lưu PDF ở Neon Object Storage, đi qua server
- **Bối cảnh:** PDF làm đầy database gói miễn phí; app dùng cho một nhóm nhỏ. Thay mục "Lưu PDF trong PostgreSQL, chia phần 2 MB".
- **Chọn:** Neon Object Storage qua chuẩn S3, giữ các phần 2 MB và phân quyền ở server; không cấu hình thì vẫn dùng database. Hạn mức 1 GB mỗi tài khoản. Chủ dự án đồng ý.
- **Phương án khác:** Cloudflare R2 (nhiều chỗ hơn, không tính băng thông, nhưng thêm tài khoản); trình duyệt tải thẳng bằng link ký tạm (phải làm lại phần kiểm tra file).
- **Hệ quả:** băng thông miễn phí dùng chung với database, vượt mức thì cả app ngừng; đổi sang R2 bằng cấu hình và chép object. Sao lưu database không còn gồm PDF.
