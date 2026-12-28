#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$PROJECT_DIR"
PORT="${PORT:-3000}"
export PROJECT_DIR PORT

run() {
  /usr/bin/time -p "$@"
}

run test -f index.html
run test -f styles.css
run test -f game.js
run npm install --ignore-scripts --no-audit --no-fund --package-lock=false

BUILD_DIR="$PROJECT_DIR/dist"
run mkdir -p "$BUILD_DIR"
run cp index.html styles.css game.js "$BUILD_DIR/"
run node -e '
const fs = require("fs");
const path = require("path");
const out = path.join(process.env.RUNNER_TEMP || "/home/runner/work/_temp", "omgithub-web");
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, "deployment-output.json"), JSON.stringify({ project: process.env.PROJECT_DIR, directory: path.join(process.env.PROJECT_DIR, "dist") }));
' PROJECT_DIR="$PROJECT_DIR"

cd "$BUILD_DIR"
run node -e '
const http = require("http");
const fs = require("fs");
const path = require("path");
const root = process.cwd();
const types = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".json": "application/json" };
const server = http.createServer((req, res) => {
  let pathname;
  try { pathname = decodeURIComponent(new URL(req.url, "http://localhost").pathname); }
  catch { res.writeHead(400); return res.end("Bad request"); }
  if (pathname === "/") pathname = "/index.html";
  const file = path.resolve(root, "." + pathname);
  if (!file.startsWith(root + path.sep)) { res.writeHead(403); return res.end("Forbidden"); }
  fs.readFile(file, (error, data) => {
    if (error) { res.writeHead(404); return res.end("Not found"); }
    res.writeHead(200, { "Content-Type": types[path.extname(file)] || "application/octet-stream", "Cache-Control": "no-store" });
    res.end(data);
  });
});
server.listen(Number(process.env.PORT), "0.0.0.0", () => console.log(`Serving ${root} on port ${process.env.PORT}`));
'
