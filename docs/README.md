# Bản đồ tài liệu

Cập nhật: 26/12/2026. Đọc file này thay vì mở lần lượt cả thư mục `docs/`.

## Danh mục

| File | Nguồn sự thật cho | Trạng thái |
|---|---|---|
| `BOOKNEST_PROJECT_SPEC.md` | Yêu cầu sản phẩm v1.0, tiêu chí nghiệm thu | Đã duyệt |
| `docs/superpowers/specs/2026-12-24-booknest-design.md` | Quyết định mà spec để mở | Đã duyệt |
| `docs/superpowers/specs/2026-12-24-pdf-reader-design.md` | Phạm vi và hành vi trình đọc PDF | Đã làm |
| `docs/superpowers/specs/2026-12-26-pdf-object-storage-design.md` | Chuyển nội dung PDF sang Object Storage | Đã duyệt |
| `docs/superpowers/plans/` | Kế hoạch đã thực hiện; chỉ để tra lại lịch sử | Lưu trữ |
| `docs/architecture.md` | Luồng xử lý, phân quyền, quy tắc tính toán, giới hạn | Hiện hành |
| `docs/database-schema.md`, `docs/erd.md` | Giải thích các bảng và quan hệ | Hiện hành |
| `docs/deployment-guide.md` | Triển khai production | Hiện hành |
| `docs/deploy-runbook.md` | Các bước AI thao tác khi deploy, trạng thái bản đang chạy | Hiện hành |
| `docs/testing-report.md` | Kết quả kiểm thử, trạng thái tính năng, lỗi đã biết | Hiện hành |
| `docs/CODEMAP.md` | Code nằm ở đâu | Hiện hành |
| `docs/STATUS.md` | Đang làm gì, tiếp theo, vướng mắc | Hiện hành |
| `docs/DECISIONS.md` | Lý do các lựa chọn | Chỉ ghi thêm |
| `CHANGELOG.md` | Lịch sử thay đổi | Hiện hành |

## Việc nào đọc gì

Đọc cột "Trước"; chỉ mở cột "Khi cần" nếu việc đòi hỏi.

| Việc | Trước | Khi cần |
|---|---|---|
| Tính năng mới | Mục liên quan trong spec (§6.x), `STATUS` | Thiết kế liên quan, dòng module trong `CODEMAP`, test hiện có |
| Sửa lỗi | Dòng module trong `CODEMAP`, code và test của module | Mục spec hoặc thiết kế mô tả hành vi đúng, lỗi đã biết trong `testing-report` |
| Tiến độ, thống kê, mục tiêu | `architecture` (Quy tắc tính toán, Lịch đọc và nhắc nhở) | `src/lib/intervals.ts`, `src/lib/dates.ts` |
| Trình đọc PDF | `architecture` (Đọc PDF) | Thiết kế trình đọc PDF |
| Database | `src/db/schema.ts`, `database-schema` | `erd` |
| Đăng nhập, phân quyền | `architecture` (Phân quyền) | Spec §6.1, §9 |
| Giao diện | Spec §4, `src/components/ui` | `src/app/globals.css` |
| Refactor | `CODEMAP`, `architecture` | `DECISIONS` (tìm theo chủ đề) |
| Triển khai | `deploy-runbook`, `STATUS` | `deployment-guide`, `CHANGELOG`, `testing-report` |

Tìm mục trong spec: `grep -n "^## " BOOKNEST_PROJECT_SPEC.md`.
