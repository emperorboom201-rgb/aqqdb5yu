const root = document.querySelector("#admin"),
  statusBox = document.querySelector("#admin-status");
const escapeHtml = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
let data,
  tab = "reports",
  query = "";
const tabs = { reports: "Báo cáo", posts: "Chủ đề", users: "Thành viên & VIP" };
const date = (value) => new Date(value).toLocaleDateString("vi-VN");
const request = boom.call;
function action(text, kind, ref, value) {
  return (
    '<button data-kind="' +
    kind +
    '" data-ref="' +
    escapeHtml(ref) +
    '" data-value="' +
    value +
    '">' +
    text +
    "</button>"
  );
}
function rows() {
  if (tab === "reports")
    return [...data.reports]
      .reverse()
      .map((r) => {
        const title = data.posts.find((p) => p.id === r.id)?.title;
        return (
          '<div class="row"><div class="row-main"><strong>' +
          escapeHtml(title || r.id) +
          '</strong><p class="copy">' +
          escapeHtml(r.reason) +
          '</p><span class="meta">' +
          escapeHtml(r.user) +
          " · " +
          date(r.time) +
          "</span></div>" +
          (r.resolved
            ? '<span class="tag">Đã xử lý</span>'
            : action("Đánh dấu đã xử lý", "report", r.index, true)) +
          "</div>"
        );
      })
      .join("");
  if (tab === "posts")
    return data.posts
      .map(
        (p) =>
          '<div class="row"><div class="row-main"><strong>' +
          escapeHtml(p.title) +
          '</strong><div class="meta">' +
          (p.hidden ? "Đang ẩn" : "Đang hiển thị") +
          " · " +
          (p.locked ? "Đã khóa" : "Cho phép bình luận") +
          '</div></div><div class="actions">' +
          action(p.hidden ? "Khôi phục" : "Ẩn bài", "hidden", p.id, !p.hidden) +
          action(
            p.locked ? "Mở bình luận" : "Khóa bình luận",
            "locked",
            p.id,
            !p.locked,
          ) +
          "</div></div>",
      )
      .join("");
  return data.users
    .filter((u) => u.name.toLowerCase().includes(query))
    .map((u) => {
      const history = u.history
        .map(
          (h) =>
            "<li>" +
            date(h.time) +
            " · " +
            (h.source === "admin"
              ? h.days
                ? "Quản trị cấp " + h.days + " ngày"
                : "Quản trị thu hồi VIP"
              : "Kích hoạt mô phỏng " + h.days + " ngày") +
            "</li>",
        )
        .join("");
      return (
        '<div class="row"><div class="row-main"><strong>' +
        escapeHtml(u.name) +
        '</strong><div class="meta">' +
        (u.admin ? "Quản trị viên · " : "") +
        (u.blocked ? "Đã khóa" : "Đang hoạt động") +
        " · " +
        (u.until > Date.now() ? "VIP đến " + date(u.until) : "Chưa có VIP") +
        "</div><details><summary>Lịch sử VIP</summary>" +
        (history ? "<ul>" + history + "</ul>" : "Chưa có giao dịch.") +
        '</details></div><div class="actions">' +
        (u.admin
          ? ""
          : action(
              u.blocked ? "Mở khóa" : "Khóa tài khoản",
              "blocked",
              u.key,
              !u.blocked,
            )) +
        action("Cấp 30 ngày", "vip", u.key, 30) +
        action("Cấp 365 ngày", "vip", u.key, 365) +
        (u.until > Date.now() ? action("Thu hồi VIP", "vip", u.key, 0) : "") +
        "</div></div>"
      );
    })
    .join("");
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
    "</div>" +
    (tab === "users"
      ? '<div class="article"><label>Tìm thành viên<input id="query" type="search" value="' +
        escapeHtml(query) +
        '"></label></div>'
      : "") +
    '<div id="rows"></div>';
  renderRows();
}
function renderRows() {
  document.querySelector("#rows").innerHTML =
    rows() || '<p class="article">Không có mục nào.</p>';
}
root.addEventListener("input", (event) => {
  if (event.target.id === "query") {
    query = event.target.value.toLowerCase();
    renderRows();
  }
});
root.addEventListener("click", async (event) => {
  const b = event.target.closest("button");
  if (!b) return;
  if (b.dataset.tab) {
    tab = b.dataset.tab;
    render();
    return;
  }
  const { kind, ref, value } = b.dataset;
  if (!kind) return;
  b.disabled = true;
  try {
    const locator =
      kind === "report"
        ? { index: ref }
        : ["hidden", "locked"].includes(kind)
          ? { id: ref }
          : { key: ref };
    await request("moderate", { kind, ...locator, value: JSON.parse(value) });
    data = await request("admin");
    render();
    statusBox.textContent = "Đã lưu thay đổi.";
  } catch (error) {
    statusBox.textContent = error.message;
    b.disabled = false;
  }
});
request("admin")
  .then((result) => {
    data = result;
    render();
  })
  .catch((error) => {
    root.innerHTML =
      '<p class="article">' +
      escapeHtml(error.message) +
      ' <a class="secondary" href="/">Về diễn đàn để đăng nhập</a></p>';
  });
