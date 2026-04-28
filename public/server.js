#!/usr/bin/env node
/**
 * Static server for the Digital Fireplace gallery + individual fireplace pages.
 * Plain Node http, no frameworks. Serves files relative to ./public from
 * its own directory.
 */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = parseInt(process.env.PORT || "4700", 10);

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js":   "application/javascript; charset=utf-8",
  ".css":  "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg":  "image/svg+xml",
  ".png":  "image/png",
  ".woff2":"font/woff2",
  ".ico":  "image/x-icon",
};

const server = http.createServer((req, res) => {
  let p = (req.url || "/").split("?")[0];
  if (p === "/") p = "/index.html";
  const filePath = path.join(__dirname, p);
  if (!filePath.startsWith(__dirname)) { res.writeHead(403); res.end("forbidden"); return; }
  fs.readFile(filePath, (err, data) => {
    if (err) { res.writeHead(404); res.end("not found"); return; }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, {
      "Content-Type": MIME[ext] || "application/octet-stream",
      "Cache-Control": "public, max-age=60",
      // permissive embed: anyone can iframe the fireplaces
      "X-Frame-Options": "ALLOWALL",
      "Content-Security-Policy": "frame-ancestors *",
    });
    res.end(data);
  });
});

server.listen(PORT, "127.0.0.1", () => {
  console.error(`Digital Fireplace gallery on http://127.0.0.1:${PORT}`);
});
