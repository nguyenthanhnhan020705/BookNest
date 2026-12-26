# Kiến trúc

```
Trình duyệt
  ├─ Trang (server component)  ──► features/<x>/service.ts ──► Drizzle ──► PostgreSQL
  │                                                        └─► Object Storage (nội dung PDF, nếu có cấu hình)
  ├─ Form ──► server action ──► runAction (lấy userId từ session) ──► service
  └─ /api/auth, /api/covers, /api/book-files, /api/export
```

| Thư mục | Trách nhiệm |
|---|---|
| `src/app` | Route, trang, loading/error |
| `src/features/<x>` | `service.ts` nghiệp vụ và truy vấn, `schema.ts` Zod, `actions.ts` server action, còn lại là giao diện |
| `src/components` | Giao diện dùng chung |
| `src/lib` | Session, xử lý lỗi, ngày tháng, khoảng trang, tìm kiếm |
| `src/db`, `drizzle` | Schema và migration |

## Phân quyền

1. `userId` chỉ đến từ session được kiểm tra ở server (`requireUser`). Không có action nào nhận `userId` từ client.
2. Mọi hàm service nhận `userId` ở tham số đầu và lọc theo nó.
3. Id do client gửi để liên kết (sách, chủ đề, ghi chú) phải qua `assertOwned` trước khi ghi.
4. Bản ghi của người khác trả về "không tìm thấy", không tiết lộ là nó tồn tại.

Phiên đăng nhập kéo dài 7 ngày và được gia hạn mỗi ngày có sử dụng. Trang không được ghi cookie khi render, nên việc gia hạn do `KeepSignedIn` gọi route của Better Auth. Hết phiên khi bấm lưu thì `runAction` trả lỗi chứ không chuyển trang, để nội dung đang gõ còn nguyên. Đổi hoặc đặt lại mật khẩu thì mọi link đặt lại đã gửi hết hiệu lực.

Phân quyền nằm ở tầng ứng dụng, không dùng Row Level Security. Nếu sau này cho client truy cập thẳng database thì phải bổ sung RLS.

## Đọc PDF

- File được cắt thành các phần 2 MB. Trình duyệt gửi từng phần, server chỉ thay file cũ khi file mới đã đủ và đúng là PDF, nên tải lên bị ngắt không làm mất file đang có.
- Nội dung PDF nằm ở Object Storage chuẩn S3 (`src/lib/object-store.ts`) khi có các biến `S3_*`, không có thì nằm trong database. `book_files.storage` ghi nơi lưu của từng file, nên hai loại dùng song song được. Bucket riêng tư: mọi lần đọc, ghi đều qua server và được kiểm tra quyền.
- Xóa file ở Object Storage: trigger trên `book_files` ghi vào `file_deletions`, kể cả khi xóa theo sách hoặc tài khoản; server dọn object sau khi trả lời người dùng, lỗi thì thử lại ở lần tải lên hoặc xóa sau.
- Mỗi tài khoản có tối đa `PDF_QUOTA_MB` MB PDF (mặc định 1024), tính cả lần tải lên chưa xong. Lần tải dở quá 24 giờ được dọn khi người dùng tải file tiếp theo.
- Ghi và kiểm tra PDF giữ kết nối database trong lúc chờ Object Storage, nên mỗi tiến trình chỉ chạy ba việc như vậy cùng lúc, chừa kết nối cho người khác (`src/lib/limit.ts`).
- Khi đọc, pdf.js chỉ lấy những phần cần cho trang đang xem. Mỗi file có id riêng và không đổi nội dung, nên trình duyệt được giữ lại các phần đã tải.
- `scripts/copy-pdf-assets.mjs` chép worker, font và bộ giải mã ảnh của pdf.js vào `public/pdfjs` trước `dev` và `build`. Dùng bản `legacy` để chạy được trên trình duyệt cũ hơn.
- `flip-engine.ts` vẽ trang và chạy hiệu ứng lật; React chỉ quản lý thanh công cụ.
- Trình đọc đo thời gian đọc. Đồng hồ dừng khi tab bị ẩn, khi máy ngủ hoặc sau 5 phút không thao tác (5 phút đó vẫn được tính). Thời gian chưa lưu nằm trong `localStorage` theo từng file (thay file thì chuyển sang file mới), và chỉ vào thống kê, mục tiêu khi người dùng lưu phiên đọc.
- Trên mỗi trang có một lớp chữ trong suốt của pdf.js (`renderText`) để bôi đen. Đoạn được bôi đen điền vào khung Trích dẫn (`quote-panel.tsx`), chỉ lưu khi người dùng bấm lưu. Khi khung đang có suy nghĩ hoặc nội dung tự gõ thì hỏi trước khi thay. Trang scan không có lớp này. Kéo chuột trên trang có chữ là bôi đen, không lật trang.
- Lưu phiên đọc xong thì trình đọc đóng và về trang sách. Nút Ghi phiên đọc chỉ hiện ở sách không có PDF. Phiên cũ sửa và xóa ở lịch sử đọc.
- `book_files.last_page` chỉ để đọc tiếp và được giữ lại khi thay file, tối đa bằng số trang của file mới. Tiến độ vẫn chỉ đến từ phiên đọc.
- Thêm PDF cho sách chưa có tổng số trang thì lấy số trang của PDF; số đã có không bị ghi đè, và bỏ qua nếu PDF ít trang hơn phần đã ghi nhận. Nếu nhờ đó sách đủ trang thì sách hoàn thành.
- PDF mở được thì sách Muốn đọc chuyển sang Đang đọc; các trạng thái khác giữ nguyên.

## Lịch đọc và nhắc nhở

- `reading_schedules` giữ một lịch cho mỗi người dùng: giờ đọc, các ngày trong tuần, bật/tắt. `schedule-reminder.ts` quyết định có nhắc hay không; đã có phiên đọc hôm nay thì không nhắc.
- **Lỡ buổi:** ngày gần nhất trong lịch trước hôm nay mà từ đó tới nay chưa có phiên đọc nào. Chỉ tính từ `starts_on`; đổi giờ, đổi ngày hoặc bật lại lịch thì `starts_on` về hôm nay.
- Thanh nhắc nằm trong khung trang đã đăng nhập, không hiện trong trình đọc PDF. Trình duyệt tự xem giờ, nên lời nhắc và thông báo trình duyệt chỉ có khi BookNest đang mở. Việc đã ẩn hoặc đã thông báo được nhớ trong `localStorage`.

## Tính năng đang ẩn

Nhật ký đọc đã bỏ; Chủ đề & Thẻ và Kết nối tri thức tạm bỏ. Bảng dữ liệu, `features/taxonomy`, `features/links` và phần xuất dữ liệu vẫn giữ. Form sách, ghi chú và trích dẫn không gửi `topicIds`, `tags`; service hiểu là giữ nguyên, còn gửi mảng rỗng là xóa hết.

## Quy tắc tính toán

- **Trang đã đọc:** hợp các khoảng trang của từng sách. Đọc 1–10 rồi 5–15 là 15 trang. Giá trị lưu ở `books.pages_read`, được tính lại trong cùng transaction với phiên đọc, có khóa dòng sách.
- **Trang theo ngày/tháng:** trang được tính vào ngày đầu tiên nó được đọc. Đọc lại không cộng thêm, nên tổng các ngày luôn bằng tổng chung.
- **Phần trăm:** trang đã đọc chia tổng trang; sách đã hoàn thành luôn là 100%; thiếu tổng trang thì không hiện phần trăm.
- **Hoàn thành sách:** đọc đủ trang thì sách tự chuyển sang Đã hoàn thành; sửa hoặc xóa phiên làm thiếu trang thì sách mở lại. Sách được đánh dấu hoàn thành bằng tay không bị ảnh hưởng; nhận biết bằng ngày hoàn thành không trùng ngày của phiên đọc nào.
- **"Hôm nay":** theo múi giờ trong cài đặt, mặc định Asia/Ho_Chi_Minh. Tuần bắt đầu từ thứ Hai.

## Lý do chọn

| Lựa chọn | Lý do |
|---|---|
| Next.js một khối | Một dự án, một lần deploy, không cần API riêng cho v1.0 |
| PostgreSQL qua Drizzle | Ràng buộc và khóa ngoại thật; chuyển được giữa Neon, Supabase hoặc máy chủ riêng |
| PGlite khi phát triển và test | Cùng SQL với PostgreSQL mà không phải cài đặt |
| Better Auth | Tài khoản nằm trong database của dự án, không phụ thuộc nhà cung cấp |
| Ảnh bìa trong database | Ảnh được nén nhỏ, dùng chung phân quyền và sao lưu; không cần thêm dịch vụ lưu trữ |
| PDF chia phần, ở Object Storage hoặc database | Object Storage có nhiều chỗ hơn và database không phình; chế độ database chạy được ngay khi phát triển và test; mỗi phần nằm dưới giới hạn request của Vercel |
| Cột `search_text` + `LIKE` | Tìm tiếng Việt không dấu, không cần extension |

## Giới hạn đã biết

- `LIKE '%từ%'` quét dữ liệu của một người dùng. Đủ nhanh cho kho cá nhân; nếu một tài khoản có hàng chục nghìn ghi chú thì nên thêm `pg_trgm`.
- Tìm kiếm khớp chuỗi con, không xếp hạng theo mức độ liên quan.
- PDF tối đa 50 MB mỗi file. Hạn mức tính theo tài khoản; app không theo dõi tổng dung lượng và băng thông của gói dịch vụ.
- Không nhắc được khi đã đóng app. Trên Android chỉ có lời nhắc trong app. Đang đọc mà chưa lưu phiên thì tab khác vẫn có thể nhắc.
- Email chưa được xác minh khi đăng ký.
