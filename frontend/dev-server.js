// Zero-dependency dev server: serves this folder on :3000 and forwards /api to the backend.
// Same job Nginx does inside Docker. Usage: npm run dev
const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = process.env.PORT || 3000;
const BACKEND = { host: process.env.BACKEND_HOST || "127.0.0.1", port: process.env.BACKEND_PORT || 8000 };
const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript",
  ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".ico": "image/x-icon" };

http.createServer((req, res) => {
  if (req.url.startsWith("/api/")) {
    const proxy = http.request({ ...BACKEND, path: req.url, method: req.method, headers: req.headers }, (p) => {
      res.writeHead(p.statusCode, p.headers);
      p.pipe(res);
    });
    proxy.on("error", () => { res.writeHead(502); res.end("Backend is not running on port " + BACKEND.port); });
    req.pipe(proxy);
    return;
  }
  const clean = decodeURIComponent(req.url.split("?")[0]);
  let file = path.join(__dirname, clean === "/" ? "index.html" : clean);
  if (!file.startsWith(__dirname) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(__dirname, "index.html");
  res.writeHead(200, { "Content-Type": TYPES[path.extname(file)] || "application/octet-stream" });
  fs.createReadStream(file).pipe(res);
}).listen(PORT, () => console.log("Frontend: http://localhost:" + PORT + "  (API proxied to :" + BACKEND.port + ")"));
