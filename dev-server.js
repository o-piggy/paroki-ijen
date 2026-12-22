// Server lokal sederhana: menyajikan folder public/ dan meneruskan /api/* ke situs live.
// Tidak perlu login Vercel atau token Blob. Catatan: posting/komentar dari lokal masuk ke data asli.
// Jalankan: npm run dev   (opsional: PORT=4000 API_ORIGIN=https://... npm run dev)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const PORT = Number(process.env.PORT) || 3000;
const API_ORIGIN = process.env.API_ORIGIN || 'https://paroki-ijen.vercel.app';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'public');
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
};

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  try {
    if (url.pathname.startsWith('/api/')) {
      const chunks = [];
      for await (const c of req) chunks.push(c);
      const headers = { ...req.headers };
      delete headers.host; delete headers.connection; delete headers['accept-encoding'];
      const upstream = await fetch(API_ORIGIN + url.pathname + url.search, {
        method: req.method, headers, body: chunks.length ? Buffer.concat(chunks) : undefined,
      });
      res.writeHead(upstream.status, { 'content-type': upstream.headers.get('content-type') || 'application/json' });
      return res.end(Buffer.from(await upstream.arrayBuffer()));
    }
    const file = path.normalize(path.join(ROOT, url.pathname === '/' ? 'index.html' : url.pathname));
    if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404); return res.end('Not found');
    }
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
    fs.createReadStream(file).pipe(res);
  } catch (err) {
    res.writeHead(502, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ error: 'Gagal menghubungi ' + API_ORIGIN + ': ' + err.message }));
  }
}).listen(PORT, () => console.log(`Forum lokal: http://localhost:${PORT}  (API → ${API_ORIGIN})`));
