# Đọc PDF kiểu lật trang — Thiết kế

Trạng thái: chờ duyệt. Nguồn tham khảo: `index.html` ("Sổ Sách").

## Mục đích
Đọc file PDF của sách ngay trong BookNest, lật trang như sách giấy. Mọi chức năng hiện có giữ nguyên.

## Phạm vi
**Có trong lượt này**
- Tải lên, thay và xóa file PDF của một cuốn sách; mỗi sách một file.
- Màn hình đọc: hiệu ứng lật, chế độ 1 hoặc 2 trang, phóng to, tới trang bất kỳ, mở lại đúng trang đang đọc.

**Để lượt sau:** bút, dạ quang, điền chữ, ghi chú trên trang, đánh dấu trang, tìm chữ, mục lục, chuyển dữ liệu từ Sổ Sách.

**Không được xảy ra**
- Lật trang tự làm thay đổi tiến độ, trạng thái, mục tiêu hoặc thống kê. (Từ 25/12/2026, mở sách Muốn đọc thì chuyển sang Đang đọc.)
- Người khác đọc được file của mình.
- Tải lên bị ngắt giữa chừng làm mất file cũ.

## Các hướng đã cân nhắc
- **A (đã chọn, chủ dự án duyệt 24/12/2026): PostgreSQL, chia phần.** Mở được trên mọi máy, không thêm dịch vụ, dùng chung phân quyền. Đổi lại database lớn dần theo số sách.
- **B: IndexedDB trong trình duyệt.** Không tốn chỗ trên máy chủ, nhưng đổi máy là mất file.
- **C: Dịch vụ lưu file (S3, R2).** Hợp khi có nhiều dữ liệu, nhưng cần tài khoản và cấu hình ngay cả khi phát triển.

## Người dùng thấy gì
- **Trang chi tiết sách:** chưa có file thì có nút "Tải PDF lên" kèm phần trăm khi đang tải. Có file thì có nút "Đọc sách", tên file, số trang, "Thay file" và "Xóa file" (có xác nhận).
- **Màn hình đọc** `/library/[id]/read`: toàn màn hình, không có thanh điều hướng, theo giao diện sáng/tối hiện tại.

```
┌ ← Tên sách ───── [1 trang | 2 trang]  − 100% + ┐
│        ┌───────────┬───────────┐               │
│   ‹    │  trang 12 │  trang 13 │    ›          │
│        └───────────┴───────────┘               │
└ ━━━━━━●──────────────────  Trang [12] / 240 ───┘
```

- **Lật trang:** nút ‹ ›, bấm nửa trái/phải của sách, vuốt, cuộn chuột, phím ← → PageUp PageDown Space Home End. Phím `+` `-` để phóng to/thu nhỏ, `D` để đổi 1/2 trang. Khi đã phóng to, cuộn chuột là di chuyển trong trang.
- Ở chế độ 2 trang, trang 1 đứng riêng bên phải như bìa sách.
- Màn hình hẹp dùng 1 trang. Máy bật "giảm chuyển động" thì đổi trang ngay, không có hiệu ứng.

## Dữ liệu
- `book_files`: `id`, `user_id`, `book_id`, `name`, `size`, `page_count`, `last_page`, `completed_at`, `created_at`. Mỗi sách chỉ có một file đã hoàn tất (unique index có điều kiện).
- `book_file_chunks`: khóa chính (`file_id`, `index`), `data` kiểu bytea, mỗi phần 2 MB.
- Cả hai xóa theo sách (cascade). Đây là một migration chỉ thêm bảng, không sửa bảng cũ.

## Tải lên và đọc
1. Trình duyệt mở thử PDF bằng pdf.js để lấy số trang; file hỏng hoặc có mật khẩu bị từ chối kèm lý do.
2. Server tạo bản ghi chưa hoàn tất, nhận từng phần, rồi hoàn tất. Khi hoàn tất, server kiểm tra đủ phần, đúng dung lượng và phần đầu file là PDF, sau đó thay file cũ trong cùng một transaction.
3. Bản ghi dở dang của sách bị dọn khi bắt đầu lần tải mới. Bản ghi chưa hoàn tất không đọc được.
4. Màn hình đọc chỉ lấy những phần pdf.js cần, nên trang đầu thường hiện trước khi tải xong cả file. Trình duyệt giữ lại các phần đã tải.

Giới hạn 50 MB mỗi file, kiểm tra ở cả trình duyệt và server. Kích thước 2 MB nằm dưới giới hạn 4,5 MB mỗi request của Vercel.

Mọi route và service lấy `userId` từ session và lọc theo nó; file của người khác trả về 404.

## Các quyết định do tôi chọn
- Dùng gói `pdfjs-dist` cài trong dự án, không tải từ CDN như Sổ Sách.
- Viết lại phần lật trang thành component React/TypeScript theo thuật toán của Sổ Sách, không nhúng nguyên `index.html`.
- Trang đang đọc lưu ở server để đổi máy vẫn tiếp tục được. Chế độ 1/2 trang lưu trong trình duyệt.
- Số trang của PDF không ghi đè "Tổng số trang" của sách, vì hai con số có thể khác nhau (bìa, lời nói đầu). Sách chưa có tổng số trang thì lấy số trang của PDF (chủ dự án đồng ý 25/12/2026).
- Hộp xác nhận xóa sách nêu thêm file PDF. Gói sao lưu JSON không chứa PDF và ghi rõ điều đó.
- Chưa có giới hạn tổng dung lượng mỗi tài khoản; tài liệu triển khai sẽ nhắc theo dõi dung lượng database.

## Kiểm thử
- **Service:** tải đủ/thiếu phần, sai định dạng, quá dung lượng, thay file, tải dở dang giữ file cũ, phân quyền, xóa sách xóa file, trang đang đọc không ảnh hưởng tiến độ.
- **Hàm thuần:** ghép trang đôi, giới hạn trang đầu/cuối, chuyển đổi 1/2 trang.
- **Trình duyệt:** tải PDF, lật bằng nút và phím, tải lại vẫn đúng trang, tài khoản khác không mở được.
- Toàn bộ test hiện có vẫn phải đạt.
