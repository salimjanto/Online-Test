# Online Test Pro

Platform ujian digital mandiri untuk sekolah. Proyek ini merupakan implementasi independen berdasarkan kebutuhan fitur yang dijelaskan secara publik, bukan salinan kode dari repository lain.

## Fitur pada rilis awal
- Dashboard administrasi responsif.
- Membuat dan mengelola ujian.
- Sembilan format soal: pilihan ganda, pilihan ganda kompleks, benar/salah, jawaban singkat, isian rumpang, numerik, menjodohkan, mengurutkan, dan uraian.
- Pengaturan nama sekolah, nama aplikasi, logo, dan warna aksen.
- Edisi self-hosted tanpa pengunci langganan aplikasi.
- Mode peserta untuk mengerjakan ujian dari pratinjau admin.
- Penilaian otomatis dasar untuk soal objektif, jawaban singkat, dan numerik.
- Rekap hasil pengumpulan lokal pada browser yang sama.
- Data demo dan penyimpanan lokal browser untuk evaluasi antarmuka.

## Jalankan secara lokal
Persyaratan: Node.js 20 atau lebih baru.

```bash
npm install
npm run dev
```

Buka URL lokal yang ditampilkan Vite.

## Build produksi
```bash
npm run build
npm run preview
```

## Batasan rilis awal
Rilis ini adalah fondasi frontend yang dapat dijalankan. Data ujian dan branding masih tersimpan di browser, bukan database bersama. Login Google, penyimpanan peserta lintas perangkat, penilaian AI, timer tervalidasi server, analitik kelas, tautan ujian publik, dan server MCP belum diaktifkan. Jangan gunakan untuk ujian resmi sebelum backend, autentikasi, kontrol akses, dan database dipasang serta diuji.

## Tahap integrasi produksi
1. Siapkan PostgreSQL dan jalankan skema pada `database/schema.sql`.
2. Tambahkan backend API dan autentikasi Google OAuth.
3. Simpan rahasia hanya pada environment server, bukan di frontend.
4. Tambahkan penyimpanan objek untuk logo/gambar soal.
5. Hubungkan provider AI dengan pembatasan kuota dan evaluasi keluaran.
6. Implementasikan endpoint MCP dengan OAuth/otorisasi dan validasi input.
7. Jalankan pengujian keamanan, beban, dan alur ujian end-to-end.

## Lisensi
Hak atas implementasi baru ini mengikuti lisensi yang dicantumkan pada repository ini. Integrasi pihak ketiga tetap tunduk pada lisensi dan ketentuan masing-masing penyedia.