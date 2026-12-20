# BOOMDIGITAL trên Appwrite Cloud

Dùng bản này cho Site và Function. Các tệp server.cjs, grant-admin.cjs và TRIEN-KHAI.md ở thư mục gốc thuộc bản chạy thử cũ. npm start vẫn chạy bản cũ. Không tải cả kho lên làm thư mục công khai.

## 1. TablesDB và Storage

Sao lưu dữ liệu cũ trước. Dùng ID thực trong Console, có thể khác tên hiển thị. Để trống quyền ở cả bốn bảng, tắt Row Security để bỏ qua quyền từng hàng. Gỡ quyền Đọc của Bất kỳ trên Bài đăng và Bình luận, nếu có. Function dùng khóa động phía máy chủ. Không cấp cho khách hoặc người dùng quyền ghi trực tiếp.

Giữ các cột cũ. Thêm các cột tùy chọn sau, không chọn Mảng. Tên phân biệt chữ hoa và thường.

| Bảng | Cột cần có | Cột bổ sung |
|---|---|---|
| Thành viên | username và usernameKey varchar 30, isAdmin boolean bắt buộc, vipUntil datetime tùy chọn | profile kiểu Text, blocked kiểu Boolean mặc định false |
| Bài đăng | title varchar 150, body Text, authorId varchar 36, category integer | tag varchar 32, fileName varchar 100, hidden và locked kiểu Boolean mặc định false |
| Bình luận | postId và authorId varchar 36, body varchar 6000 | Không cần thêm |
| Bảng mới có ID extra | kind varchar 32 và payload Mediumtext (hoặc Longtext), cả hai bắt buộc | Không cần thêm |

Kiểm tra tên authorId ở bảng Bài đăng. Nếu còn authorIdauthorId, đổi tên và bảo toàn dữ liệu. Giữ chỉ mục unique trên usernameKey và key trên postId của Bình luận. Chờ cột sẵn sàng.

Tạo Storage bucket ID attachments, không cấp quyền cho người dùng, tắt File Security, cho phép tệp .bin tối đa ít nhất 1 MiB. Hai ảnh thương hiệu có sẵn trong bản Sites. Bucket dùng cho tệp đính kèm. Chỉ mở tệp từ nguồn đáng tin.

## 2. Function

Tạo Function ID boom-api, Node.js 24, thư mục function, entrypoint main.js, không có phụ thuộc ngoài. Nếu tải thủ công dùng gói boom-api.tar.gz với main.js và package.json ngay ở gốc. Nếu bắt buộc nhập Build Command dùng node --check main.js. Đặt Execute access là Any để khách đọc bài công khai. Với khóa động của Function, cấp rows.read, rows.write, files.read, files.write. Đặt thời gian chờ 30 giây. Tắt ghi log nội dung yêu cầu và phản hồi nếu có tùy chọn.

Thêm các biến môi trường trong Function rồi triển khai lại.

| Biến | Giá trị |
|---|---|
| APPWRITE_DATABASE_ID | ID thực của BOOMDIGITAL |
| APPWRITE_MEMBERS_TABLE_ID | ID bảng Thành viên |
| APPWRITE_POSTS_TABLE_ID | ID bảng Bài đăng |
| APPWRITE_COMMENTS_TABLE_ID | ID bảng Bình luận |
| BOOM_EXTRA_TABLE_ID | extra |
| BOOM_BUCKET_ID | attachments |

Runtime tự cấp APPWRITE_FUNCTION_API_ENDPOINT, APPWRITE_FUNCTION_PROJECT_ID và khóa động. Không nhập khóa vào Sites. Tùy chọn đặt lịch mỗi phút (* * * * *) để xử lý bài hẹn giờ, có tính lượt chạy. Studio chỉ cần OPENAI_API_KEY và BOOM_AI_MODEL nếu bật viết nháp AI. Chỉ đặt hai biến này ở Function.

## 3. Sites và Auth

Bật Email OTP trong Auth. Kiểm tra cấu hình gửi email và giới hạn đăng ký. Nếu triển khai thủ công, giải nén boom-site.zip và tải nội dung dist đã biên dịch lên dưới dạng Static, index.html ở gốc, không chạy npm. Nếu dùng GitHub, đưa nội dung mã nguồn vào gốc một nhánh rồi chọn nhánh đó trong Sites.

| Cài đặt GitHub Sites | Giá trị |
|---|---|
| Framework | Other / Static |
| Root | ./ |
| Node | 24 |
| Install | npm ci |
| Build | npm run build |
| Output | dist |

Nếu chỉ có một ô Build, dùng npm ci && npm run build. Sau khi Deploy, thêm hostname thực của Site vào Web platform trong dự án Appwrite, bỏ https và đường dẫn. Bản dựng sẵn dùng sgp.cloud.appwrite.io/v1, project 6b26641500211315e947 và Function boom-api. Nếu khác, đặt APPWRITE_ENDPOINT, APPWRITE_PROJECT_ID và BOOM_FUNCTION_ID khi build lại. Không dùng khóa API trong trình duyệt.

## 4. Kiểm tra trước khi mở cho khách

Đăng nhập bằng mã email, chọn tên, đối chiếu ID trong Auth và ID hàng Thành viên rồi đặt isAdmin=true cho chính tài khoản quản trị trong Console. Đăng nhập lại, vào Hồ sơ → Quản trị. Tạo bài thường, bình luận, thử khóa bài, cấp VIP cho tài khoản thứ hai, đăng bài VIP và kiểm tra bằng cửa sổ ẩn danh. Thử thu hồi VIP rồi tải lại. Kiểm tra nhật ký Function nếu có lỗi.

Chưa nhập dữ liệu JSON hoặc tài khoản cũ. Không sao chép quyền admin từ dữ liệu không xác minh. Bản này dùng OTP thay mật khẩu và Turnstile, VIP do quản trị viên cấp, chưa có thanh toán hay webhook customer-intake cũ. Function đọc danh sách theo lô 100 rồi trả toàn bộ diễn đàn hiển thị, phù hợp thử nghiệm dữ liệu nhỏ. Studio lưu chung một hàng, tránh nhiều người chỉnh cùng lúc. Trước khi chạy quy mô lớn cần phân trang giao diện, giới hạn tần suất, kiểm tra tải đồng thời và giới hạn dung lượng thực tế của Functions. Kiểm thử cục bộ bằng npm ci, npm run build, npm test. Bài kiểm thử dùng API mô phỏng.
