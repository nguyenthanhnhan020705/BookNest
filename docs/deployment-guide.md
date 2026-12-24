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

## 2. Email

Đặt lại mật khẩu cần SMTP. Tạo tài khoản ở một dịch vụ email, xác minh tên miền gửi và lấy thông tin SMTP. Thiếu bước này, website vẫn chạy nhưng email đặt lại mật khẩu không được gửi, và server ghi lỗi vào log.

## 3. Ứng dụng

1. Đẩy repository lên GitHub, để chế độ riêng tư nếu muốn.
2. Trong Vercel, chọn **Add New → Project** và import repository. Giữ nguyên lệnh build mặc định.
3. Thêm biến môi trường cho Production:

| Biến | Giá trị |
|---|---|
| `DATABASE_URL` | Chuỗi pooled |
| `BETTER_AUTH_SECRET` | Chuỗi ngẫu nhiên, xem lệnh trong `.env.example` |
| `BETTER_AUTH_URL` | URL công khai, ví dụ `https://booknest.example.com` |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `MAIL_FROM` | Từ bước 2 |

4. Deploy. Nếu đổi tên miền, sửa `BETTER_AUTH_URL` rồi deploy lại; sai giá trị này sẽ làm đăng nhập bị từ chối.

Đổi `BETTER_AUTH_SECRET` sẽ đăng xuất mọi người dùng.

## 4. Kiểm tra sau khi triển khai

- [ ] Mở `/dashboard` khi chưa đăng nhập: bị chuyển về trang đăng nhập
- [ ] Đăng ký, đăng xuất, đăng nhập lại
- [ ] Quên mật khẩu: nhận được email, đổi được mật khẩu
- [ ] Thêm sách có ảnh bìa, thêm phiên đọc, tải lại trang vẫn còn
- [ ] Tải một file PDF lên, lật vài trang, tải lại vẫn đúng trang
- [ ] Tạo hai ghi chú, liên kết, tìm không dấu
- [ ] Tài khoản thứ hai không thấy dữ liệu của tài khoản đầu
- [ ] Tải gói sao lưu JSON

## Phiên bản mới và sao lưu

Chạy migration trước, deploy sau. Bật sao lưu tự động của nhà cung cấp database, hoặc dùng `pg_dump` định kỳ. Gói sao lưu trong phần Cài đặt không chứa ảnh bìa, file PDF và chưa có chức năng nhập lại.

File PDF nằm trong database, tối đa 50 MB mỗi file và chưa có giới hạn tổng. Hãy theo dõi dung lượng database, nhất là khi dùng gói miễn phí.
