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
    notice("Tài khoản đã bị khóa.");
  }
  render();
  if (state.needsName) chooseName();
}
function chooseName(after) {
  dialog(
    '<h2>Tạo hồ sơ</h2><form><label>Tên thành viên<input name="username" required minlength="3" maxlength="30"></label><button class="primary" type="submit">Lưu tên</button></form>',
    async (values) => {
      await api("join", values);
      $("#modal").close();
      await refresh();
      after?.();
    },
  );
}
function notice(message) {
  const box = $("#notice");
  box.textContent = message;
  box.style.display = "block";
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => (box.style.display = "none"), 4200);
}
function dialog(html, submit) {
  $("#modal-content").innerHTML = html;
  const form = $("#modal form");
  if (form)
    form.onsubmit = async (ev) => {
      ev.preventDefault();
      const button = form.querySelector("[type=submit]");
      button.disabled = true;
      try {
        await submit(Object.fromEntries(new FormData(form)));
      } catch (err) {
        const info = document.createElement("p");
        info.textContent = err.message;
        form.append(info);
      } finally {
        button.disabled = false;
      }
    };
  if (!$("#modal").open) $("#modal").showModal();
}
function auth(register = false, after) {
  if (state.needsName) return chooseName(after);
  dialog(
    '<h2>Đăng nhập hoặc đăng ký</h2><form><label>Email<input name="email" type="email" required autocomplete="email"></label><button class="primary" type="submit">Gửi mã qua email</button></form>',
    async ({ email }) => {
      const token = await boom.account.createEmailToken({
        userId: Appwrite.ID.unique(),
        email: email.trim(),
      });
      dialog(
        '<h2>Kiểm tra email</h2><form><label>Mã xác nhận<input required autocomplete="one-time-code" name="code"></label><button class="primary" type="submit">Xác nhận</button></form>',
        async ({ code }) => {
          await boom.account.createSession({
            userId: token.userId,
            secret: code.trim(),
          });
          $("#modal").close();
          await refresh();
          if (state.needsName) chooseName(after);
          else after?.();
        },
      );
    },
  );
}
function member(action) {
  if (state.user) action();
  else auth(false, action);
}
const categorySlugs = [
  "kiem-tien-online",
  "nhat-ky-thuc-chien",
  "kho-tai-nguyen",
  "quan-nuoc-mmo",
  "khu-vip",
];
function categoryPath(index) {
  return "/chuyen-muc/" + categorySlugs[index];
}
function readRoute() {
  const [, section, slug] = location.hash.slice(1).split("/");
  category = section === "chuyen-muc" ? categorySlugs.indexOf(slug) : null;
  current = section === "chu-de" ? slug : null;
  view =
    section === "vip"
      ? "vip"
      : section === "ho-so"
        ? "profile"
        : section === "chu-de"
          ? "post"
          : "home";
  tab = 0;
}
function go(next, cat = null, id = null) {
  const path =
    next === "vip"
      ? "/vip"
      : next === "profile"
        ? "/ho-so"
        : next === "post"
          ? "/chu-de/" + encodeURIComponent(id)
          : cat === null
            ? "/"
            : categoryPath(cat);
  history.pushState(null, "", "/#" + path);
  readRoute();
  render();
  window.scrollTo({ top: 0, behavior: "instant" });
}
window.addEventListener("hashchange", () => {
  readRoute();
  render();
});
function composer() {
  member(() => {
    const allowed = cats
      .map((name, index) => ({ name, index }))
      .filter(({ index }) => index !== 4 || state.user.vip);
    dialog(
      '<h2>Đăng chủ đề</h2><form><label>Tiêu đề<input name="title" required maxlength="150"></label><label>Chuyên mục<select name="cat">' +
        allowed
          .map(
            ({ name: c, index: i }) =>
              '<option value="' +
              i +
              '" ' +
              (category === i ? "selected" : "") +
              ">" +
              c +
              "</option>",
          )
          .join("") +
        '</select></label><label>Nhãn<select name="tag">' +
        [
          "Hỏi đáp",
          "Chia sẻ",
          "Case study",
          ...(state.user.vip ? ["Góp ý dự án"] : []),
        ]
          .map((s) => "<option>" + s + "</option>")
          .join("") +
        '</select></label><label>Nội dung<textarea name="body" required maxlength="10000"></textarea></label><label>Tệp đính kèm (tối đa ' +
        (state.user.vip ? "1 MB" : "100 KB") +
        ')<input name="file" type="file"></label><button class="primary" type="submit">Đăng bài</button></form>',
      async (values) => {
        const file = values.file;
        delete values.file;
        if (file.size) {
          if (file.size > (state.user.vip ? 1048576 : 102400))
            throw Error("Tệp vượt quá dung lượng cho phép.");
          values.fileName = file.name;
          values.file = await new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result.split(",")[1]);
            reader.onerror = reject;
            reader.readAsDataURL(file);
          });
        }
        const result = await api("post", values);
        $("#modal").close();
        await refresh();
        go("post", null, result.id);
      },
    );
  });
}
function vipPage() {
  const user = state.user;
  const benefits = [
    [
      "Huy hiệu VIP",
      "Hiển thị cạnh tên của thành viên VIP trên hồ sơ, bài viết và bình luận.",
    ],
    [
      "Khu thảo luận và tài nguyên riêng",
      "Mở các chủ đề và tài liệu dành cho thành viên VIP.",
    ],
    ["Góp ý dự án", "Đăng dự án MMO trong khu VIP để nhận phản hồi."],
    [
      "Tệp đính kèm đến 1 MB",
      "Chia sẻ tài liệu dung lượng lớn hơn khi đăng chủ đề.",
    ],
    ["Tùy chỉnh hồ sơ", "Chọn màu ảnh bìa và đặt chữ ký cá nhân."],
    ["Ẩn quảng cáo", "Duyệt diễn đàn mà không hiển thị quảng cáo tài trợ."],
  ];
  const plans = [
    [30, 99000, "Dùng thử quyền lợi trong một tháng."],
    [365, 799000, "Sử dụng quyền lợi trọn một năm."],
  ];
  return (
    '<section class="box vip-page" aria-labelledby="vip-title"><div class="vip-intro"><div class="vip-label">BOOMDIGITAL / VIP</div><h2 id="vip-title">Thành viên VIP</h2><p>Cả hai gói có cùng quyền lợi. Chọn kỳ hạn phù hợp với bạn.</p>' +
    (user
      ? '<div class="vip-status"><span>' +
        (user.vip
          ? "VIP có hiệu lực đến <strong>" + date(user.until) + "</strong>"
          : "Gói của bạn: <strong>Thành viên thường</strong>") +
        '</span><button class="link" data-view="profile">VIP của tôi ↗</button></div>'
      : "") +
    '</div><div class="vip-details"><h3>Chọn kỳ hạn</h3><div class="plans">' +
    plans
      .map(
        ([days, price, description]) =>
          '<article class="plan' +
          (days === 365 ? " plan-year" : "") +
          '"><h4>' +
          days +
          ' ngày</h4><div class="plan-price">' +
          money(price) +
          "</div><p>" +
          description +
          '</p><button class="' +
          (days === 365 ? "primary" : "") +
          '" data-buy="' +
          days +
          '">' +
          (user?.vip ? "Gia hạn" : "Chọn gói") +
          " " +
          days +
          " ngày</button></article>",
      )
      .join("") +
    '</div><p class="vip-payment-note">Giá minh họa · Quản trị viên cấp VIP.</p><h3>Quyền lợi của cả hai gói</h3><ul class="vip-benefits">' +
    benefits
      .map(
        ([title, description]) =>
          '<li><span class="benefit-mark" aria-hidden="true">✓</span><div><strong>' +
          title +
          "</strong><p>" +
          description +
          "</p></div></li>",
      )
      .join("") +
    "</ul></div></section>"
  );
}
function profile() {
  const u = state.user;
  if (!u)
    return '<section class="box article"><button data-auth>Đăng nhập</button></section>';
  const cover = u.vip
    ? { green: "#274a33", violet: "#493160", blue: "#23445f" }[u.cover] ||
      "#274a33"
    : "#202636";
  return (
    '<section class="box"><div class="article" style="background:' +
    cover +
    '"><h2>' +
    e(u.name) +
    " " +
    memberMark(u) +
    "</h2>" +
    (u.vip ? "<p>" + e(u.signature) + "</p>" : "") +
    '</div><div class="article"><h3>VIP của tôi</h3><p>' +
    (u.vip
      ? "Có hiệu lực đến " + date(u.until)
      : "Chưa có gói VIP còn hiệu lực.") +
    '</p><div class="actions"><button data-view="vip">Xem gói VIP</button>' +
    (u.vip ? '<button id="edit-profile">Tùy chỉnh hồ sơ</button>' : "") +
    "" +
    (u.admin ? '<a class="secondary" href="/admin.html">Quản trị</a>' : " ") +
    '<button id="logout">Đăng xuất</button></div><h3 class="reply">Lịch sử VIP</h3>' +
    (u.history
      .map(
        (h) =>
          "<p>" +
          date(h.time) +
          " · " +
          (h.source === "admin"
            ? h.days
              ? "Quản trị cấp " + h.days + " ngày"
              : "Quản trị thu hồi VIP"
            : "Kích hoạt thử " + h.days + " ngày") +
          (h.until ? " · đến " + date(h.until) : "") +
          "</p>",
      )
      .join("") || "<p>Chưa có giao dịch.</p>") +
    '<h3 class="reply">Chủ đề đang theo dõi</h3>' +
    (state.posts
      .filter((p) => u.following.includes(p.id))
      .map(
        (p) =>
          '<p><a class="link topic-link" href="/#/chu-de/' +
          e(p.id) +
          '">' +
          e(p.title) +
          "</a></p>",
      )
      .join("") || "<p>Chưa có chủ đề.</p>") +
    "</div></section>"
  );
}
function postPage() {
  const p = state.posts.find((p) => p.id === current);
  if (!p)
    return '<section class="box article">Chủ đề không khả dụng. <button data-view="home">Về diễn đàn</button></section>';
  return (
    '<section class="box article"><button class="link meta" data-cat="' +
    e(cats[p.cat]) +
    '">← ' +
    e(cats[p.cat]) +
    "</button><h2>" +
    e(p.title) +
    '</h2><div class="meta">' +
    e(p.author) +
    " " +
    memberMark(p) +
    (p.demo ? " " + demoBadge : "") +
    " · " +
    e(p.tag) +
    '</div><p class="copy">' +
    e(p.body) +
    "</p>" +
    (p.signature ? '<p class="meta">' + e(p.signature) + "</p>" : "") +
    (p.attachment
      ? '<p><button id="download">↓ ' + e(p.attachment.name) + "</button></p>"
      : "") +
    '<div class="actions"><button id="follow">' +
    (state.user?.following.includes(p.id) ? "Bỏ theo dõi" : "Theo dõi") +
    '</button><button id="report">Báo cáo</button></div><h3 class="reply">Bình luận (' +
    p.replies.length +
    ")</h3>" +
    p.replies
      .map(
        (r) =>
          '<div class="reply"><strong>' +
          e(r.author) +
          "</strong> " +
          memberMark(r) +
          (r.demo ? " " + demoBadge : "") +
          ' <span class="meta">' +
          date(r.time) +
          '</span><p class="copy">' +
          e(r.body) +
          "</p>" +
          (r.signature ? '<p class="meta">' + e(r.signature) + "</p>" : "") +
          "</div>",
      )
      .join("") +
    (p.locked
      ? "<p>Chủ đề đã khóa bình luận.</p>"
      : state.user
        ? '<form id="reply" class="reply"><label>Bình luận<textarea name="body" maxlength="6000" required></textarea></label><div><button class="primary" type="submit">Gửi bình luận</button></div></form>'
        : "<p><button data-auth>Đăng nhập để bình luận</button></p>") +
    "</section>"
  );
}
function listing() {
  const posts = state.posts.filter(
    (p) =>
      (category === null || category === p.cat) &&
      (tab !== 2 || !p.replies.length),
  );
  posts.sort(
    (a, b) =>
      (tab === 1 ? b.replies.length - a.replies.length : 0) || b.time - a.time,
  );
  const rows = posts
    .map((p) => {
      const views = p.demo && p.views ? p.views : null;
      return (
        '<div class="row"><span class="avatar" aria-hidden="true">' +
        e(p.author[0]) +
        '</span><div class="row-main"><a class="link topic-link" href="/#/chu-de/' +
        e(p.id) +
        '">' +
        e(p.title) +
        '</a><div class="meta"><span>' +
        e(cats[p.cat]) +
        " · " +
        e(p.author) +
        " " +
        memberMark(p) +
        " · " +
        date(p.time) +
        "</span> " +
        (p.demo ? demoBadge : "") +
        '</div></div><span class="tag topic-tag">' +
        e(p.tag) +
        '</span><span class="count"><span title="' +
        (views === null ? "Chưa có số lượt xem" : "Lượt xem mô phỏng") +
        '">' +
        eyeIcon +
        " <span>" +
        (views === null ? "—" : views) +
        '</span></span><span title="Bình luận">' +
        commentIcon +
        " <span>" +
        p.replies.length +
        "</span></span></span></div>"
      );
    })
    .join("");
  return (
    '<section class="box topic-feed"><div class="section-head"><h2>' +
    e(category === null ? "Thảo luận diễn đàn" : cats[category]) +
    '</h2><button class="primary" id="new-post">Đăng chủ đề</button></div><div class="tabs">' +
    ["Mới nhất", "Sôi nổi", "Chưa có trả lời"]
      .map(
        (name, i) =>
          '<button class="' +
          (tab === i ? "active" : "") +
          '" data-tab="' +
          i +
          '">' +
          name +
          "</button>",
      )
      .join("") +
    "</div>" +
    (rows || '<p class="article">Chưa có chủ đề phù hợp.</p>') +
    "</section>"
  );
}
function render() {
  $("#hero").hidden = !(view === "home" && category === null);
  $("#forum").classList.toggle(
    "standalone",
    view === "vip" || view === "profile",
  );
  const title =
    view === "vip"
      ? "Thành viên VIP"
      : view === "profile"
        ? "Hồ sơ"
        : view === "post"
          ? state.posts.find((p) => p.id === current)?.title || "Chủ đề"
          : category === null
            ? "Diễn đàn MMO"
            : cats[category];
  document.title = title + " · BOOMDIGITAL";
  const u = state.user;
  $("#account").innerHTML = u ? e(u.name) + " " + memberMark(u) : "Đăng nhập";
  $("#ads").innerHTML = (state.ads || [])
    .map(
      (ad) =>
        '<a rel="sponsored noopener" href="' +
        e(ad.url) +
        '">' +
        e(ad.title) +
        "</a>",
    )
    .join(" ");
  $("#promo").hidden = !!u?.vip;
  $("#categories").innerHTML = cats
    .map(
      (c, i) =>
        '<button class="category" data-cat="' +
        e(c) +
        '"><span class="icon">' +
        icons[i] +
        "</span>" +
        e(c) +
        '<span class="meta">' +
        (i === 4 && !u?.vip
          ? "VIP"
          : state.posts.filter((p) => p.cat === i).length) +
        "</span></button>",
    )
    .join("");
  if (view === "home" && category === 4 && !u?.vip) {
    $("#content").innerHTML =
      '<section class="box article"><h2>Khu VIP</h2><p>Chuyên mục dành cho thành viên VIP.</p><a class="secondary" href="/#/vip">Xem gói VIP ↗</a></section>';
    return;
  }
  $("#content").innerHTML =
    view === "vip"
      ? vipPage()
      : view === "profile"
        ? profile()
        : view === "post"
          ? postPage()
          : listing();
  const reply = $("#reply");
  if (reply)
    reply.onsubmit = async (event) => {
      event.preventDefault();
      const button = reply.querySelector("button");
      button.disabled = true;
      try {
        await api("reply", {
          id: current,
          body: new FormData(reply).get("body"),
        });
        await refresh();
      } catch (err) {
        notice(err.message);
      } finally {
        button.disabled = false;
      }
    };
}
document.addEventListener("click", async (event) => {
  const b = event.target.closest("button");
  if (!b) return;
  try {
    if (b.id === "download") {
      const file = await api("download", { id: current });
      const a = document.createElement("a");
      a.download = file.name;
      a.href = "data:application/octet-stream;base64," + file.data;
      a.click();
    } else if (b.matches(".close")) $("#modal").close();
    else if (b.dataset.view) go(b.dataset.view);
    else if (b.dataset.cat) {
      const i = cats.indexOf(b.dataset.cat);
      go("home", i);
    } else if (b.dataset.post) go("post", null, b.dataset.post);
    else if (b.dataset.tab !== undefined) {
      tab = Number(b.dataset.tab);
      render();
    } else if (b.dataset.auth !== undefined) auth();
    else if (b.dataset.buy)
      notice("Liên hệ quản trị viên để kích hoạt gói VIP.");
    else if (["hero-post", "new-post"].includes(b.id)) composer();
    else if (b.id === "account") state.user ? go("profile") : auth();
    else if (b.id === "logout") {
      await api("logout", {});
      await refresh();
      go("home");
    } else if (b.id === "follow")
      member(async () => {
        try {
          await api("follow", { id: current });
          await refresh();
        } catch (err) {
          notice(err.message);
        }
      });
    else if (b.id === "report")
      member(() =>
        dialog(
          '<h2>Báo cáo chủ đề</h2><form><label>Lý do<textarea name="reason" maxlength="500" required></textarea></label><button class="primary" type="submit">Gửi báo cáo</button></form>',
          async (values) => {
            await api("report", { id: current, ...values });
            $("#modal").close();
            notice("Đã ghi nhận báo cáo.");
          },
        ),
      );
    else if (b.id === "edit-profile") {
      dialog(
        '<h2>Tùy chỉnh hồ sơ</h2><form><label>Màu ảnh bìa<select name="cover"><option value="green">Xanh lá</option><option value="violet">Tím</option><option value="blue">Xanh dương</option></select></label><label>Chữ ký<input name="signature" maxlength="100" value="' +
          e(state.user.signature) +
          '"></label><button class="primary" type="submit">Lưu hồ sơ</button></form>',
        async (values) => {
          await api("profile", values);
          $("#modal").close();
          await refresh();
        },
      );
      $("#modal select").value = state.user.cover || "green";
    }
  } catch (err) {
    notice(err.message);
  }
});
readRoute();
refresh().catch((err) => notice(err.message));
