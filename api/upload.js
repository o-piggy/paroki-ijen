// Membuat URL upload presigned agar browser bisa mengupload foto/file
// langsung ke Vercel Blob (tidak terkena batas 4.5 MB body serverless function).
// Bekerja dengan Blob store yang terhubung via OIDC (BLOB_STORE_ID) maupun BLOB_READ_WRITE_TOKEN.
import { issueSignedToken } from '@vercel/blob';
import { handleUploadPresigned } from '@vercel/blob/client';
import { send, getBody, checkPostPassword } from '../lib/http.js';

const MAX_SIZE = 50 * 1024 * 1024; // 50 MB per file
const PATH_RE = /^uploads\/[a-z0-9]{6,}-[\w.\-]{1,150}$/i;

export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'Method tidak didukung' });
  try {
    const body = getBody(req);
    // Kita tidak memakai callback upload-completed (lampiran disimpan saat postingan dibuat).
    if (body.type !== 'blob.generate-presigned-url') {
      return send(res, 400, { error: 'Jenis permintaan tidak didukung' });
    }
    const result = await handleUploadPresigned({
      body,
      request: req,
      // Wajib diisi oleh SDK, tetapi hanya dipakai untuk verifikasi callback yang tidak kita gunakan.
      webhookPublicKey: process.env.BLOB_WEBHOOK_PUBLIC_KEY || 'not-used',
      getSignedToken: async (pathname, clientPayload) => {
        let payload = {};
        try { payload = JSON.parse(clientPayload || '{}'); } catch {}
        if (!checkPostPassword(payload.password)) throw new Error('Kode posting salah');
        if (!PATH_RE.test(pathname)) throw new Error('Nama/lokasi file tidak valid');
        const token = await issueSignedToken({
          pathname,
          operations: ['put'],
          maximumSizeInBytes: MAX_SIZE,
          validUntil: Date.now() + 15 * 60 * 1000,
        });
        return {
          token,
          urlOptions: { maximumSizeInBytes: MAX_SIZE, addRandomSuffix: false, allowOverwrite: false },
        };
      },
    });
    return send(res, 200, result);
  } catch (err) {
    console.error(err);
    return send(res, 400, { error: err.message || 'Upload gagal' });
  }
}
