import { listPosts, getPost, savePost, deletePost, listComments, newId, isValidId } from '../lib/store.js';
import { send, getBody, clean, checkPostPassword, checkAdminPassword, CATEGORIES, STATUSES } from '../lib/http.js';

const BLOB_HOST_RE = /^https:\/\/[a-z0-9]+\.public\.blob\.vercel-storage\.com\//i;

function cleanAttachments(list) {
  if (!Array.isArray(list)) return [];
  return list
    .filter((a) => a && typeof a.url === 'string' && BLOB_HOST_RE.test(a.url))
    .slice(0, 20)
    .map((a) => ({
      url: a.url,
      name: clean(a.name, 200) || 'file',
      contentType: clean(a.contentType, 100),
      size: Number(a.size) || 0,
    }));
}

export default async function handler(req, res) {
  try {
    if (req.method === 'GET') {
      const id = req.query?.id;
      if (id) {
        if (!isValidId(id)) return send(res, 400, { error: 'ID tidak valid' });
        const post = await getPost(id);
        if (!post) return send(res, 404, { error: 'Postingan tidak ditemukan' });
        post.comments = await listComments(id);
        post.commentCount = post.comments.length;
        return send(res, 200, { post });
      }
      return send(res, 200, { posts: await listPosts() });
    }

    if (req.method === 'POST') {
      const body = getBody(req);
      if (!checkPostPassword(req.headers['x-post-password'])) {
        return send(res, 401, { error: 'Kode posting salah' });
      }
      const title = clean(body.title, 150);
      const author = clean(body.author, 60);
      const content = clean(body.content, 10000);
      if (!title || !author) return send(res, 400, { error: 'Judul dan nama wajib diisi' });

      const progress = Math.max(0, Math.min(100, Math.round(Number(body.progress) || 0)));
      const post = {
        id: newId(),
        title,
        author,
        content,
        category: CATEGORIES.includes(body.category) ? body.category : 'Umum',
        status: STATUSES.includes(body.status) ? body.status : 'Dikerjakan',
        progress,
        attachments: cleanAttachments(body.attachments),
        createdAt: new Date().toISOString(),
      };
      await savePost(post);
      return send(res, 201, { post });
    }

    if (req.method === 'DELETE') {
      const id = req.query?.id;
      if (!checkAdminPassword(req.headers['x-admin-password'])) {
        return send(res, 401, { error: 'Password admin salah' });
      }
      if (!isValidId(id)) return send(res, 400, { error: 'ID tidak valid' });
      const ok = await deletePost(id);
      return ok ? send(res, 200, { ok: true }) : send(res, 404, { error: 'Postingan tidak ditemukan' });
    }

    res.setHeader('Allow', 'GET, POST, DELETE');
    return send(res, 405, { error: 'Method tidak didukung' });
  } catch (err) {
    console.error(err);
    return send(res, 500, { error: 'Terjadi kesalahan server' });
  }
}
