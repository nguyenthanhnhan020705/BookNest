# BookNest

Không gian đọc sách và tri thức cá nhân: quản lý sách, theo dõi tiến độ, đặt lịch đọc, lưu trích dẫn và xây kho ghi chú. Giao diện tiếng Việt, mỗi tài khoản chỉ thấy dữ liệu của mình.

## Tính năng

- Thêm sách nhanh với tên, trạng thái, thể loại và file PDF; bìa lấy tự động từ trang đầu
- Thư viện dạng kệ sách, ảnh bìa, năm trạng thái đọc, tìm kiếm, lọc và sắp xếp
- Tải PDF lên cho từng cuốn sách và đọc ngay trong app với hiệu ứng lật trang, nhớ trang đang đọc; mở từ Thư viện, Đang đọc hoặc trang của sách
- Phiên đọc được lưu khi kết thúc đọc PDF (sách không có PDF thì tự ghi), tự loại phần trang đọc trùng
- Sáu loại mục tiêu đọc theo ngày, tuần, tháng, năm
- Lịch đọc theo giờ và ngày trong tuần, nhắc khi đến giờ hoặc khi lỡ buổi trước (khi app đang mở)
- Ghi chú Markdown, có bản nháp tự lưu trên trình duyệt
- Bôi đen đoạn văn khi đọc PDF để lưu trích dẫn, tách riêng với suy nghĩ cá nhân
- Tìm kiếm toàn cục, gõ không dấu vẫn ra kết quả
- Tổng quan bằng số liệu thật; xuất CSV, JSON và gói sao lưu JSON

## Công nghệ

Next.js (App Router), TypeScript, Tailwind CSS, Drizzle ORM, PostgreSQL, Better Auth, Zod, Recharts, pdf.js, Vitest, Playwright.

## Chạy trên máy

Cần Node.js 22.13 trở lên.

```bash
npm install
npm run dev
```

Mở http://localhost:3000 và đăng ký tài khoản. Không cần cấu hình gì thêm: khi chưa có `DATABASE_URL`, app dùng PostgreSQL nhúng (PGlite), lưu tại `.data/pglite` và tự chạy migration.

- **Quên mật khẩu:** khi chưa cấu hình SMTP, liên kết đặt lại hiện trong terminal đang chạy `npm run dev`.
- **Một tiến trình một lúc:** dữ liệu nhúng chỉ mở được bởi một tiến trình. Hãy dừng dev server trước khi chạy `db:seed`.

### Dùng PostgreSQL riêng

Chép `.env.example` thành `.env`, điền `DATABASE_URL`, rồi:

```bash
npm run db:migrate
npm run dev
```

### Dữ liệu mẫu (chỉ để phát triển)

Đăng ký một tài khoản trống, dừng dev server, rồi chạy (PowerShell):

```powershell
$env:SEED_EMAIL="ban@example.com"; npm run db:seed
```

## Lệnh

| Lệnh | Việc |
|---|---|
| `npm run dev` | Chạy khi phát triển |
| `npm run build`, `npm start` | Build và chạy production |
| `npm run lint`, `npm run typecheck` | Kiểm tra mã nguồn |
| `npm test` | Unit và integration test trên PostgreSQL nhúng |
| `npm run test:e2e` | Test trên trình duyệt; cần chạy `npm run build` trước |
| `npm run db:generate` | Tạo migration sau khi sửa schema |
| `npm run db:migrate` | Áp dụng migration |
| `npm run files:migrate` | Chuyển PDF trong database sang Object Storage (cần các biến `S3_*`) |

E2E dùng Microsoft Edge trên Windows. Hệ điều hành khác: chạy `npx playwright install chromium` rồi đặt `E2E_CHANNEL=chromium`.

## Tài liệu

- [Kiến trúc](docs/architecture.md)
- [Cơ sở dữ liệu](docs/database-schema.md) và [ERD](docs/erd.md)
- [Hướng dẫn triển khai](docs/deployment-guide.md)
- [Báo cáo kiểm thử và trạng thái tính năng](docs/testing-report.md)
- [Đặc tả sản phẩm](BOOKNEST_PROJECT_SPEC.md)
