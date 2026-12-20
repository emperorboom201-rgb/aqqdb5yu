const root = document.querySelector("#studio"),
  statusBox = document.querySelector("#status");
const esc = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const when = (value) => new Date(value).toLocaleString("vi-VN");
const tabs = { content: "Nội dung", customers: "Khách hàng", ads: "Quảng cáo" };
const states = {
  draft: "Bản nháp",
  scheduled: "Đã lên lịch",
  published: "Đã đăng trên diễn đàn",
  ready: "Sẵn sàng đăng thủ công",
  sent: "Đã đánh dấu đăng",
};
let data,
  tab = "content";
const request = (body) => boom.call("studio", body);
function content() {
  return (
    '<h2>Nội dung và lịch đăng</h2><p>Tạo bản nháp từ nội dung nguồn, duyệt rồi lên lịch đăng trên diễn đàn. Bài mạng xã hội được chuẩn bị trong hàng đợi để sao chép và đăng thủ công.</p><form data-kind="draft"><label>Tiêu đề<input name="title" required maxlength="150"></label><label>Nội dung nguồn<textarea name="brief" required maxlength="2000"></textarea></label><label>Độc giả<input name="audience" maxlength="120"></label><label>Lời kêu gọi hành động<input name="cta" maxlength="300"></label><label>Kênh<select name="channel"><option value="forum">Diễn đàn</option><option value="social">Mạng xã hội</option></select></label><label><span><input style="width:auto" name="useAi" type="checkbox"> Dùng AI viết bản nháp (gửi nội dung nguồn tới OpenAI)</span></label><button type="submit" class="primary">Tạo bản nháp</button></form><h3 class="reply">Hàng đợi</h3>' +
    data.jobs
      .map((j) => {
        const state =
          '<p class="meta">' +
          states[j.status] +
          " · " +
          (j.channel === "forum" ? "Diễn đàn" : "Mạng xã hội") +
          (j.when ? " · " + when(j.when) : "") +
          "</p>";
        let controls = "";
        if (j.status === "draft")
          controls =
            '<form data-kind="schedule" data-id="' +
            esc(j.id) +
            '"><label>Nội dung đã duyệt<textarea name="body" required maxlength="10000">' +
            esc(j.body) +
            '</textarea></label><label>Thời gian đăng (giờ địa phương)<input name="when" type="datetime-local" required></label>' +
            (j.channel === "forum"
              ? '<label>Chuyên mục<select name="cat"><option value="0">Kiếm tiền online</option><option value="1">Nhật ký thực chiến</option><option value="2">Kho tài nguyên</option><option value="3">Quán nước MMO</option><option value="4">Khu VIP</option></select></label>'
              : "") +
            '<button type="submit">Duyệt và lên lịch</button></form>';
        else if (j.status === "scheduled")
          controls =
            '<button data-kind="cancel" data-id="' +
