import { getPost, saveComment, deleteComment, newId, isValidId } from '../lib/store.js';
import { send, getBody, clean, checkAdminPassword } from '../lib/http.js';

export default async function handler(req, res) {
  try {
    if (req.method === 'POST') {
      const body = getBody(req);
      const postId = body.postId;
      const author = clean(body.author, 60);
      const content = clean(body.content, 3000);
      if (!isValidId(postId)) return send(res, 400, { error: 'ID postingan tidak valid' });
      if (!author || !content) return send(res, 400, { error: 'Nama dan komentar wajib diisi' });
      if (!(await getPost(postId))) return send(res, 404, { error: 'Postingan tidak ditemukan' });

      const comment = { id: newId(), postId, author, content, createdAt: new Date().toISOString() };
      await saveComment(postId, comment);
      return send(res, 201, { comment });
    }

    if (req.method === 'DELETE') {
      const { postId, id } = req.query || {};
      if (!checkAdminPassword(req.headers['x-admin-password'])) {
        return send(res, 401, { error: 'Password admin salah' });
      }
      if (!isValidId(postId) || !isValidId(id)) return send(res, 400, { error: 'ID tidak valid' });
      const ok = await deleteComment(postId, id);
      return ok ? send(res, 200, { ok: true }) : send(res, 404, { error: 'Komentar tidak ditemukan' });
    }

    res.setHeader('Allow', 'POST, DELETE');
    return send(res, 405, { error: 'Method tidak didukung' });
  } catch (err) {
    console.error(err);
    return send(res, 500, { error: 'Terjadi kesalahan server' });
  }
}
