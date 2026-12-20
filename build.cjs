const fs = require("node:fs");
const config = {
  endpoint: process.env.APPWRITE_ENDPOINT || "https://sgp.cloud.appwrite.io/v1",
  project: process.env.APPWRITE_PROJECT_ID || "6b26641500211315e947",
  fn: process.env.BOOM_FUNCTION_ID || "boom-api",
};
fs.rmSync("dist", { recursive: true, force: true });
fs.mkdirSync("dist");
for (const name of ["boom-logo.png", "cyberpunk-city.png"])
  fs.writeFileSync(
    "dist/" + name,
    Buffer.from(fs.readFileSync(name + ".base64", "utf8"), "base64"),
  );
for (const file of ["style.css", "data.js"])
  fs.copyFileSync(file, "dist/" + file);
fs.copyFileSync("node_modules/appwrite/dist/iife/sdk.js", "dist/sdk.js");
fs.writeFileSync(
  "dist/config.js",
  "window.boomConfig=" + JSON.stringify(config),
);
fs.cpSync("cloud", "dist", { recursive: true });
