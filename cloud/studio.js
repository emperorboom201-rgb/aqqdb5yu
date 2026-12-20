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
            esc(j.id) +
            '">Hủy lịch</button>';
        else if (j.status === "ready")
          controls =
            "<label>Nội dung để sao chép<textarea readonly>" +
            esc(j.body) +
            '</textarea></label><button data-kind="sent" data-id="' +
            esc(j.id) +
            '">Đánh dấu đã đăng</button>';
        return (
          '<section class="reply"><strong>' +
          esc(j.title) +
          "</strong>" +
          state +
          controls +
          "</section>"
        );
      })
      .join("")
  );
}
function customers() {
  return (
    '<h2>Khách hàng</h2><p>Email được chuẩn hóa và dùng để cập nhật liên hệ trùng.</p><form data-kind="customer"><label>Tên<input name="name" required maxlength="120"></label><label>Email<input name="email" type="email" required maxlength="254"></label><label>Ghi chú<textarea name="note" maxlength="500"></textarea></label><button class="primary" type="submit">Lưu khách hàng</button></form><h3 class="reply">Liên hệ</h3>' +
    data.customers
      .map(
        (c) =>
          '<div class="reply"><strong>' +
          esc(c.name) +
          "</strong> · " +
          esc(c.email) +
          '<p class="copy">' +
          esc(c.note) +
          "</p></div>",
      )
      .join("")
  );
}
function ads() {
  return (
    '<h2>Quảng cáo tài trợ</h2><p>Quảng cáo đang bật xuất hiện ở cột bên diễn đàn cho khách và thành viên thường. Gói VIP sử dụng luồng kích hoạt thử hiện tại.</p><form data-kind="ad"><label>Tiêu đề<input name="title" required maxlength="100"></label><label>Liên kết<input name="url" type="url" required maxlength="1000"></label><button class="primary" type="submit">Thêm quảng cáo</button></form>' +
    data.ads
      .map(
        (ad) =>
          '<div class="row"><div class="row-main"><strong>' +
          esc(ad.title) +
          '</strong><div class="meta">' +
          (ad.active ? "Đang hiển thị" : "Đã ẩn") +
          '</div></div><button data-kind="ad-toggle" data-id="' +
          esc(ad.id) +
          '">' +
          (ad.active ? "Tắt" : "Bật") +
          "</button></div>",
      )
      .join("")
  );
}
function render() {
  root.innerHTML =
    '<div class="tabs" style="padding-top:12px">' +
    Object.entries(tabs)
      .map(
        ([key, label]) =>
          '<button class="' +
          (tab === key ? "active" : "") +
          '" data-tab="' +
          key +
          '">' +
          label +
          "</button>",
      )
      .join("") +
    '</div><div class="article">' +
    { content, customers, ads }[tab]() +
    "</div>";
}
async function submit(button, body) {
  button.disabled = true;
  try {
    await request(body);
    data = await request();
    render();
    statusBox.textContent = "Đã lưu thay đổi.";
  } catch (error) {
    statusBox.textContent = error.message;
    button.disabled = false;
  }
}
root.addEventListener("submit", (event) => {
  event.preventDefault();
  const form = event.target,
    body = Object.fromEntries(new FormData(form));
  if (form.dataset.kind === "schedule") {
    body.when = Date.parse(body.when);
    body.cat = Number(body.cat || 0);
  }
  submit(event.submitter, {
    ...body,
    kind: form.dataset.kind,
    id: form.dataset.id,
  });
});
root.addEventListener("click", (event) => {
  const button = event.target.closest(
    'button[type="button"],button:not([type])',
  );
  if (!button) return;
  if (button.dataset.tab) {
    tab = button.dataset.tab;
    render();
  } else if (button.dataset.kind)
    submit(button, { kind: button.dataset.kind, id: button.dataset.id });
});
request()
  .then((result) => {
    data = result;
    render();
  })
  .catch((error) => {
    root.innerHTML = '<p class="article">' + esc(error.message) + "</p>";
  });
