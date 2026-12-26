# Quy trình deploy cho AI

Các bước thao tác đã chạy thật ngày 26/12/2026 (Vercel gói Hobby + Neon). Giải thích từng dịch vụ và biến môi trường: `docs/deployment-guide.md`. Không ghi khóa, mật khẩu hay email vào file này.

## Hiện trạng

| Mục | Giá trị |
|---|---|
| Địa chỉ | https://book-nest-rouge.vercel.app |
| Project Vercel | `book-nest`, nối với nhánh `main` trên GitHub |
| Vùng chạy | Singapore (`sin1`), cùng vùng với Neon (`ap-southeast-1`) |
| Biến môi trường | 8 biến, chỉ cho Production: `DATABASE_URL`, `S3_*` (5 biến), `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` |
| Chưa có | SMTP, nên chưa gửi được email đặt lại mật khẩu |

**Máy phát triển và production đang dùng chung database và bucket.** Xóa dữ liệu khi chạy thử trên máy là xóa thật.

## Ai làm việc gì

| AI làm | Chủ dự án làm |
|---|---|
| Kiểm tra code, migration, gom biến vào clipboard | Dán khóa, mật khẩu vào Vercel |
| Cấu hình Vercel không chứa bí mật: vùng chạy, `BETTER_AUTH_URL` | Đăng nhập, nhập mã xác minh gửi qua email |
| Deploy, Redeploy khi được yêu cầu, kiểm tra trang thật | Cấp quyền GitHub cho Vercel |

- Chủ dự án đã cho phép AI đọc `.env` để deploy (26/12/2026). Chỉ in **tên** biến, không in giá trị. Nếu lệnh bị cấu hình Claude chặn thì đưa lệnh cho chủ dự án tự chạy, không tìm cách khác.
- Commit, push và chạy migration trên database thật vẫn phải hỏi trước.

## A. Cập nhật phiên bản mới (thường dùng)

Vercel tự deploy khi `main` được push. Không cần mở trình duyệt.

1. Chạy `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, rồi E2E.
2. Có file mới trong `drizzle/` thì chạy migration **trước khi push**: `npm run db:migrate`. Lệnh tự đọc `.env`. Chỉ thấy `Migrations applied.` thì chưa chắc đã đúng nơi: `DATABASE_URL` trống thì lệnh chạy trên PGlite.
3. Có biến môi trường mới thì thêm vào Vercel trước khi push.
4. Push `main`. Vercel báo kết quả lên GitHub; đợi tới khi `state` là `success`, rồi chạy phần D:

   ```bash
   curl -s "https://api.github.com/repos/$(git remote get-url origin | sed -E 's#.*github.com[:/]##; s#\.git$##')/commits/$(git rev-parse HEAD)/status" | grep -m1 '"state"'
   ```

Lỗi sau khi deploy: Vercel → **Overview → Instant Rollback**. Rollback không hoàn tác migration.

## B. Tạo project mới từ đầu

1. **Trình duyệt:** AI cần công cụ Claude in Chrome. Bật `/chrome` giữa phiên có thể không đủ; mở lại bằng `claude --chrome --continue`. Đợi các lệnh chạy nền xong trước khi mở lại.
2. **GitHub:** mở `vercel.com/new`. Chưa thấy repo thì chủ dự án bấm **GitHub** và cấp quyền, chọn **Only select repositories**.
3. **Import** repo, giữ nguyên lệnh build. Mở **Environment Variables**, để một dòng trống. Không điền sẵn tên biến.
4. **Gom biến** bằng PowerShell ở thư mục dự án. Thay `<ten-project>`:

   ```powershell
   $b = New-Object byte[] 32; [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b)
   $v = @(Get-Content .env | Where-Object { $_ -match '^(DATABASE_URL|S3_\w+)=.' }) -replace '@(ep-[a-z0-9-]+?)(-pooler)?\.', '@$1-pooler.'
   $v += "BETTER_AUTH_SECRET=" + [Convert]::ToBase64String($b)
   $v += "BETTER_AUTH_URL=https://<ten-project>.vercel.app"
   $v | Set-Clipboard; "Copied $($v.Count) variables"; $v | ForEach-Object { ($_ -split '=', 2)[0] }
   ```

   Phải đủ 8 biến. Lệnh đổi chuỗi Neon sang dạng pooled và tạo khóa đăng nhập **mới**; chỉ dùng khi tạo project, vì đổi khóa sẽ đăng xuất mọi người.
5. **Chủ dự án** bấm vào ô **Key**, nhấn `Ctrl + V`, rồi copy chữ khác để xóa clipboard.
6. **AI** đổi từng dòng từ "Production and Preview" sang **Production**: dòng dán vào luôn trở về mặc định. Chỉ xem bằng ảnh chụp màn hình, không đọc nội dung trang, vì có thể lộ giá trị.
7. Bấm **Create Project**, rồi **Deploy**. Vercel có thể đòi mã xác minh qua email: chủ dự án nhập.
8. Làm phần C.

## C. Sau lần deploy đầu

Làm cả hai rồi mới Redeploy một lần.

1. **`BETTER_AUTH_URL`:** xem địa chỉ thật ở **Overview → Domains**; Vercel thêm hậu tố nếu tên đã có người dùng. Sửa ở **Environment Variables → ⋯ → Edit**, có `https://`, không có `/` ở cuối.
2. **Vùng chạy:** **Settings → Functions → Function Region**, mặc định là `iad1` (Mỹ). Chọn `sin1`, **bỏ chọn `iad1`** vì gói Hobby chỉ cho một vùng, rồi **Save**.
3. Bấm **Redeploy**, chọn Production. Thay đổi cấu hình chỉ có hiệu lực ở bản deploy mới.

## D. Kiểm tra trang thật

Không tạo dữ liệu. Chạy bằng Git Bash:

```bash
B=https://book-nest-rouge.vercel.app
curl -s -m 30 -o /dev/null -w "login %{http_code}\n" $B/login
curl -s -m 30 -o /dev/null -w "dashboard %{http_code} %{redirect_url}\n" $B/dashboard
curl -s -m 30 -o /dev/null -w "pdf worker %{http_code}\n" $B/pdfjs/pdf.worker.min.mjs
curl -s -m 30 -D - -w "\nsign-in %{http_code} %{time_total}s\n" -H "Content-Type: application/json" -H "Origin: $B" \
  -d '{"email":"nobody@example.invalid","password":"not-a-real-password"}' $B/api/auth/sign-in/email | grep -iE "x-vercel-id|message|sign-in"
```

| Kết quả đúng | Nếu sai |
|---|---|
| `login 200`, `pdf worker 200` | Xem log build |
| `dashboard 307` về `/login` | Lỗi phân quyền: dừng, rollback |
| `sign-in 401`, `INVALID_EMAIL_OR_PASSWORD` (đã truy vấn được database) | `403 INVALID_ORIGIN`: sai `BETTER_AUTH_URL` hoặc chưa Redeploy. `500`: xem **Logs**, thường do `DATABASE_URL` hoặc thiếu migration |
| `X-Vercel-Id` có `sin1::sin1` | Phần thứ hai là vùng chạy server; `iad1` thì làm lại C.2 |

Các lệnh này **không** kiểm tra bucket. Chủ dự án cần đăng nhập, tải lên một PDF, đọc vài trang và lưu phiên đọc.

## Lưu ý khi chạy kiểm tra

- `.env` trên máy trỏ tới database và bucket thật: `npm run dev` và `npm start` dùng dữ liệu thật. Chạy thử thì đặt `DATABASE_URL` và cả năm biến `S3_*` trong lệnh; biến đã đặt, kể cả rỗng, được ưu tiên hơn `.env`. Vitest và Playwright đã tự tách.
- Lỗi chỉ có ở bản thật (nhiều kết nối, giờ UTC) không lộ ra trên PGlite. Trước thay đổi lớn, chạy thêm test trên PostgreSQL thật: tạo cụm tạm bằng `initdb` ở cổng riêng, đặt `TZ=UTC`, `E2E_DATABASE_URL` và `E2E_S3_ENDPOINT` (server S3 giả).
- E2E có thể hết giờ chờ khi máy nặng: chạy lại riêng bằng `--last-failed --workers=1`. Test hỏng ở cả hai lần, hoặc ở cả hai cấu hình, là lỗi thật.
- Chạy song song thì mỗi phần cần `E2E_PORT`, `E2E_DATABASE_URL` và `--output` riêng.
