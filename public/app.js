// Forum Progres Website Paroki Ijen Malang — vanilla JS, tanpa build step.
import { uploadPresigned } from 'https://esm.sh/@vercel/blob@2.9.0/client';

const $ = (sel, el = document) => el.querySelector(sel);
const state = {
  posts: [],
  config: { categories: [], statuses: [], requiresPostPassword: false, storageReady: true },
  filter: { q: '', category: 'Semua', status: 'Semua' },
  queue: [], // file yang akan diupload
  lightbox: { images: [], index: 0 },
};

// ---------- Utils ----------
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const linkify = (s) => esc(s).replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener noreferrer">$1</a>');
const initials = (name) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('') || '?';
const isImage = (a) => (a.contentType || '').startsWith('image/') || /\.(jpe?g|png|gif|webp|avif|svg)$/i.test(a.name);
const isVideo = (a) => (a.contentType || '').startsWith('video/');
const fileExt = (name) => (name.split('.').pop() || 'file').slice(0, 4).toUpperCase();
const fmtSize = (b) => (b < 1024 ? b + ' B' : b < 1048576 ? (b / 1024).toFixed(0) + ' KB' : (b / 1048576).toFixed(1) + ' MB');
const avatarColor = (name) => {
  let h = 0; for (const c of name) h = (h * 31 + c.charCodeAt(0)) % 360;
  return `hsl(${h} 45% 38%)`;
};
function fmtDate(iso) {
  const d = new Date(iso);
  const diff = (Date.now() - d) / 1000;
  if (diff < 60) return 'baru saja';
  if (diff < 3600) return Math.floor(diff / 60) + ' menit lalu';
  if (diff < 86400) return Math.floor(diff / 3600) + ' jam lalu';
  if (diff < 86400 * 7) return Math.floor(diff / 86400) + ' hari lalu';
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
}
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg; t.hidden = false;
  clearTimeout(toast._t); toast._t = setTimeout(() => (t.hidden = true), 3000);
}
async function api(path, opts = {}) {
  const res = await fetch(path, { ...opts, headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) } });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Gagal (${res.status})`);
  return data;
}
const adminPassword = () => sessionStorage.getItem('adminPassword');

// ---------- Load ----------
async function init() {
  $('#year').textContent = new Date().getFullYear();
  try { state.config = await api('/api/config'); } catch {}
  $('#setup-warning').hidden = state.config.storageReady;
  $('#post-password-wrap').hidden = !state.config.requiresPostPassword;
  $('#sel-category').innerHTML = state.config.categories.map((c) => `<option>${esc(c)}</option>`).join('');
  $('#sel-status').innerHTML = state.config.statuses.map((s) => `<option ${s === 'Dikerjakan' ? 'selected' : ''}>${esc(s)}</option>`).join('');
  $('[name=author]').value = localStorage.getItem('authorName') || '';
  renderFilters();
  updateAdminLabel();
  await loadPosts();
  const id = new URLSearchParams(location.search).get('post');
  if (id) openPost(id);
}

async function loadPosts() {
  try {
    const { posts } = await api('/api/posts');
    state.posts = posts;
  } catch (e) {
    state.posts = [];
    $('#post-list').innerHTML = `<div class="empty"><p>Gagal memuat postingan.</p><p class="muted small">${esc(e.message)}</p></div>`;
    return;
  }
  renderStats();
  renderList();
  renderMiniGallery();
}

// ---------- Render ----------
function renderStats() {
  const files = state.posts.reduce((n, p) => n + (p.attachments?.length || 0), 0);
  const latest = state.posts[0];
  $('#stat-posts').textContent = state.posts.length;
  $('#stat-files').textContent = files;
  $('#stat-progress').textContent = latest ? latest.progress + '%' : '0%';
  $('#stat-bar').style.width = (latest ? latest.progress : 0) + '%';
}

function renderFilters() {
  const mk = (el, items, key) => {
    el.innerHTML = ['Semua', ...items].map((v) => `<button class="chip ${state.filter[key] === v ? 'active' : ''}" data-v="${esc(v)}">${esc(v)}</button>`).join('');
    el.onclick = (e) => {
      const b = e.target.closest('.chip'); if (!b) return;
      state.filter[key] = b.dataset.v; renderFilters(); renderList();
    };
  };
  mk($('#filter-category'), state.config.categories, 'category');
  mk($('#filter-status'), state.config.statuses, 'status');
}

function filteredPosts() {
  const q = state.filter.q.toLowerCase();
  return state.posts.filter((p) =>
    (state.filter.category === 'Semua' || p.category === state.filter.category) &&
    (state.filter.status === 'Semua' || p.status === state.filter.status) &&
    (!q || [p.title, p.content, p.author].join(' ').toLowerCase().includes(q)));
}

function renderList() {
  const list = filteredPosts();
  if (!list.length) {
    $('#post-list').innerHTML = state.posts.length
      ? `<div class="empty"><p>Tidak ada postingan yang cocok dengan filter.</p></div>`
      : `<div class="empty"><h3>Belum ada update 🙏</h3><p class="muted">Jadilah yang pertama membagikan progres pembuatan website paroki.</p></div>`;
    return;
  }
  $('#post-list').innerHTML = list.map((p) => {
    const imgs = (p.attachments || []).filter(isImage);
    const others = (p.attachments || []).length - imgs.length;
    const shown = imgs.slice(0, 4);
    return `
    <article class="post" data-id="${esc(p.id)}" tabindex="0">
      <div class="post-head">
        <div class="avatar" style="background:${avatarColor(p.author)}">${esc(initials(p.author))}</div>
        <div class="meta"><b>${esc(p.author)}</b><br>${fmtDate(p.createdAt)}</div>
        <div class="tags"><span class="tag">${esc(p.category)}</span><span class="tag status" data-s="${esc(p.status)}">${esc(p.status)}</span></div>
      </div>
      <h3>${esc(p.title)}</h3>
      ${p.content ? `<p class="excerpt">${esc(p.content)}</p>` : ''}
      ${shown.length ? `<div class="thumbs">${shown.map((a) => `<img loading="lazy" src="${esc(a.url)}" alt="${esc(a.name)}">`).join('')}${imgs.length > 4 ? `<div class="thumb-more">+${imgs.length - 4}</div>` : ''}</div>` : ''}
      <div class="post-foot">
        <div class="progress-inline"><span>${p.progress}%</span><div class="bar"><div class="bar-fill" style="width:${p.progress}%"></div></div></div>
        <span>💬 ${p.commentCount || 0} komentar</span>
        ${others > 0 ? `<span>📎 ${others} file</span>` : ''}
      </div>
    </article>`;
  }).join('');
}

function renderMiniGallery() {
  const imgs = state.posts.flatMap((p) => (p.attachments || []).filter(isImage).map((a) => ({ ...a, postId: p.id })));
  if (!imgs.length) return;
  const shown = imgs.slice(0, 9);
  $('#mini-gallery').innerHTML = shown.map((a, i) => `<img loading="lazy" src="${esc(a.url)}" alt="${esc(a.name)}" data-i="${i}">`).join('');
  $('#mini-gallery').onclick = (e) => {
    const img = e.target.closest('img'); if (!img) return;
    openLightbox(shown, Number(img.dataset.i));
  };
}

// ---------- Detail ----------
async function openPost(id) {
  const dlg = $('#dlg-post');
  $('#post-detail').innerHTML = '<div class="skeleton"></div>';
  if (!dlg.open) dlg.showModal();
  history.replaceState(null, '', '?post=' + encodeURIComponent(id));
  try {
    const { post } = await api('/api/posts?id=' + encodeURIComponent(id));
    renderDetail(post);
  } catch (e) {
    $('#post-detail').innerHTML = `<div class="dialog-head"><h2>Oops</h2><button class="icon-btn" data-close>✕</button></div><p>${esc(e.message)}</p>`;
  }
}

function renderDetail(p) {
  const atts = p.attachments || [];
  const imgs = atts.filter(isImage);
  const vids = atts.filter(isVideo);
  const files = atts.filter((a) => !isImage(a) && !isVideo(a));
  const admin = Boolean(adminPassword());
  $('#post-detail').innerHTML = `
    <div class="dialog-head">
      <div class="post-head" style="flex:1">
        <div class="avatar" style="background:${avatarColor(p.author)}">${esc(initials(p.author))}</div>
        <div class="meta"><b>${esc(p.author)}</b><br>${new Date(p.createdAt).toLocaleString('id-ID', { dateStyle: 'long', timeStyle: 'short' })}</div>
        <div class="tags"><span class="tag">${esc(p.category)}</span><span class="tag status" data-s="${esc(p.status)}">${esc(p.status)}</span></div>
      </div>
      <button class="icon-btn" data-close aria-label="Tutup">✕</button>
    </div>
    <h2 style="margin:0;font-family:'Playfair Display',serif">${esc(p.title)}</h2>
    <div class="progress-inline"><span>Progres ${p.progress}%</span><div class="bar"><div class="bar-fill" style="width:${p.progress}%"></div></div></div>
    ${p.content ? `<p class="detail-content">${linkify(p.content)}</p>` : ''}
    ${imgs.length ? `<p class="section-title">Foto (${imgs.length})</p><div class="gallery">${imgs.map((a, i) => `<img loading="lazy" src="${esc(a.url)}" alt="${esc(a.name)}" data-i="${i}">`).join('')}</div>` : ''}
    ${vids.map((a) => `<video controls preload="metadata" src="${esc(a.url)}"></video>`).join('')}
    ${files.length || vids.length ? `<p class="section-title">File</p><ul class="files">${[...vids, ...files].map((a) => `
      <li><a href="${esc(a.url)}?download=1" target="_blank" rel="noopener"><span class="file-icon">${esc(fileExt(a.name))}</span><span>${esc(a.name)}</span><span class="size">${fmtSize(a.size)} ⬇</span></a></li>`).join('')}</ul>` : ''}
    <p class="section-title">Komentar (${p.comments.length})</p>
    <div class="comments">
      ${p.comments.length ? p.comments.map((c) => `
        <div class="comment">
          <div class="avatar" style="background:${avatarColor(c.author)}">${esc(initials(c.author))}</div>
          <div class="comment-body">
            <div class="meta"><b>${esc(c.author)}</b> · ${fmtDate(c.createdAt)}
              ${admin ? `<button class="link small" data-del-comment="${esc(c.id)}" style="color:var(--danger);margin-left:6px">hapus</button>` : ''}</div>
            <p>${linkify(c.content)}</p>
          </div>
        </div>`).join('') : '<p class="muted small">Belum ada komentar.</p>'}
    </div>
    <form class="comment-form" id="comment-form">
      <div class="row"><input name="author" required maxlength="60" placeholder="Nama" value="${esc(localStorage.getItem('authorName') || '')}"></div>
      <textarea name="content" rows="2" required maxlength="3000" placeholder="Tulis komentar atau masukan…"></textarea>
      <div class="dialog-foot">
        ${admin ? `<button type="button" class="btn btn-danger" id="btn-del-post">Hapus postingan</button>` : ''}
        <button type="button" class="btn" id="btn-copy">Salin link</button>
        <button class="btn btn-primary">Kirim komentar</button>
      </div>
    </form>`;

  $('#post-detail .gallery')?.addEventListener('click', (e) => {
    const img = e.target.closest('img'); if (img) openLightbox(imgs, Number(img.dataset.i));
  });
  $('#btn-copy').onclick = async () => {
    await navigator.clipboard.writeText(location.origin + '/?post=' + p.id).catch(() => {});
    toast('Link disalin');
  };
  $('#comment-form').onsubmit = async (e) => {
    e.preventDefault();
    const f = e.target;
    const btn = f.querySelector('.btn-primary'); btn.disabled = true;
    try {
      localStorage.setItem('authorName', f.author.value.trim());
      await api('/api/comments', { method: 'POST', body: JSON.stringify({ postId: p.id, author: f.author.value, content: f.content.value }) });
      toast('Komentar terkirim');
      await openPost(p.id);
      loadPosts();
    } catch (err) { toast(err.message); btn.disabled = false; }
  };
  $('#btn-del-post')?.addEventListener('click', async () => {
    if (!confirm('Hapus postingan ini beserta semua lampiran & komentarnya? Tindakan ini tidak bisa dibatalkan.')) return;
    try {
      await api('/api/posts?id=' + encodeURIComponent(p.id), { method: 'DELETE', headers: { 'x-admin-password': adminPassword() } });
      $('#dlg-post').close(); toast('Postingan dihapus'); loadPosts();
    } catch (err) { toast(err.message); }
  });
  $('#post-detail .comments').onclick = async (e) => {
    const b = e.target.closest('[data-del-comment]'); if (!b) return;
    if (!confirm('Hapus komentar ini?')) return;
    try {
      await api(`/api/comments?postId=${encodeURIComponent(p.id)}&id=${encodeURIComponent(b.dataset.delComment)}`, { method: 'DELETE', headers: { 'x-admin-password': adminPassword() } });
      toast('Komentar dihapus'); openPost(p.id); loadPosts();
    } catch (err) { toast(err.message); }
  };
}

// ---------- New post ----------
function addFiles(fileList) {
  for (const file of fileList) {
    if (state.queue.length >= 20) { toast('Maksimal 20 file'); break; }
    if (file.size > 50 * 1024 * 1024) { toast(`${file.name} lebih dari 50 MB`); continue; }
    state.queue.push({ file, pct: 0, preview: file.type.startsWith('image/') ? URL.createObjectURL(file) : null });
  }
  renderQueue();
}
function renderQueue() {
  $('#file-queue').innerHTML = state.queue.map((q, i) => `
    <li>${q.preview ? `<img src="${q.preview}" alt="">` : `<span class="file-icon">${esc(fileExt(q.file.name))}</span>`}
      <span class="name">${esc(q.file.name)}</span><span class="pct">${q.pct ? q.pct + '%' : fmtSize(q.file.size)}</span>
      <button type="button" class="icon-btn" data-rm="${i}" aria-label="Hapus">✕</button></li>`).join('');
}

async function submitPost(e) {
  e.preventDefault();
  const f = e.target;
  const btn = $('#btn-submit');
  const err = $('#form-error');
  err.textContent = '';
  btn.disabled = true;
  const password = f.password.value;
  try {
    localStorage.setItem('authorName', f.author.value.trim());
    const attachments = [];
    for (let i = 0; i < state.queue.length; i++) {
      const q = state.queue[i];
      btn.textContent = `Mengupload ${i + 1}/${state.queue.length}…`;
      const safeName = q.file.name.replace(/[^\w.\-]+/g, '_').slice(-120) || 'file';
      const unique = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
      const blob = await uploadPresigned(`uploads/${unique}-${safeName}`, q.file, {
        access: 'public',
        handleUploadUrl: '/api/upload',
        clientPayload: JSON.stringify({ password }),
        contentType: q.file.type || undefined,
        onUploadProgress: ({ percentage }) => { q.pct = Math.round(percentage); renderQueue(); },
      });
      attachments.push({ url: blob.url, name: q.file.name, contentType: q.file.type || blob.contentType, size: q.file.size });
    }
    btn.textContent = 'Menyimpan…';
    await api('/api/posts', {
      method: 'POST',
      headers: { 'x-post-password': password },
      body: JSON.stringify({
        title: f.title.value, author: f.author.value, content: f.content.value,
        category: f.category.value, status: f.status.value, progress: f.progress.value, attachments,
      }),
    });
    f.reset();
    f.author.value = localStorage.getItem('authorName') || '';
    $('#progress-val').textContent = f.progress.value + '%';
    state.queue = []; renderQueue();
    $('#dlg-new').close();
    toast('Update berhasil dipublikasikan 🎉');
    await loadPosts();
  } catch (ex) {
    err.textContent = ex.message || 'Gagal mempublikasikan';
  } finally {
    btn.disabled = false; btn.textContent = 'Publikasikan';
  }
}

// ---------- Lightbox ----------
function openLightbox(images, index) {
  state.lightbox = { images, index };
  showLightbox();
  $('#lightbox').hidden = false;
}
function showLightbox() {
  const { images, index } = state.lightbox;
  const a = images[index];
  $('#lb-img').src = a.url; $('#lb-img').alt = a.name;
  $('#lb-download').href = a.url;
  $('.lb-prev').hidden = $('.lb-next').hidden = images.length < 2;
}
function stepLightbox(d) {
  const lb = state.lightbox;
  lb.index = (lb.index + d + lb.images.length) % lb.images.length;
  showLightbox();
}

// ---------- Admin ----------
function updateAdminLabel() {
  $('#btn-admin').textContent = adminPassword() ? 'Keluar mode admin' : 'Mode admin';
}

// ---------- Events ----------
$('#btn-new').onclick = () => $('#dlg-new').showModal();
$('#form-new').onsubmit = submitPost;
$('#progress-range').oninput = (e) => ($('#progress-val').textContent = e.target.value + '%');
$('#btn-pick').onclick = () => $('#file-input').click();
$('#file-input').onchange = (e) => { addFiles(e.target.files); e.target.value = ''; };
$('#file-queue').onclick = (e) => {
  const b = e.target.closest('[data-rm]'); if (!b) return;
  const [q] = state.queue.splice(Number(b.dataset.rm), 1);
  if (q.preview) URL.revokeObjectURL(q.preview);
  renderQueue();
};
const dz = $('#dropzone');
['dragenter', 'dragover'].forEach((t) => dz.addEventListener(t, (e) => { e.preventDefault(); dz.classList.add('over'); }));
['dragleave', 'drop'].forEach((t) => dz.addEventListener(t, (e) => { e.preventDefault(); dz.classList.remove('over'); }));
dz.addEventListener('drop', (e) => addFiles(e.dataTransfer.files));
// Paste gambar langsung dari clipboard ke form
$('#dlg-new').addEventListener('paste', (e) => { if (e.clipboardData.files.length) addFiles(e.clipboardData.files); });

document.addEventListener('click', (e) => {
  if (e.target.closest('[data-close]')) e.target.closest('dialog')?.close();
});
$('#dlg-post').addEventListener('close', () => history.replaceState(null, '', location.pathname));
// Klik di luar dialog menutup dialog
document.querySelectorAll('dialog').forEach((d) => d.addEventListener('click', (e) => { if (e.target === d) d.close(); }));

$('#post-list').addEventListener('click', (e) => {
  const post = e.target.closest('.post'); if (post) openPost(post.dataset.id);
});
$('#post-list').addEventListener('keydown', (e) => {
  const post = e.target.closest('.post'); if (post && e.key === 'Enter') openPost(post.dataset.id);
});
$('#search').oninput = (e) => { state.filter.q = e.target.value; renderList(); };

$('.lb-close').onclick = () => ($('#lightbox').hidden = true);
$('.lb-prev').onclick = () => stepLightbox(-1);
$('.lb-next').onclick = () => stepLightbox(1);
$('#lightbox').onclick = (e) => { if (e.target.id === 'lightbox') $('#lightbox').hidden = true; };
document.addEventListener('keydown', (e) => {
  if ($('#lightbox').hidden) return;
  if (e.key === 'Escape') { e.preventDefault(); $('#lightbox').hidden = true; }
  if (e.key === 'ArrowLeft') stepLightbox(-1);
  if (e.key === 'ArrowRight') stepLightbox(1);
}, true);

$('#btn-admin').onclick = () => {
  if (adminPassword()) { sessionStorage.removeItem('adminPassword'); toast('Mode admin dimatikan'); }
  else {
    const pw = prompt('Masukkan password admin (ADMIN_PASSWORD):');
    if (pw) { sessionStorage.setItem('adminPassword', pw); toast('Mode admin aktif — tombol hapus muncul di detail postingan'); }
  }
  updateAdminLabel();
};

init();
