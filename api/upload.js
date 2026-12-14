// Membuat token upload sementara agar browser bisa mengupload foto/file
// langsung ke Vercel Blob (tidak terkena batas 4.5 MB body serverless function).
import { handleUpload } from '@vercel/blob/client';
import { send, getBody, checkPostPassword } from '../lib/http.js';

const MAX_SIZE = 50 * 1024 * 1024; // 50 MB per file

export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'Method tidak didukung' });
  try {
    const body = getBody(req);
    const result = await handleUpload({
      body,
      request: req,
      onBeforeGenerateToken: async (pathname, clientPayload) => {
        let payload = {};
        try { payload = JSON.parse(clientPayload || '{}'); } catch {}
        if (!checkPostPassword(payload.password)) throw new Error('Kode posting salah');
        if (!pathname.startsWith('uploads/')) throw new Error('Lokasi upload tidak valid');
        return {
          addRandomSuffix: true,
          maximumSizeInBytes: MAX_SIZE,
          // Semua jenis file diizinkan (foto, PDF, dokumen, zip, desain, dll.)
        };
      },
      onUploadCompleted: async () => {
        // Data lampiran disimpan saat postingan dibuat, jadi tidak perlu apa-apa di sini.
      },
    });
    return send(res, 200, result);
  } catch (err) {
    return send(res, 400, { error: err.message || 'Upload gagal' });
  }
}
