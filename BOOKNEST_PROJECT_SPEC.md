# BOOKNEST — PROJECT SPECIFICATION

> **Tên sản phẩm:** BookNest  
> **Định vị:** Personal Reading & Knowledge Management Platform  
> **Slogan:** Your Personal Reading & Knowledge Space  
> **Phiên bản tài liệu:** 1.0  
> **Phạm vi:** Đặc tả sản phẩm BookNest v1.0  
> **Ngôn ngữ giao diện mặc định:** Tiếng Việt  
> **Đối tượng sử dụng ban đầu:** Người dùng cá nhân

---

## 1. Mục đích tài liệu

Tài liệu này mô tả ý tưởng, mục tiêu, phạm vi chức năng, quy tắc nghiệp vụ, dữ liệu và tiêu chí chất lượng của BookNest. Đây là tài liệu tham chiếu để công cụ phát triển phần mềm hiểu đúng sản phẩm trước khi lập kế hoạch và triển khai.

Tài liệu **không áp đặt cứng** một framework, thư viện, nhà cung cấp hosting hoặc cách triển khai cụ thể. Công cụ phát triển có thể đề xuất phương án kỹ thuật phù hợp, miễn là đáp ứng yêu cầu sản phẩm, bảo mật, khả năng bảo trì và tiêu chí nghiệm thu trong tài liệu này.

Khi có điểm chưa được quy định chi tiết, hãy ưu tiên:

1. Trải nghiệm dễ hiểu và thuận tiện cho người dùng cá nhân.
2. Tính đúng đắn và an toàn của dữ liệu.
3. Thiết kế đơn giản, dễ bảo trì và mở rộng.
4. Giải pháp có chi phí vận hành thấp.
5. Không tạo chức năng giả hoặc chỉ mang tính trình diễn.

---

## 2. Tổng quan sản phẩm

### 2.1. BookNest là gì?

BookNest là một không gian cá nhân để quản lý hoạt động đọc sách và xây dựng kho tri thức. Người dùng có thể lưu danh sách sách, theo dõi quá trình đọc, ghi lại cảm nhận, lưu trích dẫn, tạo ghi chú kiến thức và kết nối những ghi chú có liên quan.

BookNest không chỉ là ứng dụng đếm số lượng sách đã đọc. Trọng tâm của sản phẩm là giúp người dùng chuyển kiến thức tiếp nhận được thành tài sản tri thức cá nhân có thể tìm kiếm, xem lại, tổ chức và phát triển theo thời gian.

### 2.2. Giá trị cốt lõi

Quy trình tri thức mà BookNest hướng tới:

**Đọc hoặc học → Ghi nhận → Hệ thống hóa → Kết nối → Xem lại và ứng dụng.**

### 2.3. Vấn đề sản phẩm giải quyết

- Người đọc khó theo dõi sách đã đọc, đang đọc và muốn đọc ở nhiều thời điểm.
- Tiến độ đọc và mục tiêu đọc thường không được ghi nhận nhất quán.
- Các ý tưởng, bài học và trích dẫn dễ bị phân tán trong nhiều ứng dụng hoặc tài liệu.
- Ghi chú thường tồn tại rời rạc, khó tìm lại hoặc khó nhận ra mối liên hệ.
- Người dùng cần một nơi tập trung để nhìn lại hành trình đọc và học tập của mình.

### 2.4. Đối tượng người dùng

Phiên bản đầu tiên phục vụ một người dùng cá nhân, có nhu cầu đọc sách thường xuyên và lưu giữ kiến thức từ sách hoặc các nguồn học tập khác.

Tuy nhiên, hệ thống phải thiết kế theo hướng nhiều tài khoản có thể sử dụng độc lập trong tương lai. Dữ liệu của mỗi tài khoản phải được cô lập và không thể truy cập chéo.

---

## 3. Mục tiêu và phạm vi phiên bản 1.0

### 3.1. Mục tiêu bắt buộc

BookNest v1.0 cần cung cấp:

- Tài khoản người dùng và xác thực an toàn.
- Thư viện sách cá nhân.
- Theo dõi tiến độ và lịch sử đọc.
- Mục tiêu đọc sách.
- Kho ghi chú kiến thức cá nhân.
- Lưu trích dẫn và nội dung tâm đắc.
- Tìm kiếm nội dung.
- Thống kê tổng quan.
- Xuất dữ liệu cá nhân.
- Giao diện responsive trên máy tính, tablet và điện thoại.

### 3.2. Không nằm trong phạm vi v1.0

- Không tích hợp AI trong phiên bản đầu tiên.
- Không gọi API LLM của OpenAI, Anthropic, Gemini hoặc nhà cung cấp AI khác.
- Không tạo nút AI giả hoặc tính năng AI chỉ để minh họa.
- Không bắt buộc xây dựng mạng xã hội, theo dõi người dùng khác hoặc cộng đồng công khai.
- Không bắt buộc thanh toán, đăng ký gói thuê bao hoặc thương mại điện tử.
- Không phụ thuộc API sách bên ngoài để thực hiện các thao tác quản lý sách cơ bản.
- Không xây dựng ứng dụng native cho iOS/Android trong phạm vi này.
- Nhật ký đọc: đã bỏ vì trùng với Kho tri thức (chủ dự án chọn 25/12/2026).
- Chủ đề & Thẻ và Kết nối tri thức: tạm bỏ, sẽ phát triển sau (chủ dự án chọn 25/12/2026). Mục 6.9 và 6.10 được giữ làm định hướng; các yêu cầu khác nhắc tới chủ đề, thẻ hoặc liên kết ghi chú cũng tạm hoãn theo.

Kiến trúc có thể chuẩn bị để mở rộng AI trong giai đoạn sau, nhưng không được làm tăng độ phức tạp không cần thiết cho v1.0.

---

## 4. Nguyên tắc trải nghiệm và thiết kế

### 4.1. Cảm nhận thương hiệu

BookNest cần tạo cảm giác:

- Yên tĩnh, tập trung và gần gũi với việc đọc.
- Tinh tế, hiện đại và có tính biên tập (editorial).
- Rõ ràng, ít gây phân tâm.
- Đáng tin cậy khi lưu trữ nội dung cá nhân trong thời gian dài.

### 4.2. Định hướng giao diện

Phong cách tham khảo: Modern Minimalism, Clean Dashboard, Editorial Design và Calm Reading Experience.

Có thể sử dụng bảng màu lấy cảm hứng từ giấy, sách và thư viện:

- Nền trắng ngà hoặc màu giấy nhạt.
- Màu nhấn chính là xanh navy, xanh rêu hoặc một màu trầm tương tự.
- Màu phụ gồm be, kem và xám nhạt.
- Màu chữ có độ tương phản tốt, dễ đọc.
- Màu nhấn phụ dùng tiết chế.

Đây là định hướng, không phải mã màu bắt buộc. Đội ngũ phát triển cần xây dựng design system nhất quán.

### 4.3. Bố cục tổng thể

Trên màn hình lớn, có thể sử dụng:

- Sidebar điều hướng.
- Header với tìm kiếm, thông tin tài khoản và các tiện ích cần thiết.
- Khu vực nội dung chính.
- Các thẻ thống kê, danh sách và biểu đồ có khoảng trắng hợp lý.

Trên màn hình nhỏ, điều hướng cần chuyển thành menu phù hợp. Không được xuất hiện tràn ngang, chữ bị cắt bất hợp lý hoặc thao tác khó sử dụng.

### 4.4. Ngôn ngữ và khả năng tiếp cận

- Giao diện mặc định bằng tiếng Việt.
- Có thể giữ một số thuật ngữ tiếng Anh phổ biến nếu giúp giao diện ngắn gọn, nhưng cần nhất quán.
- Ngày tháng, số trang và đơn vị cần hiển thị dễ hiểu.
- Các nút, biểu tượng và trạng thái cần có ý nghĩa rõ ràng.
- Màu sắc không phải phương tiện duy nhất để biểu đạt trạng thái.
- Có nhãn cho trường nhập liệu và trạng thái focus dễ nhận biết.

---

## 5. Cấu trúc điều hướng đề xuất

Các mục điều hướng chính:

1. **Tổng quan (Dashboard)**
2. **Thư viện sách (My Library)**
3. **Đang đọc (Reading Now)**
4. **Mục tiêu đọc (Reading Goals)**
5. **Kho tri thức (Knowledge Vault)**
6. **Cài đặt (Settings)**

Tìm kiếm toàn cục nên có thể truy cập thuận tiện từ header hoặc một vị trí điều hướng nhất quán.

Tên trang và cách nhóm mục có thể được điều chỉnh để UX tốt hơn, nhưng không được làm mất các khả năng nghiệp vụ đã mô tả.

---

## 6. Đặc tả chức năng

## 6.1. Tài khoản và xác thực

### Mục đích

Cho phép người dùng đăng ký, đăng nhập và quản lý tài khoản riêng để dữ liệu được lưu trữ an toàn.

### Chức năng

- Đăng ký tài khoản.
- Đăng nhập và đăng xuất.
- Quên mật khẩu.
- Đặt lại mật khẩu qua quy trình xác minh phù hợp.
- Xem và cập nhật thông tin hồ sơ cơ bản.
- Đổi mật khẩu nếu giải pháp xác thực hỗ trợ.
- Bảo vệ các trang và thao tác yêu cầu đăng nhập.

### Quy tắc

- Người chưa đăng nhập không được truy cập dữ liệu riêng tư.
- Mọi bản ghi thuộc người dùng phải có định danh chủ sở hữu.
- Backend/database phải kiểm tra quyền; không chỉ ẩn giao diện ở frontend.
- Không tạo sẵn tài khoản production với mật khẩu mặc định.

## 6.2. Dashboard — Tổng quan

### Mục đích

Cho người dùng cái nhìn nhanh về hành trình đọc sách và hoạt động xây dựng tri thức.

### Thông tin đọc sách

- Tổng số sách trong thư viện.
- Số sách đã hoàn thành.
- Số sách đang đọc.
- Số sách muốn đọc.
- Tổng số trang đã đọc.
- Số ngày có hoạt động đọc, nếu dữ liệu đủ để tính.

### Thông tin tri thức

- Tổng số ghi chú.
- Tổng số trích dẫn.
- Số chủ đề.
- Số ghi chú được đánh dấu yêu thích hoặc ghim, nếu có.

### Nội dung và biểu đồ

- Sách đang đọc và tiến độ hiện tại.
- Ghi chú gần đây.
- Hoạt động đọc theo ngày hoặc tháng.
- Số sách hoàn thành theo thời gian.
- Phân bố sách theo thể loại.
- Mục tiêu đọc và tiến độ thực hiện.

### Quy tắc

- Thống kê phải được tính từ dữ liệu thực tế của tài khoản.
- Khi chưa có dữ liệu, hiển thị empty state có hướng dẫn bắt đầu; không hiển thị số liệu mẫu như dữ liệu thật.
- Các chỉ số cần có định nghĩa rõ ràng, tránh đếm trùng.

## 6.3. My Library — Thư viện sách

### Mục đích

Quản lý tập trung thông tin sách của người dùng.

### Thông tin sách

Các trường đề xuất:

- Tên sách (bắt buộc).
- Tác giả.
- Ảnh bìa.
- ISBN.
- Nhà xuất bản.
- Năm xuất bản.
- Thể loại.
- Tổng số trang.
- Ngôn ngữ.
- Mô tả.
- Ngày bắt đầu đọc.
- Ngày hoàn thành.
- Trạng thái đọc.
- Đánh giá cá nhân.
- Thời điểm tạo và cập nhật.

Các trường không bắt buộc có thể để trống. Tên sách là trường bắt buộc. Số trang, nếu có, phải là số nguyên dương.

### Trạng thái sách

- **Want to Read:** Muốn đọc.
- **Reading:** Đang đọc.
- **Completed:** Đã hoàn thành.
- **Paused:** Tạm dừng.
- **Dropped:** Đã ngừng đọc.

### Thao tác

- Thêm sách thủ công.
- Xem chi tiết sách.
- Chỉnh sửa thông tin.
- Xóa sách có bước xác nhận.
- Tìm kiếm theo tên sách hoặc tác giả.
- Lọc theo thể loại và trạng thái.
- Sắp xếp theo tên, tác giả, ngày thêm, ngày cập nhật hoặc tiến độ.
- Xem thư viện dạng lưới ảnh bìa hoặc dạng danh sách nếu phù hợp.

### Quy tắc

- Thêm và quản lý sách không được phụ thuộc vào API bên ngoài.
- Ảnh bìa có thể tải lên hoặc dùng ảnh mặc định khi chưa có ảnh.
- Xóa sách cần có hành vi nhất quán đối với phiên đọc, nhật ký, trích dẫn và ghi chú liên quan. Trước khi xóa dữ liệu liên quan, cần xác định rõ và thông báo hậu quả cho người dùng.
- Không tự động xóa ghi chú tri thức độc lập chỉ vì sách nguồn bị xóa; ưu tiên giữ nội dung người dùng tạo và xử lý liên kết theo cách an toàn.

## 6.4. Reading Tracker — Theo dõi tiến độ đọc

### Mục đích

Ghi lại các phiên đọc và thể hiện tiến độ của từng cuốn sách.

### Dữ liệu một phiên đọc

- Sách liên quan.
- Ngày đọc.
- Trang bắt đầu và trang kết thúc, hoặc số trang đọc.
- Thời lượng đọc (không bắt buộc).
- Ghi chú ngắn (không bắt buộc).

### Thao tác

- Tạo phiên đọc bằng cách đọc PDF trong app: bấm Kết thúc, kiểm tra form điền sẵn và lưu, sau đó app tự về trang sách. Nút Ghi phiên đọc chỉ có ở sách không có PDF, ví dụ sách giấy (chủ dự án chọn 25/12/2026).
- Chỉnh sửa phiên đọc.
- Xóa phiên đọc.
- Xem lịch sử đọc theo sách và theo thời gian.
- Cập nhật tiến độ sách.

### Quy tắc nghiệp vụ

- Số trang phải lớn hơn hoặc bằng 0 và không vượt tổng số trang của sách.
- Cần chọn một mô hình ghi nhận nhất quán để không cộng trùng số trang. Ưu tiên lưu khoảng trang đã đọc (`start_page`, `end_page`) hoặc một mô hình có thể xác định rõ trang thực sự đã đọc.
- Nếu dùng khoảng trang, số trang của phiên đọc được tính bằng `end_page - start_page + 1`.
- Với các khoảng đọc chồng lấn trong cùng một sách, không được cộng trùng khi tính tổng số trang đã đọc. Hệ thống cần ngăn chặn hoặc xử lý phần giao nhau.
- Tiến độ không vượt quá 100%.
- Khi chưa có tổng số trang, vẫn có thể lưu phiên đọc nhưng không thể tính phần trăm chính xác; cần hiển thị trạng thái phù hợp.
- Việc thay đổi tiến độ hoặc trạng thái cần được đồng bộ nhất quán giữa chi tiết sách và dashboard.

## 6.5. Reading Goals — Mục tiêu đọc

### Mục đích

Giúp người dùng thiết lập mục tiêu phù hợp với thói quen của mình.

### Loại mục tiêu

- Số sách hoàn thành trong năm.
- Số trang đọc mỗi ngày.
- Số phút đọc mỗi ngày.
- Số ngày đọc trong tuần.
- Mục tiêu đọc theo tháng.

### Thao tác

- Tạo mục tiêu.
- Chỉnh sửa mục tiêu.
- Tạm dừng hoặc kết thúc mục tiêu nếu phù hợp.
- Theo dõi tiến độ.
- Xem mục tiêu đã đạt và chưa đạt.
- Đặt lịch đọc: giờ đọc và các ngày trong tuần, bật hoặc tắt.
- Được nhắc khi đến giờ đọc, và được nhắc vào hôm sau nếu lỡ buổi đọc trước.

### Quy tắc

- Người dùng tự cấu hình giá trị và khoảng thời gian.
- Không áp đặt mục tiêu mặc định như một cam kết bắt buộc.
- Tiến độ được tính từ dữ liệu thực tế.
- Không tính một hoạt động vào nhiều mục tiêu theo cách gây hiểu nhầm.
- Cần xử lý đúng múi giờ và ranh giới ngày khi tính mục tiêu theo ngày.
- Lời nhắc hiện trong app; thông báo trình duyệt là tùy chọn. Cả hai chỉ hoạt động khi BookNest đang mở.

## 6.6. Reading Journal — Nhật ký đọc

> Đã bỏ khỏi v1.0 (chủ dự án chọn 25/12/2026): dùng Kho tri thức để tự viết. Nhật ký cũ vẫn còn trong database và trong phần xuất dữ liệu.

### Mục đích

Lưu lại suy nghĩ, cảm nhận và bài học của người dùng trong quá trình đọc.

### Nội dung một mục nhật ký

- Tiêu đề (có thể tùy chọn nếu hệ thống tự tạo từ nội dung).
- Ngày ghi nhận.
- Sách liên quan (không bắt buộc).
- Nội dung.
- Cảm nhận cá nhân.
- Bài học rút ra.
- Thời điểm tạo và cập nhật.

### Thao tác

- Tạo, xem, sửa và xóa nhật ký.
- Tìm kiếm nội dung.
- Lọc theo ngày hoặc sách.
- Xem theo timeline hoặc calendar nếu UX phù hợp.

### Quy tắc

- Nhật ký có thể tồn tại độc lập với một cuốn sách.
- Nội dung người dùng viết phải được lưu an toàn và không bị mất khi điều hướng.
- Trình soạn thảo phải hỗ trợ nhập và chỉnh sửa thuận tiện; Markdown hoặc rich text đều chấp nhận được.

## 6.7. Knowledge Vault — Kho tri thức

### Mục đích

Lưu trữ, tổ chức và tìm lại kiến thức từ nhiều nguồn khác nhau. Đây là một trong hai trụ cột chính của BookNest, bên cạnh thư viện và hoạt động đọc sách.

### Nguồn kiến thức

- Sách.
- Bài viết.
- Khóa học.
- Video.
- Podcast.
- Trải nghiệm cá nhân.
- Tài liệu hoặc nguồn khác.

### Loại ghi chú

- **Knowledge Note:** Ghi chú kiến thức.
- **Summary:** Tóm tắt.
- **Insight:** Nhận định hoặc góc nhìn.
- **Idea:** Ý tưởng.
- **Lesson:** Bài học.
- **Personal Reflection:** Suy ngẫm cá nhân.

### Thông tin ghi chú

- Tiêu đề.
- Nội dung.
- Loại ghi chú.
- Nguồn kiến thức.
- Sách hoặc tài liệu liên quan (nếu có).
- Tác giả hoặc đơn vị phát hành (nếu có).
- URL nguồn (không bắt buộc).
- Ngày tạo và cập nhật.
- Chủ đề.
- Tags.
- Mức độ quan trọng (nếu sử dụng).
- Trạng thái yêu thích hoặc ghim.

### Thao tác

- Tạo, xem, chỉnh sửa và xóa ghi chú.
- Tìm kiếm toàn văn.
- Lọc theo loại ghi chú, nguồn, chủ đề và tags.
- Đánh dấu yêu thích.
- Ghim ghi chú quan trọng.
- Liên kết ghi chú với sách.
- Liên kết ghi chú với các ghi chú khác.

### Quy tắc

- Ghi chú có thể tồn tại độc lập với sách.
- Một ghi chú có thể có nhiều tags và có thể thuộc nhiều chủ đề nếu thiết kế dữ liệu hỗ trợ.
- Nội dung ghi chú là dữ liệu do người dùng tạo, cần được bảo toàn.
- Cần phân biệt nội dung trích dẫn nguyên văn với nội dung tự diễn giải của người dùng.

## 6.8. Highlights — Trích dẫn và nội dung tâm đắc

### Mục đích

Lưu lại những câu trích dẫn hoặc đoạn nội dung người dùng muốn ghi nhớ.

### Thông tin

- Nội dung trích dẫn.
- Sách liên quan (không bắt buộc nếu trích dẫn từ nguồn khác).
- Tác giả hoặc nguồn.
- Số trang (không bắt buộc).
- Ngày lưu.
- Bình luận hoặc suy nghĩ cá nhân.
- Tags.
- Trạng thái yêu thích.

### Thao tác

- Tạo, xem, chỉnh sửa và xóa trích dẫn.
- Tìm kiếm nội dung.
- Xem theo sách (trong trình đọc và trang chi tiết sách) hoặc theo tags.
- Đánh dấu yêu thích.

### Quy tắc

- Hiển thị rõ phần trích dẫn và phần bình luận cá nhân.
- Không tự động biến nội dung trích dẫn thành nội dung của người dùng.
- Trích dẫn mới được tạo ngay trong trình đọc PDF và gắn với cuốn sách đang đọc (chủ dự án chọn 25/12/2026). Không còn trang danh sách và form thêm riêng; trích dẫn cũ không gắn sách vẫn xem, sửa, xóa và tìm kiếm được.

## 6.9. Topics & Tags — Chủ đề và thẻ

> Tạm bỏ khỏi v1.0 (chủ dự án chọn 25/12/2026), sẽ phát triển sau. Dữ liệu cũ được giữ.

### Mục đích

Tạo hệ thống phân loại linh hoạt cho sách và kho tri thức.

### Chủ đề gợi ý ban đầu

- Phát triển bản thân.
- Tâm lý học.
- Công nghệ.
- Kinh doanh.
- Kinh tế.
- Khoa học.
- Lịch sử.
- Triết học.
- GIS & Địa lý.
- Lập trình.
- Năng suất cá nhân.

Đây chỉ là gợi ý. Người dùng được phép tạo, đổi tên, chỉnh sửa và xóa chủ đề theo nhu cầu.

### Tags

- Người dùng có thể tạo thẻ tùy chỉnh.
- Một ghi chú hoặc trích dẫn có thể gắn nhiều thẻ.
- Có thể lọc và tìm kiếm theo thẻ.
- Cần tránh tạo thẻ trùng chỉ vì khác chữ hoa/chữ thường hoặc khoảng trắng nếu có thể xử lý hợp lý.

## 6.10. Knowledge Connections — Kết nối tri thức

> Tạm bỏ khỏi v1.0 (chủ dự án chọn 25/12/2026), sẽ phát triển sau. Dữ liệu cũ được giữ.

### Mục đích

Giúp người dùng nhìn thấy mối quan hệ giữa các ghi chú, ý tưởng và bài học.

### Ví dụ

- Một ghi chú về tâm lý học có liên quan đến một bài học trong sách kinh doanh.
- Một ý tưởng trong một cuốn sách bổ trợ cho ghi chú từ một khóa học.
- Hai ghi chú có thể có cùng chủ đề nhưng được rút ra từ những nguồn khác nhau.

### Chức năng

- Liên kết một ghi chú với một ghi chú khác.
- Ghi mô tả hoặc lý do của mối liên hệ.
- Xem các ghi chú liên quan tại trang chi tiết ghi chú.
- Điều hướng qua lại giữa các ghi chú.
- Xem danh sách mối liên kết.

### Mở rộng trực quan

Có thể triển khai Knowledge Graph để thể hiện ghi chú và mối liên hệ dưới dạng đồ thị trực quan.

Đây là tính năng nâng cao. Nếu đồ thị làm tăng đáng kể độ phức tạp hoặc ảnh hưởng đến độ ổn định, ưu tiên hoàn thiện liên kết dạng danh sách trước; không được trì hoãn các chức năng cốt lõi vì tính năng này.

### Quy tắc

- Không tạo liên kết trùng lặp.
- Cần có quy tắc nhất quán về liên kết một chiều hay hai chiều; về mặt trải nghiệm, người dùng nên dễ nhận biết các ghi chú có liên quan từ cả hai phía.
- Khi ghi chú bị xóa, liên kết liên quan phải được xử lý đúng và không để lại bản ghi mồ côi.

## 6.11. Global Search — Tìm kiếm toàn cục

### Phạm vi tìm kiếm

- Tên sách.
- Tác giả.
- Ghi chú và nội dung ghi chú.
- Trích dẫn.
- Nhật ký đọc.
- Chủ đề.
- Tags.

### Yêu cầu

- Kết quả được phân loại theo loại nội dung.
- Có thể nhấn vào kết quả để mở bản ghi tương ứng.
- Không trả về dữ liệu của tài khoản khác.
- Có trạng thái khi không có kết quả.
- Có thể bổ sung bộ lọc nâng cao nếu phù hợp.

## 6.12. Data Management — Quản lý và xuất dữ liệu

### Mục đích

Cho phép người dùng chủ động lưu bản sao dữ liệu và giảm phụ thuộc vào một nền tảng duy nhất.

### Chức năng

- Xuất thư viện sách.
- Xuất phiên đọc.
- Xuất mục tiêu đọc.
- Xuất nhật ký.
- Xuất ghi chú tri thức.
- Xuất trích dẫn.
- Xuất chủ đề, tags và liên kết tương ứng.
- Hỗ trợ CSV hoặc JSON phù hợp với từng loại dữ liệu.
- Có thể cung cấp một gói backup JSON tổng hợp.

### Quy tắc

- Chỉ xuất dữ liệu thuộc tài khoản hiện tại.
- File xuất cần có cấu trúc dễ hiểu và có thể sử dụng lại.
- Nếu hỗ trợ nhập/khôi phục dữ liệu, phải kiểm tra định dạng, quyền sở hữu và tính hợp lệ trước khi ghi vào database.
- Không ghi đè dữ liệu hiện có một cách âm thầm.

## 6.13. Settings — Cài đặt

Các cài đặt cơ bản có thể gồm:

- Thông tin hồ sơ.
- Tùy chọn hiển thị.
- Múi giờ hoặc cách hiển thị ngày tháng nếu cần.
- Tùy chọn mục tiêu đọc mặc định.
- Quản lý dữ liệu và xuất dữ liệu.
- Đăng xuất.

Không cần xây dựng hệ thống cấu hình phức tạp nếu không mang lại giá trị cho v1.0.

---

## 7. Luồng sử dụng chính

### 7.1. Người dùng mới bắt đầu

1. Người dùng mở BookNest.
2. Đăng ký và đăng nhập.
3. Truy cập Dashboard ở trạng thái chưa có dữ liệu.
4. Được hướng dẫn thêm cuốn sách đầu tiên hoặc tạo ghi chú đầu tiên.
5. Sau khi thêm dữ liệu, Dashboard cập nhật theo dữ liệu thực tế.

### 7.2. Thêm và đọc một cuốn sách

1. Mở My Library.
2. Thêm sách và các thông tin cần thiết.
3. Đặt trạng thái Want to Read hoặc Reading.
4. Tạo Reading Session khi đọc.
5. Hệ thống cập nhật tiến độ.
6. Người dùng có thể viết nhật ký hoặc lưu trích dẫn liên quan.
7. Khi hoàn thành, chuyển trạng thái sang Completed và ghi nhận ngày hoàn thành.

### 7.3. Ghi nhận kiến thức

1. Mở Knowledge Vault.
2. Tạo ghi chú.
3. Chọn loại ghi chú và nguồn.
4. Liên kết với sách hoặc tài liệu nếu phù hợp.
5. Gắn chủ đề và tags.
6. Lưu ghi chú.
7. Có thể liên kết ghi chú với một ghi chú khác.
8. Sau này tìm lại bằng tìm kiếm, chủ đề, tags hoặc liên kết.

### 7.4. Lưu trích dẫn

1. Mở sách trong trình đọc PDF.
2. Bôi đen một đoạn văn; khung Trích dẫn bên cạnh tự điền nội dung, sách và số trang. Trang scan thì gõ tay.
3. Viết suy nghĩ cá nhân nếu muốn.
4. Lưu và đọc tiếp. Thêm tags hoặc đánh dấu yêu thích ở trang chi tiết trích dẫn.

### 7.5. Xem lại hành trình

1. Mở Dashboard hoặc Statistics.
2. Xem sách, trang đã đọc và mục tiêu.
3. Xem lại ghi chú gần đây.
4. Tìm kiếm chủ đề hoặc ghi chú cũ.
5. Mở các ghi chú liên quan để tiếp tục phát triển hệ thống tri thức.

---

## 8. Mô hình dữ liệu tham khảo

Mô hình dưới đây là gợi ý nghiệp vụ, không phải schema bắt buộc. Thiết kế cuối cùng cần bảo đảm quan hệ hợp lý, toàn vẹn dữ liệu và quyền sở hữu.

### 8.1. Các thực thể chính

| Thực thể | Mục đích |
|---|---|
| `profiles` | Thông tin hồ sơ người dùng |
| `books` | Thông tin sách trong thư viện |
| `reading_sessions` | Các phiên hoặc khoảng đọc |
| `reading_goals` | Mục tiêu đọc |
| `reading_journals` | Nhật ký đọc |
| `knowledge_notes` | Ghi chú tri thức |
| `highlights` | Trích dẫn và nội dung tâm đắc |
| `topics` | Chủ đề kiến thức |
| `tags` | Thẻ phân loại |
| `book_topics` | Quan hệ sách - chủ đề nếu cần nhiều-nhiều |
| `note_topics` | Quan hệ ghi chú - chủ đề |
| `note_tags` | Quan hệ ghi chú - thẻ |
| `highlight_tags` | Quan hệ trích dẫn - thẻ nếu cần |
| `note_links` | Quan hệ giữa các ghi chú |
| `user_settings` | Cài đặt riêng của người dùng |

### 8.2. Quy tắc thiết kế dữ liệu

- Dữ liệu cá nhân cần được gắn với `user_id` hoặc quan hệ sở hữu tương đương.
- Dùng khóa chính và khóa ngoại phù hợp.
- Có `created_at` và `updated_at` cho những bản ghi cần theo dõi thời gian.
- Có ràng buộc dữ liệu cho số trang, ngày tháng, trạng thái và các giá trị bắt buộc.
- Sử dụng bảng nối cho quan hệ nhiều-nhiều.
- Xác định chính sách xóa phù hợp; tránh cascade xóa nội dung tri thức mà người dùng muốn giữ.
- Tạo index cho các trường thường dùng để lọc và tìm kiếm.
- Có migration để quản lý thay đổi schema.
- Có sơ đồ ERD và tài liệu giải thích các quan hệ.

### 8.3. Tìm kiếm

Có thể sử dụng full-text search của database hoặc giải pháp phù hợp khác. Cần hỗ trợ tìm kiếm nội dung tiếng Việt ở mức hợp lý. Nếu giải pháp không xử lý tốt dấu tiếng Việt, cần ghi nhận giới hạn hoặc cải thiện khả năng tìm kiếm không dấu khi khả thi.

---

## 9. Bảo mật và quyền riêng tư

BookNest lưu trữ nội dung cá nhân, bao gồm ghi chú và suy nghĩ riêng. Bảo mật là yêu cầu bắt buộc.

### Yêu cầu

- Xác thực người dùng an toàn.
- Phân quyền ở backend/database.
- Người dùng chỉ được đọc, tạo, cập nhật và xóa dữ liệu thuộc quyền sở hữu của mình.
- Không tin tưởng dữ liệu hoặc `user_id` do client tự gửi nếu chưa xác minh.
- Validate dữ liệu cả ở client và server.
- Không để lộ mật khẩu, secret hoặc service-role key trong mã frontend.
- Không commit file `.env` chứa thông tin bí mật.
- Có file `.env.example` chỉ chứa tên biến và giá trị minh họa không nhạy cảm.
- Storage ảnh bìa phải có quyền truy cập phù hợp.
- Lỗi hiển thị cho người dùng không được tiết lộ thông tin nội bộ nhạy cảm.
- Có cơ chế xử lý phiên đăng nhập và đăng xuất đúng cách.

Nếu sử dụng Supabase, cần cấu hình và kiểm thử Row Level Security cho tất cả bảng chứa dữ liệu người dùng. Không được xem việc ẩn nút trên giao diện là một biện pháp phân quyền.

---

## 10. Yêu cầu phi chức năng

### 10.1. Tính đúng đắn

- Các phép tính tiến độ và thống kê phải nhất quán.
- Không tính trùng phiên đọc hoặc số trang.
- Các thao tác lưu, sửa, xóa phải phản ánh đúng trong giao diện.
- Không được mất dữ liệu khi tải lại trang hoặc đăng nhập trên thiết bị khác.

### 10.2. Hiệu năng

- Các trang thông dụng cần tải và phản hồi hợp lý.
- Có phân trang hoặc tải theo lô khi danh sách dữ liệu lớn.
- Tránh truy vấn database dư thừa.
- Ảnh bìa cần được tối ưu kích thước và cách tải.

### 10.3. Khả năng bảo trì

- Cấu trúc mã nguồn rõ ràng.
- Thành phần giao diện có thể tái sử dụng.
- Logic nghiệp vụ không bị trộn lẫn tùy tiện với UI.
- Có xử lý lỗi nhất quán.
- Có tài liệu cấu hình và phát triển.

### 10.4. Khả năng tương thích

- Hỗ trợ các trình duyệt hiện đại phổ biến.
- Hoạt động tốt trên desktop, tablet và mobile.
- Các biểu đồ, bảng và form thích ứng với kích thước màn hình.

### 10.5. Tính ổn định

- Không có nút bấm chỉ để trang trí nếu nút đó được trình bày như một thao tác.
- Không có liên kết điều hướng bị hỏng.
- Các thao tác quan trọng cần có phản hồi thành công hoặc thất bại.
- Các thao tác xóa cần có xác nhận.
- Có loading, empty và error states phù hợp.

---

## 11. Dữ liệu mẫu và môi trường

### 11.1. Môi trường phát triển

Có thể tạo dữ liệu mẫu để kiểm thử giao diện và nghiệp vụ, ví dụ một số cuốn sách, ghi chú, phiên đọc và tags.

### 11.2. Môi trường production

- Không tự động đưa dữ liệu demo vào tài khoản thật.
- Không hiển thị số liệu mẫu như thể là số liệu của người dùng.
- Nếu cần tài khoản demo để trình diễn, phải tách riêng và không dùng chung dữ liệu cá nhân.

### 11.3. Cấu hình

- Có tài liệu cấu hình môi trường.
- Có `.env.example`.
- Không đưa secrets vào repository.
- Có hướng dẫn chạy local và kết nối database.

---

## 12. Kiểm thử và tiêu chí nghiệm thu

BookNest v1.0 chỉ được xem là đạt yêu cầu khi các nhóm chức năng quan trọng đã được kiểm thử.

### 12.1. Kiểm thử xác thực

- Đăng ký tài khoản hợp lệ.
- Từ chối dữ liệu đăng ký không hợp lệ.
- Đăng nhập và đăng xuất.
- Khôi phục mật khẩu theo luồng được cấu hình.
- Người chưa đăng nhập không truy cập được trang riêng tư.

### 12.2. Kiểm thử thư viện và tiến độ đọc

- Thêm, sửa và xóa sách.
- Tìm kiếm, lọc và sắp xếp sách.
- Tạo, sửa và xóa phiên đọc.
- Kiểm tra giới hạn số trang.
- Kiểm tra khoảng đọc chồng lấn và cách tính không trùng.
- Kiểm tra tiến độ từ 0% đến 100%.

### 12.3. Kiểm thử tri thức

- Tạo, sửa và xóa ghi chú.
- Tìm kiếm nội dung ghi chú.
- Gắn và bỏ tags.
- Gắn chủ đề.
- Tạo và xem liên kết giữa ghi chú.
- Tạo, sửa và xóa trích dẫn.
- Xác minh ghi chú độc lập không bị xóa ngoài ý muốn khi xóa sách nguồn.

### 12.4. Kiểm thử dữ liệu và phân quyền

- Dữ liệu tồn tại sau khi tải lại trang.
- Dữ liệu được đồng bộ khi đăng nhập lại.
- Tài khoản A không thể đọc hoặc chỉnh sửa dữ liệu của tài khoản B.
- Xuất dữ liệu chỉ bao gồm dữ liệu của tài khoản hiện tại.
- Các ràng buộc và quan hệ database hoạt động đúng.

### 12.5. Kiểm thử giao diện

- Desktop.
- Tablet.
- Mobile.
- Trạng thái chưa có dữ liệu.
- Trạng thái đang tải.
- Trạng thái lỗi.
- Form hợp lệ và không hợp lệ.
- Modal xác nhận thao tác xóa.
- Điều hướng giữa các trang.

### 12.6. Kiểm thử kỹ thuật

Tùy kiến trúc, cần chạy các bước tương ứng:

- Lint.
- Type checking.
- Unit tests.
- Integration tests.
- End-to-end tests cho luồng quan trọng.
- Production build.

Không được tuyên bố một bài kiểm thử đã đạt nếu chưa thực sự chạy và xác nhận kết quả.

---

## 13. Triển khai và vận hành

Mục tiêu là có thể triển khai BookNest thành website truy cập qua Internet.

Các lựa chọn tham khảo:

- Ứng dụng web: Vercel hoặc nền tảng tương đương.
- Database và xác thực: Supabase hoặc PostgreSQL/Auth provider tương đương.
- Lưu ảnh: Supabase Storage hoặc dịch vụ object storage tương đương.

Đây chỉ là gợi ý; phương án cuối cùng cần cân nhắc tính ổn định, mức miễn phí, chi phí và độ dễ vận hành.

### Yêu cầu triển khai

- Có build production thành công.
- Có cấu hình biến môi trường riêng cho production.
- Có migrations và hướng dẫn chạy migrations.
- Có cấu hình URL/redirect cho authentication.
- Có cấu hình quyền truy cập database và storage.
- Kiểm tra website sau khi triển khai.
- Kiểm tra các luồng quan trọng trên môi trường production.

Không tự ý tạo đăng ký trả phí, nâng cấp gói hoặc phát sinh giao dịch. Nếu cần tài khoản, API key, quyền truy cập hoặc xác nhận từ chủ sở hữu, phải ghi rõ phần đang bị chặn và cung cấp hướng dẫn thao tác cụ thể.

---

## 14. Tài liệu bàn giao cần có

Repository dự án cần có tài liệu đủ để người khác hiểu và tiếp tục phát triển.

Đề xuất:

- `README.md`: giới thiệu, tính năng, công nghệ, cài đặt, cấu hình, chạy local, kiểm thử và triển khai.
- `docs/architecture.md`: kiến trúc ứng dụng.
- `docs/database-schema.md`: mô tả bảng và quan hệ dữ liệu.
- `docs/erd`: sơ đồ ERD ở định dạng phù hợp.
- `docs/deployment-guide.md`: hướng dẫn triển khai.
- `docs/testing-report.md`: kết quả kiểm thử và giới hạn còn tồn tại.
- `.env.example`: danh sách biến môi trường không chứa secrets.

Báo cáo trạng thái tính năng cần phân biệt rõ:

- **Completed:** Đã triển khai và kiểm chứng.
- **Partially completed:** Đã triển khai một phần.
- **Blocked:** Chưa thể hoàn tất do thiếu quyền hoặc thông tin bên ngoài.
- **Not implemented:** Chưa triển khai.

---

## 15. Tiêu chí hoàn thành tổng thể (Definition of Done)

BookNest v1.0 được xem là hoàn thành khi đáp ứng các điều kiện sau:

### Sản phẩm

- Có thể sử dụng như một ứng dụng web thực tế.
- Giao diện nhất quán và responsive.
- Các trang chính có điều hướng đầy đủ.
- Không có chức năng cốt lõi chỉ là giao diện giả.

### Dữ liệu và tài khoản

- Đăng ký, đăng nhập và đăng xuất hoạt động.
- Dữ liệu được lưu trong database bền vững.
- Phân quyền theo tài khoản được kiểm tra ở backend/database.
- Không có lỗ hổng truy cập chéo dữ liệu được biết đến.

### Chức năng

- Thư viện sách.
- Reading Tracker.
- Reading Goals.
- Reading Journal.
- Knowledge Vault.
- Highlights.
- Topics & Tags.
- Knowledge Connections ở mức cơ bản.
- Global Search.
- Dashboard và thống kê.
- Data Export.

### Chất lượng

- Production build thành công.
- Các bài kiểm thử quan trọng đã chạy.
- Không còn lỗi nghiêm trọng đã biết trong các luồng chính.
- Không có secrets trong source code.
- Có README và tài liệu bàn giao.

### Triển khai

- Website production được triển khai và kiểm tra nếu đã có đủ tài khoản và quyền truy cập.
- Nếu chưa thể triển khai vì yếu tố bên ngoài, source code phải ở trạng thái sẵn sàng triển khai và có hướng dẫn chính xác cho bước còn thiếu.

---

## 16. Các quyết định được để mở cho đội ngũ phát triển

Những mục sau không cần người dùng quyết định trước; công cụ phát triển có thể tự chọn phương án phù hợp và ghi lại lý do trong tài liệu kỹ thuật:

- Framework frontend/backend.
- Cách tổ chức routes và components.
- UI component library.
- Database provider và schema chi tiết.
- Authentication provider.
- Rich text editor hoặc Markdown editor.
- Thư viện biểu đồ.
- Giải pháp tìm kiếm.
- Cách lưu trữ ảnh bìa.
- Cách thể hiện Knowledge Graph.
- Chiến lược test.
- Hosting và quy trình deployment.

Các lựa chọn cần ưu tiên mức độ phù hợp với sản phẩm, sự ổn định, bảo mật, chi phí và khả năng bảo trì. Không chọn công nghệ chỉ vì phổ biến nếu nó làm sản phẩm phức tạp không cần thiết.

---

## 17. Tầm nhìn mở rộng sau v1.0

Các ý tưởng dưới đây chỉ là định hướng tương lai, không phải yêu cầu bắt buộc cho phiên bản đầu tiên.

### v2.0 — AI-assisted Knowledge Management

- Tóm tắt ghi chú do người dùng cung cấp.
- Hệ thống hóa kiến thức.
- Gợi ý ghi chú hoặc chủ đề liên quan.
- Tạo câu hỏi ôn tập từ ghi chú.
- Hỗ trợ xây dựng lộ trình học tập.

Mọi tính năng AI tương lai cần có sự kiểm soát của người dùng, làm rõ nội dung nào được gửi tới nhà cung cấp AI và không tự ý chia sẻ ghi chú riêng tư.

### v3.0 — Extended Reading Ecosystem

- Gợi ý sách.
- Nhập dữ liệu sách từ nguồn bên ngoài.
- Chia sẻ có chọn lọc một số trích dẫn hoặc danh sách sách.
- Tính năng cộng đồng nếu có nhu cầu thực tế.
- Tích hợp thêm nguồn học tập ngoài sách.

Không xây dựng các tính năng mở rộng này trước khi v1.0 ổn định.

---

## 18. Tóm tắt sản phẩm

BookNest là một ứng dụng web cá nhân kết hợp **quản lý đọc sách** và **quản lý tri thức**.

Hai trụ cột chính:

1. **Reading Management:** quản lý sách, tiến độ, mục tiêu và nhật ký đọc.
2. **Knowledge Management:** ghi chú, tóm tắt, ý tưởng, bài học, trích dẫn, chủ đề, tags và liên kết kiến thức.

Sản phẩm cần có dữ liệu thực tế, xác thực người dùng, phân quyền an toàn, tìm kiếm, thống kê, xuất dữ liệu và giao diện thân thiện trên nhiều thiết bị.

Phiên bản 1.0 **không tích hợp AI**. Mục tiêu là xây dựng nền tảng ổn định, hữu ích và đủ tốt để sử dụng hằng ngày; AI và các tính năng nâng cao sẽ được cân nhắc ở những phiên bản tiếp theo.

**Định hướng cuối cùng:** BookNest không chỉ giúp người dùng biết mình đã đọc bao nhiêu cuốn sách, mà còn giúp họ nhìn thấy những gì mình đã học, ghi nhớ và kết nối qua thời gian.
