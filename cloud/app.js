const $ = (s) => document.querySelector(s);
const e = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const date = (t) => new Date(t).toLocaleDateString("vi-VN");
const money = (n) => n.toLocaleString("vi-VN") + " đ";
const demoBadge = '<span class="tag">Mô phỏng</span>';
const badge = '<span class="badge">VIP</span>';
const adminCheck =
  '<span class="admin-check" role="img" aria-label="Quản trị viên" title="Quản trị viên"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="m10 1 2.3 2 3-.1 1 2.8 2.6 1.6-.8 2.7.8 2.7-2.6 1.6-1 2.8-3-.1-2.3 2-2.3-2-3 .1-1-2.8L1.1 13l.8-3-.8-2.7 2.6-1.6 1-2.8 3 .1z" fill="currentColor"/><path d="m6.4 10 2.2 2.2 4.9-5" fill="none" stroke="white" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg></span>';
const memberMark = (member) =>
  member.admin ? adminCheck : member.vip ? badge : "";
let state = { posts: [], user: null },
  view = "home",
  category = null,
  tab = 0,
  current = null,
  noticeTimer;
const lineIcon = (shape) =>
  '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' +
  shape +
  "</svg>";
const icons = [
  lineIcon('<path d="m3 17 6-6 4 4 8-8m-6 0h6v6"/>'),
  lineIcon(
    '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M8 3v4m8-4v4M4 10h16m-11 4h6"/>',
  ),
  lineIcon('<path d="M3 7h7l2 2h9v11H3z"/>'),
  lineIcon(
    '<path d="M20 11a7 7 0 0 1-7 7H6l-3 3V11a7 7 0 1 1 14 0"/><path d="M8 11h4"/>',
  ),
  lineIcon(
    '<path d="m12 3 7 3v5c0 4-2.5 7.5-7 10-4.5-2.5-7-6-7-10V6z"/><path d="m9 12 2 2 4-4"/>',
  ),
];
const eyeIcon = lineIcon(
  '<path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="2.5"/>',
);
const commentIcon = lineIcon('<path d="M4 5h16v11H9l-5 4z"/>');
const api = boom.call;
async function refresh() {
  state = await api("state");
  if (state.blocked) {
    await api("logout");
