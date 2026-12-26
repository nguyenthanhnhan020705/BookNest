# Cơ sở dữ liệu

Nguồn chuẩn: `src/db/schema.ts` và `src/db/auth-schema.ts`. Sơ đồ quan hệ: [erd.md](erd.md).

| Bảng | Nội dung | Ràng buộc đáng chú ý |
|---|---|---|
| `user`, `session`, `account`, `verification`, `rate_limit` | Better Auth quản lý; `user` đóng vai trò `profiles` | Email duy nhất; mật khẩu lưu dạng hash |
| `user_settings` | Múi giờ, giao diện, mục tiêu gợi ý | Một dòng mỗi người dùng |
| `books` | Sách | Tên không trống; tổng trang > 0; `pages_read` ≤ tổng trang; đánh giá 1–5; ngày hoàn thành ≥ ngày bắt đầu |
| `book_covers` | Ảnh bìa WebP đã nén | Một ảnh mỗi sách |
| `book_files` | Thông tin file PDF và trang đang đọc | Mỗi sách một file hoàn tất (`completed_at` khác null); `last_page` nằm trong số trang; `storage` là `database` hoặc `object` |
| `book_file_chunks` | Nội dung PDF lưu trong database, mỗi phần 2 MB | Khóa chính (`file_id`, `index`) |
| `file_deletions` | File đã xóa còn object cần dọn ở Object Storage | Do trigger trên `book_files` ghi; không có khóa ngoại |
| `reading_sessions` | Phiên đọc | Trang bắt đầu ≥ 1, trang kết thúc ≥ trang bắt đầu; 1–1440 phút |
| `reading_goals` | Mục tiêu | Giá trị > 0; ngày kết thúc ≥ ngày bắt đầu |
| `reading_schedules` | Lịch đọc | Một dòng mỗi người dùng; giờ dạng HH:MM; 1–7 ngày, thứ Hai là 1 |
| `reading_journals` | Nhật ký (giao diện đã bỏ, giữ dữ liệu cũ) | Sách không bắt buộc |
| `knowledge_notes` | Ghi chú | Sách không bắt buộc; mức quan trọng 1–3 |
| `highlights` | Trích dẫn (`quote`) và suy nghĩ riêng (`comment`) | Trang > 0 |
| `topics`, `tags` | Phân loại | Tên chuẩn hóa là duy nhất theo người dùng |
| `book_topics`, `note_topics`, `note_tags`, `highlight_tags` | Quan hệ nhiều-nhiều | Khóa chính kép |
| `note_links` | Liên kết không hướng | `note_a_id < note_b_id` và cặp là duy nhất, nên không thể trùng hay tự liên kết |

## Chính sách xóa

| Xóa | Bị xóa theo | Được giữ |
|---|---|---|
| Sách | Phiên đọc, ảnh bìa, file PDF, gán chủ đề | Nhật ký, ghi chú, trích dẫn (gỡ liên kết sách) |
| Ghi chú | Liên kết, gán thẻ và chủ đề | Ghi chú ở đầu kia, thẻ, chủ đề |
| Chủ đề, thẻ | Việc gán | Mọi nội dung |
| Tài khoản (thao tác trực tiếp trên database) | Toàn bộ dữ liệu của tài khoản | |

## Thay đổi schema

1. Sửa `src/db/schema.ts`.
2. `npm run db:generate -- --name mo_ta`, đọc lại file SQL trong `drizzle/`.
3. `npm run db:migrate`. Không sửa migration đã chạy ở production.
