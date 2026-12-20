const test = require("node:test"),
  assert = require("node:assert/strict");
const execute = require("./function/main");
process.env.APPWRITE_FUNCTION_PROJECT_ID = "demo";
process.env.APPWRITE_FUNCTION_API_ENDPOINT = "https://example.invalid/v1";
process.env.APPWRITE_DATABASE_ID = "db";
const tables = { members: {}, posts: {}, comments: {}, extra: {} },
  files = {};
global.fetch = async (url, { method, headers, body }) => {
  const path = new URL(url).pathname;
  if (path === "/v1/account")
    return Response.json({
      $id: headers["X-Appwrite-JWT"],
      emailVerification: true,
    });
  if (path.includes("/files")) {
    if (method === "POST") {
      files[body.get("fileId")] = body.get("file");
      return Response.json({});
    }
    return new Response(files[path.split("/").at(-2)]);
  }
  const [, table, id] = path.match(/tables\/(\w+)\/rows(?:\/(.+))?$/),
    rows = tables[table];
  if (method === "GET")
    return !id
      ? Response.json({ rows: Object.values(rows) })
      : rows[id]
        ? Response.json(rows[id])
        : Response.json({ type: "row_not_found" }, { status: 404 });
  const entry = JSON.parse(body);
  if (method === "POST")
    rows[entry.rowId] = {
      $id: entry.rowId,
      $createdAt: new Date().toISOString(),
      ...entry.data,
    };
  else Object.assign(rows[id], entry.data);
  return Response.json({});
};
function run(user, action, data) {
  return execute({
    req: {
      headers: { "x-appwrite-key": "mock", "x-appwrite-user-jwt": user },
      bodyJson: { action, data },
    },
    res: { json: (obj, status = 200) => ({ ...obj, status }) },
    error: console.error,
  });
}
test("private forum, roles and storage", async () => {
  assert.equal((await run(null, "post", {})).status, 403);
  for (const user of ["alice", "bob"])
    assert.equal(
      (await run(user, "join", { username: user, isAdmin: true })).status,
      200,
    );
  assert.equal(tables.members.bob.isAdmin, false);
  tables.members.alice.isAdmin = true;
  const vip = { kind: "vip", key: "bob", value: 30 };
  assert.equal((await run("bob", "moderate", vip)).status, 403);
  const post = {
    title: "Tiêu đề",
    body: "bài viết",
    cat: 4,
    file: "YWJj",
    authorId: "alice",
  };
  assert.equal((await run("bob", "post", post)).status, 403);
  await run("alice", "moderate", vip);
  const { id } = await run("bob", "post", post);
  assert.equal(tables.posts[id].authorId, "bob");
  assert.equal((await run(null, "state")).posts.length, 0);
  assert.equal((await run("bob", "download", { id })).data, "YWJj");
  await run("bob", "reply", { id, body: "test" });
  assert.equal((await run("bob", "state")).posts[0].replies.length, 1);
  await run("alice", "moderate", { kind: "locked", value: true, id });
  assert.equal((await run("bob", "reply", { id, body: "test" })).status, 403);
  await run("alice", "moderate", { ...vip, value: 0 });
  assert.equal((await run("bob", "download", { id })).status, 403);
  assert.equal((await run("bob", "studio")).status, 403);
  await run("alice", "studio", { kind: "draft", title: "test", brief: "demo" });
  assert.equal((await run("alice", "studio")).jobs.length, 1);
});
