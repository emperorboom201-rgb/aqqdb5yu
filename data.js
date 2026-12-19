const cats=['Kiếm tiền online','Nhật ký thực chiến','Kho tài nguyên','Quán nước MMO','Khu VIP'];
const seeds=[
['Bắt đầu làm affiliate với ngân sách nhỏ như thế nào?',0,'Minh Anh','Hỏi đáp','Mình có thể dành khoảng 5 giờ mỗi tuần. Mọi người chọn ngách và kênh xây nội dung thế nào khi mới bắt đầu?'],
['Nhật ký 30 ngày thử bán template Canva',1,'Linh Trần','Case study','Tuần đầu mình sẽ làm ba mẫu cho cửa hàng nhỏ và phỏng vấn năm người từng mua template. Mình sẽ cập nhật thời gian, chi phí và kết quả mỗi tuần.'],
['Checklist trước khi đăng landing page đầu tiên',2,'Quang Lê','Chia sẻ','Kiểm tra trên điện thoại, đọc lại tiêu đề, thử toàn bộ biểu mẫu và kiểm tra đường dẫn trước khi chia sẻ.'],
['Bạn đang làm dự án gì trong tháng này?',3,'Thu Nguyễn','Thảo luận','Chia sẻ một mục tiêu nhỏ và một việc bạn muốn hoàn thành trong tuần này.'],
['Có nên làm blog ngách khi chỉ có cuối tuần?',0,'Hoàng Vũ','Hỏi đáp','Mình đang cân nhắc đăng một bài chuyên sâu mỗi tuần. Ai đã thử lịch này cho mình xin kinh nghiệm nhé.'],
['Mẫu theo dõi doanh thu và chi phí dự án',4,'BOOMDIGITAL','Tài nguyên VIP','Tạo bảng với các cột ngày, kênh, doanh thu, phí nền tảng, quảng cáo và thời gian làm việc. Tính lợi nhuận bằng doanh thu trừ toàn bộ chi phí.']
];
if(typeof module!=='undefined') module.exports={cats,seeds};
const demoTopics=[
[0,'Bắt đầu làm affiliate với 5 giờ mỗi tuần','Hỏi đáp','Mình định dành hai buổi tối để viết nội dung và một buổi để xem số liệu. Trong tháng đầu nên tập trung vào một sản phẩm hay thử nhiều sản phẩm?','Thử một nhóm sản phẩm trước để dễ so sánh nội dung.','Mình thường theo dõi lượt nhấp trước khi tối ưu đơn hàng.'],
[0,'Chọn ngách viết blog bằng 10 câu hỏi của khách','Chia sẻ','Mình gom câu hỏi từ những cuộc trao đổi với khách rồi chia thành các cụm theo nhu cầu. Mỗi cụm trở thành một bài có ví dụ cụ thể.','Bạn lưu câu hỏi theo nguồn hay theo chủ đề?','Theo chủ đề, nhưng mình giữ thêm cột nguồn để tra lại.'],
[0,'Báo giá freelance theo giờ hay theo dự án?','Thảo luận','Mình muốn tính cả thời gian họp và số vòng sửa. Ai có cách giải thích phạm vi công việc rõ ràng với khách mới?','Ghi số vòng sửa và thời hạn phản hồi trong báo giá.','Mình tách phần phát sinh để khách dễ quyết định.'],
[0,'Xây newsletter đầu tiên với danh sách 30 người','Chia sẻ','Mỗi tuần mình gửi một ví dụ triển khai và một câu hỏi để người đọc phản hồi. Sau bốn tuần mình sẽ tổng hợp chủ đề được quan tâm nhất.','Bạn có thể hỏi ngay lúc họ đăng ký về chủ đề muốn đọc.'],
[1,'Tuần 1 thử bán bộ template quản lý chi tiêu','Case study','Mình đã làm ba bản mẫu và nhờ năm người thử nhập chi tiêu. Ba người muốn có bản dùng trên điện thoại nên tuần tới mình sẽ sửa bảng.','Thử quan sát họ nhập giao dịch đầu tiên mất bao lâu.','Mình muốn xem cách bạn xử lý khoản chi định kỳ.'],
[1,'Một tháng nhận dự án viết nội dung ngoài giờ','Case study','Mình dành tối đa sáu giờ mỗi tuần và ghi lại thời gian đọc brief, viết, chỉnh sửa. Phần chỉnh sửa chiếm nhiều thời gian hơn dự tính.','Một dàn ý được duyệt sớm có thể giảm số lần sửa.'],
[1,'Thử 3 cách giới thiệu sản phẩm số','Case study','Mình dùng cùng một sản phẩm với ba cách giới thiệu: trước và sau, hướng dẫn nhanh, và trải nghiệm của khách thử. Mỗi cách có một đường dẫn riêng.','Theo dõi cả lượt nhấp lẫn tỷ lệ tải mẫu nhé.','Giữ nguyên giá trong thời gian thử sẽ dễ đọc kết quả hơn.'],
[2,'Mẫu bảng theo dõi thử nghiệm nội dung','Chia sẻ','Các cột mình dùng gồm ngày đăng, tiêu đề, định dạng, thời gian làm, lượt nhấp và ghi chú. Cuối tuần chọn một giả thuyết để thử tiếp.','Thêm cột chi phí nếu có chạy quảng cáo.'],
[2,'Checklist bàn giao dự án freelance','Chia sẻ','Danh sách gồm tệp nguồn, quyền truy cập, tài liệu hướng dẫn, người phụ trách và ngày chốt. Mình gửi checklist trước buổi bàn giao một hôm.','Có thể thêm danh sách tài khoản cần thu hồi quyền.'],
[2,'Mẫu brief một trang để thuê thiết kế','Chia sẻ','Ghi mục tiêu, đối tượng, kích thước, thời hạn, nội dung bắt buộc và cách duyệt. Đính kèm hai ví dụ để mô tả phong cách mong muốn.'],
[3,'Tìm bạn học SEO cùng vào tối thứ Tư','Thảo luận','Mỗi tuần chọn một bài để cùng góp ý về ý định tìm kiếm, tiêu đề và cấu trúc. Nhóm nhỏ khoảng ba đến bốn người.','Mình rảnh tối thứ Tư và có một blog mới để thực hành.','Có thể đổi bài trước buổi họp để mọi người đọc trước.'],
[3,'Chia sẻ góc làm việc tại nhà','Thảo luận','Mình mới bố trí lại bàn và để riêng một chỗ ghi các việc cần làm trong ngày. Mọi người thường sắp xếp lịch tập trung thế nào?','Mình tắt thông báo trong 45 phút đầu buổi sáng.'],
[3,'Bạn muốn học kỹ năng gì trong tháng tới?','Hỏi đáp','Mình muốn học dựng video ngắn và đặt mục tiêu hoàn thành bốn video. Còn mọi người?'],
[4,'Góp ý trang bán bộ tài liệu lập kế hoạch','Góp ý dự án','Trang đang có phần giới thiệu ngắn, ba ảnh xem trước và nút tải mẫu. Mình muốn biết thông tin nào còn thiếu trước khi người đọc quyết định.','Đưa ảnh xem trước lên gần nút tải mẫu.','Ghi rõ định dạng tệp và ứng dụng cần dùng.'],
[4,'Mẫu tính lợi nhuận cho sản phẩm số','Tài nguyên VIP','Bắt đầu từ doanh thu, trừ phí nền tảng, phí thanh toán, chi phí quảng bá và hoàn tiền. Theo dõi thêm số giờ để so sánh giữa các sản phẩm.','Nên có một hàng riêng cho chi phí phát sinh hằng tháng.'],
[4,'Góp ý quy trình nhận brief khách hàng mới','Góp ý dự án','Mình muốn rút ngắn bảng hỏi xuống còn năm mục: mục tiêu, đối tượng, tài liệu, người duyệt và thời hạn. Mọi người thấy còn thiếu gì?','Thêm khoảng ngân sách để chọn phạm vi phù hợp.']
];
const demoAuthors=['Bảo Linh','Tuấn Minh','Khánh Vy','Đức Nam','Mai Phương','Gia Huy','An Nhiên'];
function demoPosts(now){
 return demoTopics.map(([cat,title,tag,body,...comments],i)=>({
  id:'demo-'+(i+1),cat,title,tag,body,demo:true,author:demoAuthors[i%demoAuthors.length],
  time:now-(i+2)*2700000,views:37+(i*53)%441,
  replies:comments.map((body,j)=>({body,demo:true,author:demoAuthors[(i+j+2)%demoAuthors.length],time:now-(i+2)*2700000-j*60000}))
 }));
}
if(typeof module!=='undefined')module.exports.demoPosts=demoPosts;


