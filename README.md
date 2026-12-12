# Online Test Pro

Platform ujian digital mandiri untuk sekolah. Implementasi independen dengan React, TypeScript, Vite, Vercel Serverless Functions, dan PostgreSQL.

## Fitur implementasi saat ini

- Login administrator melalui Google OAuth 2.0.
- Pembatasan login melalui daftar email `ALLOWED_ADMIN_EMAILS`.
- Sesi administrator menggunakan cookie HttpOnly dan JWT bertanda tangan.
- Data sekolah, identitas visual, ujian, soal, percobaan, jawaban, dan nilai tersimpan pada PostgreSQL.
- Dashboard administrasi, pembuatan, pengubahan, publikasi, dan penghapusan ujian.
- Sembilan jenis soal: pilihan ganda, pilihan ganda kompleks, benar/salah, jawaban singkat, isian rumpang, numerik, menjodohkan, mengurutkan, dan uraian.
- Tautan peserta publik berbentuk `/u/{slug}`. Peserta tidak memerlukan akun.
- Timer ujian dibuat dan diperiksa oleh waktu database server. Pengumpulan setelah tenggat ditandai kedaluwarsa.
- Penilaian objektif dasar dilakukan di server. Esai belum memiliki alur koreksi guru.
- Pengaturan nama sekolah, nama aplikasi, logo, dan warna utama disimpan ke database.
- Edisi self-hosted tanpa pengunci langganan aplikasi.

## Arsitektur

- Frontend: React 19, TypeScript, Vite.
- Backend: Vercel Node.js Functions di direktori `api/`.
- Database: PostgreSQL. Skema awal berada di `database/schema.sql`.
- Autentikasi: Google OAuth 2.0, validasi ID token, dan cookie sesi HttpOnly.
- Waktu ujian: `started_at` dan `deadline_at` dihitung di PostgreSQL, bukan berdasarkan jam browser.

## Persiapan database

1. Buat database PostgreSQL melalui Neon, Supabase, atau layanan PostgreSQL lain.
2. Buka SQL editor database.
3. Jalankan seluruh isi `database/schema.sql`.
4. Salin connection string PostgreSQL. Gunakan koneksi SSL untuk deployment produksi.

## Persiapan Google OAuth

1. Buka Google Cloud Console dan pilih atau buat project.
2. Konfigurasikan OAuth consent screen.
3. Buat OAuth Client ID dengan tipe aplikasi Web.
4. Tambahkan domain deployment sebagai Authorized JavaScript origin jika diperlukan oleh konfigurasi Google.
5. Tambahkan URL berikut sebagai Authorized redirect URI:

```text
https://YOUR-DOMAIN/api/auth/callback
```

6. Simpan Client ID dan Client Secret. Jangan masukkan rahasia ke kode frontend atau commit Git.

## Environment variables

Salin nama variabel dari `.env.example` ke Vercel Project Settings > Environment Variables.

| Variable | Keterangan |
|---|---|
| `DATABASE_URL` | Connection string PostgreSQL |
| `DATABASE_SSL` | Isi `require` untuk database TLS |
| `GOOGLE_CLIENT_ID` | OAuth Client ID |
| `GOOGLE_CLIENT_SECRET` | OAuth Client Secret |
| `GOOGLE_REDIRECT_URI` | `https://YOUR-DOMAIN/api/auth/callback` |
| `SESSION_SECRET` | Rahasia acak minimal 32 karakter |
| `ALLOWED_ADMIN_EMAILS` | Daftar email Google yang diizinkan, dipisahkan koma |
| `DEFAULT_SCHOOL_NAME` | Nama sekolah saat database pertama kali diinisialisasi |
| `DEFAULT_APP_NAME` | Nama aplikasi awal |
| `NODE_ENV` | Gunakan `production` untuk deployment |

Contoh membuat SESSION_SECRET:

```bash
openssl rand -base64 48
```

Login ditolak jika `ALLOWED_ADMIN_EMAILS` kosong. Pengguna Google yang tidak terdaftar pada daftar tersebut tidak dapat masuk. Instalasi ini dirancang sebagai satu workspace sekolah per deployment.

## Deploy ke Vercel

1. Push repository ke GitHub.
2. Impor `salimjanto/Online-Test` ke Vercel.
3. Gunakan framework preset Vite.
4. Build command: `npm run build`.
5. Output directory: `dist`.
6. Tambahkan semua environment variables.
7. Pastikan Google OAuth redirect URI cocok persis dengan domain produksi.
8. Deploy ulang setelah mengubah environment variables.

Endpoint backend berada di direktori `api/`. Jangan mengarahkan endpoint `/api/*` ke file frontend.

## Alur penggunaan

1. Administrator membuka domain deployment.
2. Administrator memilih login Google. Email harus masuk dalam `ALLOWED_ADMIN_EMAILS`.
3. Pada login pertama, aplikasi membuat workspace sekolah.
4. Administrator membuat ujian dan menerbitkannya.
5. Tombol **Link Publik** membuka halaman peserta pada `/u/{slug}`.
6. Peserta mengisi nama, memulai ujian, dan mengirim jawaban.
7. Server menyimpan tenggat waktu, jawaban, status, dan nilai ke PostgreSQL.
8. Administrator melihat hasil pada menu Hasil & Analitik.

Sebelum login, buka `/api/health` pada domain deployment. Endpoint ini memeriksa koneksi database dan keberadaan konfigurasi Google OAuth, session secret, serta daftar administrator. Nilai rahasia tidak pernah dikembalikan.

## Endpoint API utama

| Endpoint | Fungsi |
|---|---|
| `GET /api/auth/google` | Memulai Google OAuth |
| `GET /api/auth/callback` | Callback OAuth dan pembuatan sesi |
| `GET /api/auth/me` | Memeriksa sesi |
| `POST /api/auth/logout` | Mengakhiri sesi |
| `GET, POST /api/exams` | Daftar dan membuat ujian |
| `GET, PATCH, DELETE /api/exams/{id}` | Membaca, mengubah, dan menghapus ujian |
| `GET /api/school` | Membaca identitas sekolah |
| `PATCH /api/school` | Mengubah identitas sekolah |
| `GET /api/results` | Membaca hasil ujian sekolah |
| `GET /api/public/exams/{slug}` | Membaca informasi ujian publik tanpa kunci jawaban |
| `POST /api/public/exams/{slug}/start` | Memulai percobaan dan membuat deadline server |
| `POST /api/public/attempts/{id}/submit` | Mengirim jawaban dan menghitung nilai di server |

## Batasan dan pengamanan sebelum ujian resmi

- Jalankan skema SQL sebelum mengakses aplikasi. Repository tidak dapat membuat database eksternal tanpa kredensial.
- Masukkan environment variables di Vercel. Jangan commit file rahasia.
- Sistem saat ini menyiapkan satu workspace sekolah per deployment. Multi-tenant lintas sekolah memerlukan onboarding dan kebijakan isolasi tenant tambahan.
- Timer diperiksa oleh server saat pengumpulan. Jam yang terlihat di browser hanya indikator visual.
- Peserta harus tetap membuka halaman sampai jawaban dikirim. Penyimpanan otomatis jawaban saat peserta terputus belum diaktifkan.
- Penilaian esai, moderasi manual, ekspor laporan, randomisasi soal, batas percobaan, dan analitik lanjutan belum selesai.
- Tambahkan rate limiting, CAPTCHA atau mekanisme anti-bot, audit log, backup database, dan pengujian beban sebelum digunakan untuk ujian berskala besar.
- Lakukan pengujian end-to-end di domain deployment setelah kredensial dan database dikonfigurasi.

## Lisensi

Implementasi independen ini menggunakan MIT License. Ketentuan library dan layanan pihak ketiga tetap berlaku.
