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
