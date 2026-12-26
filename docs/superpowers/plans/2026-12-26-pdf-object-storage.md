# Chuyển PDF sang Object Storage — Kế hoạch

**Mục tiêu:** nội dung PDF nằm ở Object Storage chuẩn S3 khi có cấu hình, và ở database khi không có.
**Spec:** `docs/superpowers/specs/2026-12-26-pdf-object-storage-design.md` (đã duyệt 26/12/2026).
**Cách chạy:** trưởng nhóm làm phần 0 và phần 4; phần 1–3 chạy song song, mỗi phần một worktree. Agent không commit.

## Ràng buộc chung

- Mỗi object: `book-files/<fileId>/<index>`, tối đa 2 MB (`CHUNK_BYTES`).
- `userId` ở tham số đầu của service. Bản ghi của người khác trả về "không tìm thấy".
- Lỗi cho người dùng bằng tiếng Việt; code và comment bằng tiếng Anh.
- Không có biến `S3_*` nào thì chạy như cũ; có một phần thì báo lỗi.

## Phần 0: Nền dùng chung (trưởng nhóm)

- [x] `src/db/schema.ts`: `book_files.storage`, bảng `file_deletions (file_id, size, created_at)`. Lưu `size` thay cho số phần, vì số phần tính được từ `chunkCount(size)`.
- [x] `drizzle/0003_object_storage.sql`: thêm trigger sau khi xóa `book_files` loại `object`.
- [x] `src/lib/object-store.ts`: kiểu `ObjectStore`, `getObjectStore()`, `setObjectStoreForTests()`.
- [x] `tests/memory-store.ts`: kho giả, giả lập lỗi được.

## Phần 1: Kết nối S3

File: `src/lib/s3-store.ts`, `tests/s3-store.test.ts`.

- [x] `createS3Store(config: S3Config): ObjectStore` và `readS3Config(env): S3Config | null`.
- [x] Test với một HTTP server giả trên cổng ngẫu nhiên: địa chỉ path-style, đọc theo Range, object không tồn tại trả `null`, liệt kê nhiều trang, xóa có lỗi từng phần phải báo lỗi, cấu hình thiếu.

## Phần 2: Tải lên, đọc, dọn, hạn mức

File: `src/features/reader/{service,actions,file-deletions,quota}.ts`, `src/features/books/actions.ts`, `tests/book-files-object.test.ts`, `tests/pdf-quota.test.ts`.

- [x] Ghi và đọc theo `book_files.storage`; file mới là `object` khi có kho.
- [x] `purgeDeletedFiles(): Promise<void>`, gọi bằng `after()` trong action sau khi bắt đầu/hoàn tất tải lên, xóa file, xóa sách.
- [x] Dọn lần tải dở quá 24 giờ của người dùng; hạn mức `PDF_QUOTA_MB`, mặc định 1024.

## Phần 3: Chuyển PDF cũ

File: `src/features/reader/move-files.ts`, `scripts/migrate-files.ts`, `tests/move-files.test.ts`.

- [x] `moveFilesToObjectStore(store, onMoved?): Promise<{ moved: number; failed: number }>`; một file lỗi không chặn file khác; chạy lại được.

## Phần 4: Gộp (trưởng nhóm)

- [x] `package.json` (`files:migrate`), `.env.example`, tài liệu, `CHANGELOG`, `STATUS`, `DECISIONS`.
- [x] Đọc diff, chạy lint, typecheck, test, build, E2E; một agent mới review toàn bộ.
- [ ] Chưa kiểm tra được trên bucket Neon thật nếu chưa có tài khoản; ghi rõ trong `STATUS`.

## Điểm cần soi khi review

- Hai lần tải lên cùng lúc vượt hạn mức.
- Kho lưu file lỗi giữa chừng: file cũ vẫn mở được.
- Xóa sách khi kho đang lỗi: sách vẫn xóa được, object được dọn sau.
- Bỏ cấu hình S3 khi còn file loại `object`: báo lỗi, không trả dữ liệu rỗng.
- Lệnh chuyển dữ liệu chạy cùng lúc người dùng thay hoặc xóa file.
