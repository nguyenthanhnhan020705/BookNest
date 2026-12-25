# Đồng hồ đo thời gian đọc — Thiết kế

Trạng thái: đã duyệt 25/12/2026. Quy mô: thay đổi nhỏ, không đổi database.

## Mục đích

Đo và hiện thời gian đọc thật trong trình đọc PDF, để mục tiêu "Số phút đọc mỗi ngày" không phụ thuộc vào số phút người dùng tự nhớ.

## Phạm vi

**Có:** đồng hồ trong trình đọc PDF, tiến độ mục tiêu phút hôm nay, lưu thời gian đo được thành phiên đọc.

**Không có:** đồng hồ cho sách giấy, nhắc nhở hay thông báo, sửa danh sách mục tiêu ở trang Tổng quan.

**Không được xảy ra**
- Tiến độ hoặc mục tiêu thay đổi khi người dùng chưa bấm lưu. Quy định này giữ nguyên từ thiết kế trình đọc PDF.
- Thời gian treo máy bị tính là thời gian đọc.
- Mất thời gian đã đo vì tải lại trang, đóng tab hoặc lưu bị lỗi.

## Các hướng đã cân nhắc

- **A. Xác nhận khi đọc xong (chủ dự án chọn 25/12/2026).** Số phút và khoảng trang được điền sẵn vào form phiên đọc, người dùng kiểm tra rồi lưu. Dùng lại toàn bộ nghiệp vụ phiên đọc. Đổi lại, chưa lưu thì chưa tính vào mục tiêu.
- **B. Tự động lưu.** Không cần thao tác, nhưng phải đổi database để lưu phút tách khỏi số trang và bỏ quy định trên.

## Người dùng thấy gì

```
← Tên sách     ⏱ 12:35 ⏸ [Kết thúc]  Hôm nay 22/30 phút     − 100% +
```

- Đồng hồ chạy khi trang sách đã mở được. Có nút tạm dừng/tiếp tục.
- "Hôm nay 22/30 phút" chỉ hiện khi có mục tiêu phút mỗi ngày đang thực hiện và còn hạn. Số này gồm phút đã lưu cộng phút đang đo; khi đủ thì hiện "Đã đủ 30 phút". Trang Mục tiêu chỉ đổi sau khi lưu.
- "Kết thúc" tạm dừng đồng hồ và mở form "Ghi phiên đọc". Lưu xong thì đồng hồ về 0 và app tự về trang sách. Đóng form mà không lưu thì thời gian vẫn còn và đồng hồ chạy tiếp, trừ khi trước đó người dùng đã tự tạm dừng (chủ dự án đổi 25/12/2026).
- Trong form có nút "Bỏ thời gian này" để đưa đồng hồ về 0 mà không lưu.
- Màn hình hẹp chỉ hiện đồng hồ, nút tạm dừng và nút kết thúc dạng biểu tượng; tiến độ hôm nay chuyển xuống một dòng riêng.

## Quy tắc đo

- Dừng khi tab bị ẩn, khi file lỗi, khi form đang mở, hoặc sau **5 phút** không lật trang, chạm, cuộn, di chuột hay gõ phím. Có thao tác lại thì chạy tiếp, trừ khi người dùng đã tự bấm tạm dừng.
- 5 phút không thao tác đó vẫn được tính, vì đọc một trang dài có thể không chạm vào máy.
- Tính theo chênh lệch thời gian thực, không đếm số lần chạy của bộ hẹn giờ. Máy ngủ rồi thức dậy không được cộng khoảng ngủ.
- Số phút làm tròn xuống. Dưới 1 phút thì ô thời lượng để trống. Tối đa 1440 phút theo giới hạn của phiên đọc.
- Thời gian chưa lưu được giữ trong trình duyệt theo từng file PDF. Mở lại sách thì đếm tiếp từ đó.
- Thời gian được tính vào ngày bắt đầu đo, theo múi giờ trong cài đặt. Đọc qua nửa đêm hoặc còn thời gian chưa lưu từ hôm trước thì form điền ngày bắt đầu, và phần đó không cộng vào "Hôm nay". Riêng phần còn sót dưới 1 phút từ hôm trước thì bỏ, để không kéo thời gian đọc hôm nay sang ngày cũ.

## Giá trị điền sẵn

- Từ trang: trang đang mở lúc bắt đầu đo. Đến trang: trang đang mở lúc bấm kết thúc. Nếu người dùng đã lật ngược về trước, "Đến trang" bằng "Từ trang".
- Trang PDF có thể lệch với trang in, nên form nhắc: "Lấy theo trang PDF, hãy sửa nếu khác số trang in."
- Trang vượt tổng số trang của sách thì để trống cho người dùng nhập.

## Chạm vào code

- `src/features/reader`: hook đo thời gian, hàm thuần tính thời gian, phần hiển thị trong `reader.tsx`. Phím tắt lật trang phải bỏ qua khi form đang mở, vì hiện chỉ bỏ qua ô `input` và sẽ chặn phím cách trong ô ghi chú.
- `src/features/sessions/session-dialog.tsx`: `SessionForm` nhận giá trị điền sẵn. Hành vi ở các trang khác giữ nguyên.
- `src/app/(reader)/library/[id]/read/page.tsx`: lấy ngày hôm nay, múi giờ và mục tiêu phút qua service hiện có.
- `docs/architecture.md`: bổ sung quy tắc đo.

## Kiểm thử

- **Hàm thuần:** chạy, tạm dừng, không thao tác, máy ngủ, làm tròn, qua nửa đêm.
- **Trình duyệt:** đồng hồ chạy và tạm dừng; tải lại vẫn còn thời gian; lật trang và kết thúc mà chưa lưu thì mục tiêu không đổi; lưu xong thì mục tiêu tăng đúng số phút; gõ dấu cách trong ghi chú không lật trang; dùng được ở 360 px.
- Lint, typecheck, toàn bộ test, build và E2E phải đạt.

## Để người làm quyết định

Tên file và hook, cách lưu trong trình duyệt, kiểu dáng cụ thể theo `src/components/ui`.
