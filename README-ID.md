# DATA LAPORAN PRIBADI

Website pencatatan seperti Excel dengan riwayat Supabase dan ekspor `.xlsx`.

## 1. Siapkan database Supabase
1. Buat project baru di https://supabase.com/.
2. Buka **SQL Editor** → **New query**.
3. Salin seluruh isi `supabase/schema.sql`, lalu klik **Run**.
4. Buka **Project Settings → API** (atau **Data API / API Keys**, sesuai tampilan).
5. Catat **Project URL** dan **service_role / secret key**. Jangan pernah menaruh service-role key di `app.js`, `index.html`, atau repository GitHub publik.

## 2. Upload ke GitHub
1. Buat repository baru, misalnya `data-laporan-pribadi`.
2. Upload semua file dan folder dari ZIP ini ke root repository.
3. Pastikan `netlify.toml`, `index.html`, `app.js`, `styles.css`, dan folder `netlify/functions` berada di root sesuai struktur ZIP.
4. Repository boleh public karena kunci database tidak disimpan di dalam kode. Tetap jangan commit file `.env` atau kunci rahasia.

## 3. Deploy ke Netlify
1. Masuk https://app.netlify.com/ dan pilih **Add new site → Import an existing project**.
2. Hubungkan GitHub dan pilih repository tadi.
3. Build settings:
   - Build command: kosongkan
   - Publish directory: `.`
   - Functions directory: `netlify/functions` (biasanya otomatis dibaca dari `netlify.toml`).
4. Sebelum atau sesudah deploy, buka **Site configuration → Environment variables** dan tambahkan:
   - `SUPABASE_URL` = Project URL dari Supabase
   - `SUPABASE_SERVICE_ROLE_KEY` = service_role / secret key dari Supabase
   - `APP_ACCESS_CODE` = kode rahasia pilihan Anda (gunakan kode acak yang panjang, minimal 12 karakter).
5. Simpan environment variables, lalu lakukan **Deploys → Trigger deploy → Clear cache and deploy site**.
6. Buka URL Netlify yang diberikan.

## 4. Cara menggunakan
1. Masukkan kode yang Anda tetapkan pada `APP_ACCESS_CODE`.
2. Isi satu atau beberapa baris. Semua kolom wajib diisi; QTY harus bilangan bulat 0 atau lebih.
3. Klik **Kirim laporan**.
4. Buka **Riwayat laporan** untuk melihat data.
5. Gunakan pencarian/tanggal bila perlu, lalu klik **Download Excel**.
6. Klik **Kunci aplikasi** saat selesai. Kode disimpan hanya di session browser selama tab/sesi aktif.

## Keamanan dan catatan penting
- Website tidak memakai akun/login. Kode akses adalah gerbang sederhana yang diverifikasi server Netlify.
- Service-role key hanya berada di environment variables Netlify. Jangan pernah menaruhnya di frontend atau GitHub.
- RLS aktif dan tidak ada policy publik; akses tabel dilakukan oleh Netlify Function.
- Siapa pun yang mengetahui kode akses dapat membaca/menambahkan data. Jangan bagikan kode.
- Ini bukan sistem autentikasi multi-pengguna. Untuk data yang sangat sensitif, gunakan autentikasi akun dan kebijakan akses yang lebih kuat.
- Riwayat menampilkan maksimal 5.000 baris terbaru dalam satu pemuatan.
- Tombol Excel memerlukan koneksi internet untuk memuat pustaka SheetJS dari CDN.
- Jika mengganti kode akses, ubah `APP_ACCESS_CODE` di Netlify dan lakukan deploy ulang.
- Setelah mengubah environment variables, lakukan deploy ulang agar Function menggunakan nilai terbaru.

## Struktur folder
```
data-laporan-pribadi/
├── index.html
├── styles.css
├── app.js
├── netlify.toml
├── README-ID.md
├── .gitignore
├── netlify/
│   └── functions/
│       └── reports.mjs
└── supabase/
    └── schema.sql
```
