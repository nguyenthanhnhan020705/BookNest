# Chuyển nội dung PDF sang Neon Object Storage — Thiết kế

Trạng thái: đã duyệt 26/12/2026. Quy mô: thay đổi vừa, có đổi database và thêm một thư viện.

## Mục đích

PDF đang nằm trong PostgreSQL nên gói miễn phí nhanh đầy. Chuyển nội dung PDF ra nơi lưu file để có thêm chỗ và để database chỉ chứa dữ liệu sách. App dùng cho một nhóm nhỏ.

## Phạm vi

**Có:** lưu, đọc, xóa PDF trên Object Storage; chuyển PDF cũ; hạn mức mỗi tài khoản.

**Không có:** chuyển ảnh bìa (đã nén nhỏ), trình duyệt tải thẳng lên nơi lưu file, đổi giao diện trình đọc.

**Không được xảy ra**
- Mất PDF đang có vì tải lên, thay file hoặc chuyển dữ liệu bị ngắt giữa chừng.
- Người khác mở được PDF không phải của mình.
- Phát triển và chạy test phải có tài khoản dịch vụ ngoài.

## Các hướng đã cân nhắc

- **A. Neon Object Storage, đi qua server (chủ dự án chọn hướng nhóm nhỏ ngày 26/12/2026).** 5 GB miễn phí mỗi project, chung tài khoản với database, có vùng Singapore. Đổi lại, băng thông chỉ có 5 GB/tháng.
- **B. Cloudflare R2.** 10 GB, không tính phí băng thông, nhưng thêm một tài khoản. Hợp hơn khi có nhiều người dùng. Cùng chuẩn S3 nên chuyển sang sau được.
- **C. Trình duyệt tải thẳng bằng link ký tạm.** Giảm tải cho server, nhưng phải thêm CORS, link hết hạn và làm lại phần kiểm tra file. Chưa cần với nhóm nhỏ.

## Cách hoạt động

- Trình duyệt vẫn gửi và nhận từng phần 2 MB qua `/api/book-files`. Server kiểm tra session và chủ sở hữu rồi mới đọc hoặc ghi. Bucket để riêng tư.
- Mỗi phần là một object: `book-files/<fileId>/<index>`.
- Có đủ cấu hình S3 thì file mới vào Object Storage; không có biến nào thì lưu trong database như hiện nay (PGlite khi phát triển và test). Cấu hình thiếu một phần thì báo lỗi rõ ràng, không âm thầm lưu vào database.
- Hoàn tất tải lên: liệt kê các object để kiểm tra đủ số phần và đúng kích thước từng phần, đọc 1024 byte đầu để kiểm tra là PDF, rồi mới thay file cũ.

## Dữ liệu

- `book_files` thêm cột `storage`: `database` (mặc định, đúng với các file đang có) hoặc `object`. Khi đọc thì theo cột này, nên hai loại chạy song song được.
- Bảng mới `file_deletions`: id file và kích thước (để tính số phần) cần xóa khỏi Object Storage. Không có khóa ngoại, vì file gốc đã bị xóa.
- `book_file_chunks` giữ lại cho chế độ lưu trong database.

## Dọn file

- Trigger trong database ghi vào `file_deletions` mỗi khi một dòng `book_files` loại `object` bị xóa. Nhờ vậy, xóa sách, thay file, xóa file hay xóa tài khoản đều không bị sót.
- Sau khi xóa hoặc thay file, server xóa các object tương ứng. Lỗi thì dòng vẫn còn và được thử lại ở lần tải lên hoặc xóa sau; không cần tác vụ định kỳ. Người dùng không phải chờ và không thấy lỗi này.
- Khi bắt đầu tải lên, dọn thêm các lần tải dở quá 24 giờ của chính người dùng đó.

## Hạn mức

Mặc định 1 GB PDF mỗi tài khoản, đổi được bằng `PDF_QUOTA_MB`. Khi thay file thì không tính file cũ của sách đó. Vượt mức thì báo: "Bạn đã dùng hết dung lượng PDF. Hãy xóa bớt file rồi thử lại."

## Cấu hình và thư viện

- `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`. Đặt tên riêng thay vì `AWS_*` để không đụng biến mà nơi hosting có thể dùng sẵn.
- `@aws-sdk/client-s3`, chỉ dùng ở server, với `forcePathStyle: true` và `requestChecksumCalculation: "WHEN_REQUIRED"` theo tài liệu Neon.
- Khóa truy cập của Neon chỉ có hiệu lực trên branch tạo ra nó và các branch con. Database và bucket phải thuộc cùng branch.

## Chuyển PDF cũ

Lệnh `npm run files:migrate`, chạy tay sau khi deploy. Với từng file đã hoàn tất: chép các phần, kiểm tra đủ và đúng kích thước, rồi trong một transaction đổi `storage` sang `object` và xóa các phần trong database. Chạy lại được nếu bị ngắt.

Xóa xong, PostgreSQL dùng lại được chỗ trống nhưng dung lượng báo cáo có thể chưa giảm cho tới khi chạy `VACUUM FULL`. Lệnh này khóa bảng, nên chạy tay lúc không ai dùng.

## Rủi ro

- **Băng thông 5 GB/tháng dùng chung** cho database và Object Storage. Vượt mức thì Neon tạm ngưng, cả app ngừng chạy tới kỳ sau hoặc khi nâng gói. Trình duyệt giữ lại phần đã tải nên đọc lại không tốn thêm. Theo dõi trên Neon; gần chạm mức thì chuyển sang R2.
- Tài liệu Neon không nói rõ: điều gì xảy ra khi đầy 5 GB file, và file đã xóa có còn tính dung lượng một thời gian hay không. Kiểm tra trên bucket thật.
- `pg_dump` sẽ không còn chứa PDF. Người dùng nên giữ bản gốc.
- Khôi phục database về thời điểm cũ có thể trỏ tới object đã bị xóa; khi đó phải tải PDF lên lại.

## Chạm vào code

`src/db/schema.ts` và một migration; `src/features/reader/service.ts` và một file mới cho nơi lưu; `src/features/books/service.ts` (dọn sau khi xóa sách); script chuyển dữ liệu; `.env.example`; tài liệu kiến trúc, database và triển khai. Phần giao diện đọc và tải lên không đổi.

## Kiểm thử

- Test hiện có vẫn đạt ở chế độ database.
- Chế độ Object Storage dùng kho giả trong bộ nhớ: tải lên, đọc, thay file, thiếu phần, sai kích thước, không phải PDF, người khác không đọc được.
- Xóa sách và xóa tài khoản đều dọn object; xóa lỗi thì lần sau thử lại.
- Chuyển dữ liệu bị ngắt rồi chạy lại không mất file.
- Hạn mức: vừa đủ, vượt, thay file.
- Thử tay trên bucket Neon thật trước khi chuyển PDF cũ.
