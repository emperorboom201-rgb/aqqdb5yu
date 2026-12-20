const { randomUUID } = require("node:crypto");
const clean = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");
function fail(message, status = 400) {
  throw Object.assign(Error(message), { status });
}
const check = (test, message = "Không có quyền thực hiện.") => {
  if (!test) fail(message, 403);
};
const parse = (v) => JSON.parse(v || "{}");
const env = process.env;
module.exports = async ({ req, res, error }) => {
  try {
    const headers = req.headers;
    const project = env.APPWRITE_FUNCTION_PROJECT_ID;
    const endpoint = (env.APPWRITE_FUNCTION_API_ENDPOINT || "").replace(
      /\/$/,
      "",
    );
    const key = headers["x-appwrite-key"];
    if (!project || !endpoint || !key)
      throw Error("Missing function credentials");
    const jwt = headers["x-appwrite-user-jwt"];
    async function api(path, method = "GET", data, auth = false) {
      const form = data instanceof FormData;
      const response = await fetch(endpoint + path, {
        method,
        headers: {
          "X-Appwrite-Project": project,
          ...(auth ? { "X-Appwrite-JWT": jwt } : { "X-Appwrite-Key": key }),
          ...(!form && { "Content-Type": "application/json" }),
        },
        body: form ? data : JSON.stringify(data),
      });
      if (auth && path === "/account" && response.status === 401) {
        // Only the public feed may fall back to an anonymous session.
        if (action === "state") return null;
        fail("Phiên đăng nhập không hợp lệ. Vui lòng đăng nhập lại.", 401);
      }
      if (!response.ok) {
        const type = (await response.json().catch(() => ({}))).type;
        if (response.status === 409) fail("Tên hoặc bản ghi đã tồn tại.", 409);
        if (
          response.status === 404 &&
          ["row_not_found", "document_not_found"].includes(type)
        )
          return null;
        throw Error(
          method +
            " " +
            path.split("?")[0] +
            " " +
            response.status +
            " " +
            type,
        );
      }
      if (path.endsWith("/download"))
        return Buffer.from(await response.arrayBuffer()).toString("base64");
      return response.status === 204 ? {} : response.json();
    }
    const dbPath =
      "/tablesdb/" + encodeURIComponent(env.APPWRITE_DATABASE_ID) + "/tables/";
    const rows = (table) => dbPath + encodeURIComponent(table) + "/rows";
    const M = env.APPWRITE_MEMBERS_TABLE_ID || "members",
      P = env.APPWRITE_POSTS_TABLE_ID || "posts",
      C = env.APPWRITE_COMMENTS_TABLE_ID || "comments",
      X = env.BOOM_EXTRA_TABLE_ID || "extra";
    const files =
      "/storage/buckets/" +
      encodeURIComponent(env.BOOM_BUCKET_ID || "attachments") +
      "/files";
    const row = (table, id) => {
      check(
        typeof id === "string" && /^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,35}$/.test(id),
      );
      return rows(table) + "/" + id;
    };
    const get = (t, id) => api(row(t, id));
    const add = (t, id, data) =>
      api(rows(t), "POST", { rowId: id, data, permissions: [] });
    const patch = (t, id, data) => api(row(t, id), "PATCH", { data });
    async function list(t) {
      const all = [];
      for (;;) {
        const params = new URLSearchParams();
        params.append(
          "queries[]",
          JSON.stringify({ method: "limit", values: [100] }),
        );
        if (all.length)
          params.append(
            "queries[]",
            JSON.stringify({ method: "cursorAfter", values: [all.at(-1).$id] }),
          );
        const result = await api(rows(t) + "?" + params);
        all.push(...result.rows);
        if (result.rows.length < 100) return all;
      }
    }
    const scheduled = headers["x-appwrite-trigger"] === "schedule";
    const { action, data = {} } = scheduled
      ? { action: "tick" }
      : req.bodyJson || {};
    const ok = (obj = { ok: true }) => res.json(obj);
    const account = jwt ? await api("/account", "GET", undefined, true) : null;
    const uid = account?.$id;
    const me = uid ? await get(M, uid) : null;
    const admin = !!me?.isAdmin;
    const vip = (m) => Date.parse(m?.vipUntil) > Date.now();
    const profile = (m) => ({
      history: [],
      following: [],
      signature: "",
      cover: "green",
      ...parse(m?.profile),
    });
    if (me?.blocked && action === "state")
      return ok({ blocked: true, posts: [], user: null, ads: [] });
    if (me?.blocked) fail("Tài khoản đã bị khóa.", 403);
    if (action === "join") {
      check(uid && account.emailVerification && !me);
      const username = clean(data.username, 30).normalize("NFC");
      check(
        /^[\p{L}\p{M}0-9_. -]{3,30}$/u.test(username),
        "Tên phải có 3–30 ký tự hợp lệ.",
      );
      await add(M, uid, {
        username,
        usernameKey: username.toLowerCase(),
        isAdmin: false,
      });
      return ok();
    }
    if (action !== "state" && !scheduled)
      check(me, "Hãy đăng nhập và tạo hồ sơ.");
    if (action === "state" || action === "admin") {
      if (action === "admin") check(admin);
      const [members, posts, extra] = await Promise.all([
        list(M),
        list(P),
        list(X),
      ]);
      if (action === "admin")
        return ok({
          users: members.map((m) => ({
            key: m.$id,
            name: m.username,
            admin: m.isAdmin,
            until: Date.parse(m.vipUntil) || 0,
            blocked: m.blocked,
            history: profile(m).history,
          })),
          posts: posts.map((p) => ({
            id: p.$id,
            title: p.title,
            hidden: p.hidden,
            locked: p.locked,
          })),
          reports: extra
            .filter((x) => x.kind === "report")
            .map((x) => ({ ...parse(x.payload), index: x.$id })),
        });
      const people = new Map(members.map((m) => [m.$id, m]));
      function display(id) {
        const m = people.get(id);
        if (!m || m.blocked) return { author: "Thành viên" };
        return {
          author: m.username,
          vip: vip(m),
          admin: m.isAdmin,
          signature: vip(m) ? profile(m).signature : "",
        };
      }
      const visible = new Map(
        posts
          .filter((p) => !p.hidden && (p.category !== 4 || vip(me) || admin))
          .map((p) => [
            p.$id,
            {
              id: p.$id,
              title: p.title,
              cat: p.category,
              body: p.body,
              tag: p.tag || "Thảo luận",
              locked: p.locked,
              time: Date.parse(p.$createdAt),
              ...display(p.authorId),
              attachment: p.fileName ? { name: p.fileName } : null,
              replies: [],
            },
          ]),
      );
      for (const r of await list(C)) {
        const p = visible.get(r.postId);
        if (!p) continue;
        const time = Date.parse(r.$createdAt);
        p.time = Math.max(p.time, time);
        p.replies.push({ time, body: r.body, ...display(r.authorId) });
      }
      const studio = parse(extra.find((x) => x.$id === "studio")?.payload);
      return ok({
        user: me
          ? {
              ...profile(me),
              name: me.username,
              admin,
              vip: vip(me),
              until: Date.parse(me.vipUntil) || 0,
            }
          : null,
        needsName: !!uid && !me,
        posts: [...visible.values()],
        ads: vip(me) ? [] : (studio.ads || []).filter((a) => a.active),
      });
    }
    if (action === "moderate") {
      check(admin);
      const { kind, value } = data;
      if (kind === "report") {
        const r = await get(X, data.index);
        check(r?.kind === "report");
        await patch(X, r.$id, {
          payload: JSON.stringify({ ...parse(r.payload), resolved: true }),
        });
      } else if (["locked", "hidden"].includes(kind)) {
        await patch(P, data.id, { [kind]: value === true });
      } else {
        const target = await get(M, data.key);
        check(target);
        const info = profile(target),
          changes = {};
        if (kind === "blocked" && !target.isAdmin)
          changes.blocked = value === true;
        else if (kind === "vip" && [0, 30, 365].includes(value)) {
          const until = value
            ? Math.max(Date.now(), Date.parse(target.vipUntil) || 0) +
              value * 86400000
            : 0;
          changes.vipUntil = until ? new Date(until).toISOString() : null;
          info.history.unshift({
            time: Date.now(),
            source: "admin",
            days: value,
            until,
          });
        } else fail("Thao tác không hợp lệ.");
        await patch(M, target.$id, {
          ...changes,
          profile: JSON.stringify(info),
        });
      }
      return ok();
    }
    if (action === "post") {
      const title = clean(data.title, 150),
        body = clean(data.body, 10000),
        category = Number(data.cat);
      check(
        title && body && [0, 1, 2, 3, 4].includes(category),
        "Thiếu tiêu đề, nội dung hoặc chuyên mục.",
      );
      check(category !== 4 || vip(me) || admin);
      const id = randomUUID(),
        post = {
          title,
          body,
          category,
          authorId: uid,
          tag: clean(data.tag, 32),
        };
      if (data.file) {
        const bytes = Buffer.from(data.file, "base64");
        check(
          bytes.length > 0 && bytes.length <= (vip(me) ? 1048576 : 102400),
          "Tệp vượt giới hạn.",
        );
        const form = new FormData();
        form.append("fileId", id);
        form.append("file", new Blob([bytes]), "attachment.bin");
        await api(files, "POST", form);
        post.fileName = clean(data.fileName, 100) || "attachment.bin";
      }
      try {
        await add(P, id, post);
      } catch (e) {
        if (post.fileName) await api(files + "/" + id, "DELETE");
        throw e;
      }
      return ok({ id });
    }
    if (["reply", "download", "follow", "report"].includes(action)) {
      const p = await get(P, data.id);
      check(p && !p.hidden && (p.category !== 4 || vip(me) || admin));
      if (action === "download") {
        check(p.fileName);
        return ok({
          name: p.fileName,
          data: await api(files + "/" + p.$id + "/download"),
        });
      }
      if (action === "reply") {
        const body = clean(data.body, 6000);
        check(!p.locked && body, "Chủ đề bị khóa hoặc bình luận trống.");
        await add(C, randomUUID(), { authorId: uid, postId: p.$id, body });
      }
      if (action === "report") {
        const reason = clean(data.reason, 500);
        check(reason);
        await add(X, randomUUID(), {
          kind: "report",
          payload: JSON.stringify({
            user: me.username,
            id: p.$id,
            reason,
            time: Date.now(),
          }),
        });
      }
      if (action === "follow") {
        const info = profile(me);
        info.following = info.following.includes(p.$id)
          ? info.following.filter((x) => x !== p.$id)
          : [...info.following, p.$id];
        await patch(M, uid, { profile: JSON.stringify(info) });
      }
      return ok();
    }
    if (action === "profile") {
      check(vip(me));
      const info = profile(me);
      info.signature = clean(data.signature, 100);
      info.cover = ["green", "violet", "blue"].includes(data.cover)
        ? data.cover
        : "green";
      await patch(M, uid, { profile: JSON.stringify(info) });
      return ok();
    }
    check(scheduled || (admin && action === "studio"));
    const prior = await get(X, "studio");
    const db = {
      studio: prior
        ? parse(prior.payload)
        : { jobs: [], customers: [], ads: [] },
    };
    if (!scheduled && !req.bodyJson.data) return ok(db.studio);
    function upsertCustomer(data) {
      const email = clean(data.email, 254).toLowerCase(),
        name = clean(data.name, 120),
        note = clean(data.note, 500);
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !name)
        fail("Cần tên và email hợp lệ.");
      const found = db.studio.customers.find((c) => c.email === email);
      if (found) Object.assign(found, { name, note, updated: Date.now() });
      else
        db.studio.customers.unshift({
          id: randomUUID(),
          email,
          name,
          note,
          updated: Date.now(),
        });
    }
    if (!scheduled) {
      const { kind } = data;
      if (kind === "draft") {
        const title = clean(data.title, 150),
          brief = clean(data.brief, 2000),
          audience = clean(data.audience, 120),
          cta = clean(data.cta, 300);
        const channel = data.channel === "social" ? "social" : "forum";
        if (!title || !brief) fail("Cần chủ đề và nội dung nguồn.");
        let body =
          channel === "forum"
            ? [audience ? "Dành cho " + audience + "." : "", brief, cta]
                .filter(Boolean)
                .join("\n\n")
            : [title, brief, cta].filter(Boolean).join("\n\n");
        if (data.useAi === "on") {
          const key = process.env.OPENAI_API_KEY,
            model = process.env.BOOM_AI_MODEL;
          if (!key || !model)
            fail("Chưa cấu hình OPENAI_API_KEY và BOOM_AI_MODEL.", 503);
          let result;
          try {
            const response = await fetch(
              "https://api.openai.com/v1/chat/completions",
              {
                method: "POST",
                signal: AbortSignal.timeout(25000),
                headers: {
                  Authorization: "Bearer " + key,
                  "Content-Type": "application/json",
                },
                body: JSON.stringify({
                  model,
                  store: false,
                  messages: [
                    {
                      role: "developer",
                      content:
                        "Viết bản nháp tiếng Việt dựa trên nội dung nguồn. Không bịa số liệu hoặc cam kết thu nhập. Chỉ trả về nội dung bài.",
                    },
                    {
                      role: "user",
                      content: JSON.stringify({
                        title,
                        brief,
                        audience,
                        cta,
                        channel,
                      }),
                    },
                  ],
                }),
              },
            );
            if (response.ok) result = await response.json();
          } catch {}
          body = clean(result?.choices?.[0]?.message?.content, 10000);
          if (!body)
            fail(
              "AI chưa trả về bản nháp. Kiểm tra cấu hình hoặc thử lại.",
              502,
            );
        }
        db.studio.jobs.unshift({
          authorId: uid,
          id: randomUUID(),
          title,
          body,
          channel,
          cat: 0,
          status: "draft",
        });
      } else if (kind === "schedule" || kind === "cancel" || kind === "sent") {
        const job = db.studio.jobs.find((j) => j.id === data.id);
        if (!job) fail("Không tìm thấy bài.", 404);
        if (kind === "schedule") {
          if (job.status !== "draft") fail("Chỉ bản nháp mới có thể lên lịch.");
          const body = clean(data.body, 10000),
            when = Number(data.when),
            cat = Number(data.cat);
          if (!body || !Number.isFinite(when) || ![0, 1, 2, 3, 4].includes(cat))
            fail("Kiểm tra nội dung, thời gian và chuyên mục.");
          Object.assign(job, { body, when, cat, status: "scheduled" });
        } else if (kind === "cancel" && job.status === "scheduled")
          job.status = "draft";
        else if (
          kind === "sent" &&
          job.channel === "social" &&
          job.status === "ready"
        )
          job.status = "sent";
        else fail("Trạng thái bài không phù hợp.");
      } else if (kind === "customer") {
        upsertCustomer(data);
      } else if (kind === "ad") {
        const title = clean(data.title, 100),
          url = clean(data.url, 1000);
        let parsed;
        try {
          parsed = new URL(url);
        } catch {
          fail("Đường dẫn quảng cáo không hợp lệ.");
        }
        if (!title || !["http:", "https:"].includes(parsed.protocol))
          fail("Cần tiêu đề và liên kết HTTP hoặc HTTPS.");
        db.studio.ads.unshift({
          id: randomUUID(),
          title,
          url: parsed.href,
          active: true,
        });
      } else if (kind === "ad-toggle") {
        const ad = db.studio.ads.find((a) => a.id === data.id);
        if (!ad) fail("Không tìm thấy quảng cáo.", 404);
        ad.active = !ad.active;
      } else fail("Tính năng không tồn tại.", 404);
    }
    let changed = !scheduled;
    for (const job of db.studio.jobs) {
      if (job.status !== "scheduled" || job.when > Date.now()) continue;
      if (job.channel === "forum") {
        if (!(await get(P, job.id)))
          await add(P, job.id, {
            title: job.title,
            body: job.body,
            category: job.cat,
            authorId: job.authorId,
            tag: "Chia sẻ",
          });
        job.status = "published";
      } else job.status = "ready";
      changed = true;
    }
    if (changed) {
      const record = { kind: "studio", payload: JSON.stringify(db.studio) };
      if (prior) await patch(X, "studio", record);
      else await add(X, "studio", record);
    }
    return ok();
  } catch (e) {
    if (!e.status) error(e.message);
    return res.json(
      {
        error: e.status
          ? e.message
          : "Lỗi Function. Kiểm tra ID, cột và quyền Appwrite.",
      },
      e.status || 500,
    );
  }
};
