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
