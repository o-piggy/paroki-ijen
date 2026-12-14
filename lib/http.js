// Helper kecil untuk Vercel Node functions.

export function send(res, status, data) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(data));
}

export function getBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') {
    try { return JSON.parse(req.body); } catch { return {}; }
  }
  return {};
}

export function clean(value, max) {
  return String(value ?? '').trim().slice(0, max);
}

// POST_PASSWORD (opsional): kalau diisi, hanya yang tahu kode ini bisa membuat postingan/upload.
export function checkPostPassword(provided) {
  const required = process.env.POST_PASSWORD;
  return !required || provided === required;
}

// ADMIN_PASSWORD: wajib untuk menghapus postingan/komentar.
export function checkAdminPassword(provided) {
  const required = process.env.ADMIN_PASSWORD;
  return Boolean(required) && provided === required;
}

export const CATEGORIES = ['Umum', 'Desain', 'Frontend', 'Backend', 'Konten', 'Testing', 'Rapat'];
export const STATUSES = ['Rencana', 'Dikerjakan', 'Review', 'Selesai'];
