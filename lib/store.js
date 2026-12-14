// Penyimpanan data forum di Vercel Blob.
// - posts/<id>.json              : satu file JSON per postingan
// - comments/<postId>/<id>.json  : satu file JSON per komentar
// - uploads/...                  : foto & file lampiran (diupload langsung dari browser)
import { put, list, del } from '@vercel/blob';

const ID_RE = /^[a-z0-9-]{6,64}$/;

export function newId() {
  // Diawali timestamp base36 agar urut berdasarkan waktu
  return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
}

export function isValidId(id) {
  return typeof id === 'string' && ID_RE.test(id);
}

async function listAll(prefix) {
  const blobs = [];
  let cursor;
  do {
    const page = await list({ prefix, cursor, limit: 1000 });
    blobs.push(...page.blobs);
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor);
  return blobs;
}

async function readJson(url) {
  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) return null;
  return res.json();
}

async function writeJson(pathname, data) {
  return put(pathname, JSON.stringify(data), {
    access: 'public',
    contentType: 'application/json',
    addRandomSuffix: false,
    allowOverwrite: true,
  });
}

// ---------- Posts ----------

export async function listPosts() {
  const [postBlobs, commentBlobs] = await Promise.all([
    listAll('posts/'),
    listAll('comments/'),
  ]);

  const commentCount = {};
  for (const b of commentBlobs) {
    const postId = b.pathname.split('/')[1];
    commentCount[postId] = (commentCount[postId] || 0) + 1;
  }

  const posts = (await Promise.all(postBlobs.map((b) => readJson(b.url)))).filter(Boolean);
  for (const p of posts) p.commentCount = commentCount[p.id] || 0;
  posts.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  return posts;
}

export async function getPost(id) {
  const blobs = await listAll(`posts/${id}.json`);
  const blob = blobs.find((b) => b.pathname === `posts/${id}.json`);
  return blob ? readJson(blob.url) : null;
}

export async function savePost(post) {
  await writeJson(`posts/${post.id}.json`, post);
  return post;
}

export async function deletePost(id) {
  const post = await getPost(id);
  if (!post) return false;
  const commentBlobs = await listAll(`comments/${id}/`);
  const urls = [
    ...commentBlobs.map((b) => b.url),
    ...(post.attachments || []).map((a) => a.url),
  ];
  const postBlobs = await listAll(`posts/${id}.json`);
  urls.push(...postBlobs.map((b) => b.url));
  if (urls.length) await del(urls);
  return true;
}

// ---------- Comments ----------

export async function listComments(postId) {
  const blobs = await listAll(`comments/${postId}/`);
  const comments = (await Promise.all(blobs.map((b) => readJson(b.url)))).filter(Boolean);
  comments.sort((a, b) => (a.createdAt || '').localeCompare(b.createdAt || ''));
  return comments;
}

export async function saveComment(postId, comment) {
  await writeJson(`comments/${postId}/${comment.id}.json`, comment);
  return comment;
}

export async function deleteComment(postId, commentId) {
  const blobs = await listAll(`comments/${postId}/${commentId}.json`);
  if (!blobs.length) return false;
  await del(blobs.map((b) => b.url));
  return true;
}
