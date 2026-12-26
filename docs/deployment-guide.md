# Hướng dẫn triển khai

Ví dụ dùng Vercel và Neon. Mọi nơi chạy được Node.js 22.13+ và PostgreSQL 15+ đều dùng được. Hãy tự kiểm tra hạn mức miễn phí hiện tại của từng dịch vụ trước khi chọn.

## 1. Database

1. Tạo project PostgreSQL (Neon hoặc Supabase), chọn vùng gần Việt Nam, ví dụ Singapore.
2. Lấy hai chuỗi kết nối: **pooled** cho ứng dụng và **direct** cho migration.
3. Chạy migration từ máy của bạn (PowerShell):

```powershell
$env:DATABASE_URL="<chuỗi direct>"; npm run db:migrate; Remove-Item Env:DATABASE_URL
```

Nếu dùng Supabase, hãy tắt Data API hoặc không cấp quyền schema `public` cho `anon` và `authenticated`: BookNest phân quyền ở server và không bật Row Level Security.

## 2. Nơi lưu PDF

Nên dùng Object Storage để PDF không chiếm dung lượng database. Bỏ qua bước này thì PDF nằm trong database.

Với Neon (project phải ở vùng có Object Storage, ví dụ Singapore):

1. Trên đúng branch mà `DATABASE_URL` đang dùng, tạo một bucket **riêng tư** và một khóa truy cập có quyền `storage:read`, `storage:write`. Khóa bí mật chỉ hiện một lần.
2. Điền `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` ở bước 4. Thiếu một biến thì tính năng PDF báo lỗi.

**Chỉ đặt các giá trị này cho Production.** Bản xem trước (Preview) hoặc máy phát triển dùng bản sao của database thì phải có bucket riêng hoặc để trống cả năm biến. Nếu dùng chung bucket, xóa sách ở bản sao sẽ xóa luôn PDF thật.

Dịch vụ chuẩn S3 khác như Cloudflare R2 dùng cùng các biến này. Đổi dịch vụ thì phải chép các object sang trước, giữ nguyên tên.

**Theo dõi băng thông:** ở gói miễn phí của Neon, database và Object Storage dùng chung hạn mức tải ra mỗi tháng (5 GB khi kiểm tra ngày 26/12/2026). Vượt mức thì Neon tạm ngưng và cả app ngừng chạy.

## 3. Email

Đặt lại mật khẩu cần SMTP. Tạo tài khoản ở một dịch vụ email, xác minh tên miền gửi và lấy thông tin SMTP. Thiếu bước này, website vẫn chạy nhưng email đặt lại mật khẩu không được gửi, và server ghi lỗi vào log.

## 4. Ứng dụng

1. Đẩy repository lên GitHub, để chế độ riêng tư nếu muốn.
2. Trong Vercel, chọn **Add New → Project** và import repository. Giữ nguyên lệnh build mặc định.
3. Thêm biến môi trường cho Production:

| Biến | Giá trị |
|---|---|
| `DATABASE_URL` | Chuỗi pooled |
| `BETTER_AUTH_SECRET` | Chuỗi ngẫu nhiên, xem lệnh trong `.env.example` |
| `BETTER_AUTH_URL` | URL công khai, ví dụ `https://booknest.example.com` |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `MAIL_FROM` | Từ bước 3 |
| `S3_*` | Từ bước 2 |
| `PDF_QUOTA_MB` | Dung lượng PDF tối đa mỗi tài khoản, mặc định 1024 MB |

4. Deploy. Nếu đổi tên miền, sửa `BETTER_AUTH_URL` rồi deploy lại; sai giá trị này sẽ làm đăng nhập bị từ chối.

Đổi `BETTER_AUTH_SECRET` sẽ đăng xuất mọi người dùng.

## 5. Kiểm tra sau khi triển khai

- [ ] Mở `/dashboard` khi chưa đăng nhập: bị chuyển về trang đăng nhập
- [ ] Đăng ký, đăng xuất, đăng nhập lại
- [ ] Quên mật khẩu: nhận được email, đổi được mật khẩu
- [ ] Thêm sách có ảnh bìa, thêm phiên đọc, tải lại trang vẫn còn
- [ ] Tải một file PDF lên, lật vài trang, tải lại vẫn đúng trang
- [ ] Nếu dùng Object Storage: PDF vừa tải có trong bucket; xóa file PDF đó thì object biến mất và bảng `file_deletions` trống. Nếu object vẫn còn, xem log của server
- [ ] Tạo hai ghi chú, liên kết, tìm không dấu
- [ ] Tài khoản thứ hai không thấy dữ liệu của tài khoản đầu
- [ ] Tải gói sao lưu JSON

## Phiên bản mới và sao lưu

Chạy migration trước, deploy sau. Bật sao lưu tự động của nhà cung cấp database, hoặc dùng `pg_dump` định kỳ. Gói sao lưu trong phần Cài đặt không chứa ảnh bìa, file PDF và chưa có chức năng nhập lại.

### Chuyển PDF cũ sang Object Storage

1. Sao lưu database, chạy migration, deploy bản mới có các biến `S3_*`, rồi thử tải lên, đọc và xóa một PDF.
2. Đặt `DATABASE_URL` và các biến `S3_*` của production trong terminal, chạy `npm run files:migrate`. Mỗi file được kiểm tra đủ trước khi xóa bản trong database; bị ngắt hoặc có file lỗi thì chạy lại ngay cho tới khi báo `0 failed`. Chạy lúc ít người dùng, và không chạy hai lệnh cùng lúc: file đang chép bị khóa tới khi xong.
3. Dung lượng database có thể chưa giảm ngay. Muốn thu hồi, chạy `VACUUM FULL book_file_chunks;` lúc không ai dùng app, vì lệnh này khóa bảng.

`pg_dump` không chứa PDF nằm ở Object Storage. Không bỏ các biến `S3_*` khi còn file ở đó: những file này sẽ không mở được. Khi đã có PDF ở Object Storage, đừng quay lại phiên bản app trước thay đổi này. Khôi phục database về thời điểm cũ có thể khiến một số PDF phải tải lên lại.
