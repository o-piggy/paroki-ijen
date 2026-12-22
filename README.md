# Forum Progres Website Paroki Ijen Malang

Papan/forum sederhana untuk tim yang membuat website Paroki Santa Perawan Maria dari Gunung Karmel (Katedral Ijen) Malang.
Setiap anggota bisa memposting update progres, mengupload **foto** dan **file** (PDF, dokumen, zip, desain, video — maks. 50 MB per file), dan saling berkomentar. Bisa diakses siapa saja lewat link Vercel.

## Fitur
- Postingan progres: judul, isi, kategori, status (Rencana / Dikerjakan / Review / Selesai), dan persentase progres
- Upload banyak foto & file sekaligus (drag & drop, pilih file, atau paste gambar), dengan progress bar
- Galeri foto + lightbox, daftar file untuk diunduh, pemutar video
- Komentar di setiap postingan
- Pencarian & filter kategori/status, statistik di header
- Link langsung ke postingan (`/?post=<id>`)
- Mode admin (password) untuk menghapus postingan/komentar
- Opsional: kode posting agar hanya tim yang bisa memposting

## Teknologi
- Frontend: HTML + CSS + JavaScript murni (tanpa build), folder `public/`
- Backend: Vercel Serverless Functions di folder `api/`
- Penyimpanan: **Vercel Blob** (foto, file, dan data postingan/komentar sebagai JSON)

```
api/
  config.js     GET  /api/config
  posts.js      GET  /api/posts, GET /api/posts?id=, POST /api/posts, DELETE /api/posts?id=
  comments.js   POST /api/comments, DELETE /api/comments?postId=&id=
  upload.js     POST /api/upload  (URL upload presigned: browser → Vercel Blob langsung)
lib/
  store.js      baca/tulis data di Vercel Blob
  http.js       helper & validasi
public/
  index.html, style.css, app.js
```

## Deploy ke Vercel (langkah demi langkah)

1. **Push ke GitHub**
   ```bash
   git add .
   git commit -m "Forum progres website Paroki Ijen"
   gh repo create paroki-ijen-forum --public --source=. --push
   ```
   (atau buat repo kosong di github.com lalu `git remote add origin ... && git push -u origin main`)

2. **Import ke Vercel**: buka <https://vercel.com/new>, pilih repo `paroki-ijen-forum`.
   Framework Preset: **Other**. Tidak perlu build command. Klik **Deploy**.

3. **Buat Blob Store**: di dashboard project → tab **Storage** → **Create** → **Blob** →
   pilih akses **Public** → hubungkan ke project. Vercel otomatis menambahkan env `BLOB_STORE_ID` (OIDC) atau `BLOB_READ_WRITE_TOKEN` — keduanya didukung.

4. **Environment Variables** (Settings → Environment Variables):
   | Nama | Wajib | Keterangan |
   |---|---|---|
   | `ADMIN_PASSWORD` | ya (untuk hapus) | Password untuk mode admin / menghapus postingan |
   | `POST_PASSWORD` | opsional | Jika diisi, membuat postingan & upload butuh kode ini. Kosongkan agar semua orang bisa posting. Komentar tetap terbuka. |

5. **Redeploy** (Deployments → ⋯ → Redeploy) agar env var terbaca. Selesai — bagikan link `https://<nama-project>.vercel.app`.

Setiap `git push` ke `main` akan otomatis di-deploy ulang oleh Vercel.

## Menjalankan secara lokal
```bash
npm run dev          # http://localhost:3000
```
Server lokal ([dev-server.js](dev-server.js)) menyajikan `public/` dan meneruskan `/api/*` ke situs live, jadi tidak perlu login Vercel. **Posting/komentar dari lokal masuk ke data asli.**

Alternatif dengan Vercel CLI (fungsi API dijalankan lokal): `vercel link && vercel env pull && npm run dev:vercel`.

## Tema Natal
Aktif secara default; bisa diganti lewat tombol **Tema** di footer (tersimpan di browser). File: `public/natal.css`, `public/natal.js`, aset 3D di `public/natal/` (dibuat dengan model Google Nano Banana).

## Catatan
- Batas paket gratis (Hobby) Vercel Blob: kuota penyimpanan & transfer terbatas — cek dashboard Storage bila banyak upload video besar.
- Semua file yang diupload bersifat publik (siapa pun yang punya link bisa membuka). Jangan upload data pribadi umat.
- Menghapus postingan juga menghapus lampiran dan komentarnya secara permanen.
