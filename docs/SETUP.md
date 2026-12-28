# Konfigurasi It’s Tasty

## Pemisahan lingkungan

- Preview menggunakan Supabase `itstasty-preview`. Production menggunakan `itstasty-catalog`. Jangan gunakan proyek lama `itstasty` atau kredensial Notion.
- Kedua aplikasi menggunakan `SUPABASE_URL` dan `SUPABASE_PUBLISHABLE_KEY` untuk lingkungan yang sesuai. Simpan nilai lokal dalam `.env.local` di masing-masing folder aplikasi. Aplikasi dilarang memakai service role. Untuk pengembangan lokal, gunakan proyek uji.
- Di Vercel, hubungkan repo yang sama ke dua proyek Next.js. Aktifkan penyertaan file di luar root aplikasi agar modul `shared` ikut dibangun. Pilih cabang Production `main`. Gunakan region Singapura dekat database.
- Aplikasi admin memakai `ADMIN_URL` untuk alamat utama tanpa garis miring akhir. Preview memakai `VERCEL_BRANCH_URL` jika `ADMIN_URL` tidak diatur. Alamat lokal bawaan adalah `http://localhost:3001`. Gunakan URL cabang yang didaftarkan saat login Preview.
- Untuk proyek kosong, jalankan migrasi di `supabase/migrations` sekali sesuai urutan. Periksa status migrasi sebelum menerapkan perubahan berikutnya. Operasi katalog memakai sesi Google admin dan RLS. Beranda publik memakai akses anonim, tanpa cookie admin.
- Buat klien OAuth web Google yang terpisah per lingkungan. Daftarkan callback yang diberikan panel Supabase Auth untuk Google. Masukkan ID dan rahasia klien di panel penyedia Google saja. Matikan penyedia email. Di URL Configuration, isi Site URL dengan origin admin dan Redirect URLs dengan alamat lengkap yang berakhir `/auth/callback`. Hindari wildcard. Kode login memakai PKCE.

## Akses pemilik

Hanya pemilik yang boleh memiliki akses pengelolaan database. Jangan undang pengelola katalog menjadi anggota proyek Supabase. Di Table Editor, buka tabel `public.catalog_admins` pada proyek yang tepat.

- Tambah satu baris berisi email Google huruf kecil tanpa spasi, biarkan `user_id` kosong dan `active` aktif. Login pertama yang terverifikasi mengikat UUID pengguna.
- Untuk mencabut akses, nonaktifkan `active`. Permintaan berikutnya ditolak meski sesi lama masih ada. Jika mengaktifkan kembali akun yang sama, pertahankan UUID. Untuk pergantian akun, nonaktifkan yang lama dan buat baris baru.
- Jangan memberi izin tabel ini kepada `anon` atau `authenticated`. Tidak adanya kebijakan baca pada tabel daftar admin bersifat disengaja. Peran aplikasi tidak dapat mengubah daftar admin.

## Pengujian

Gunakan Chrome lokal melalui `CHROME_PATH` atau pasang Chromium dengan `npx playwright install chromium`. Kedua skrip menerima `BASE` (origin situs publik tanpa garis miring akhir).

- `node tests/empty.cjs` memerlukan katalog kosong dan `ADMIN` yang menunjuk ke origin admin. Periksa pengalihan katalog, halaman lama, keterbacaan beranda, pembatasan foto dan dashboard.
- `node tests/photos.cjs` memerlukan produk berfoto yang sudah terbit di Preview. Untuk Preview terlindungi, berikan URL akses sementara ke proses melalui `PREVIEW_ACCESS` dengan origin yang sama. Jangan mencetak atau menyimpan tautan. Uji lima sesi baru per lebar layar dan kunjungan ulang. Batas median foto pertama 2.000 ms. LCP dicatat terpisah. Ulangi setelah mengganti foto dan setelah satu jam.
- Jalankan `node --experimental-strip-types --test tests/*.mjs` dan jalankan `supabase/tests/studio.sql` hanya di proyek uji. `supabase/tests/catalog.sql` menguji format lama sebelum migrasi `catalog_studio`. Identitas simulasi dan transaksi uji dibatalkan. Uji juga dengan sesi Google sungguhan saat akses diaktifkan dan dicabut. Pastikan foto draf tidak tersedia bagi anonim.
- Periksa harga per ukuran, kedua tipe paket, penggantian foto dan produk terakhir yang dinonaktifkan. Jangan membuat produk uji di Production.

## Rilis dan pemulihan

Tinjau deployment Preview dari pull request. Verifikasi login dan daftar admin sebelum mengalihkan domain publik. Jangan memasukkan produk contoh. Data katalog dibaca per permintaan sehingga dua proyek tidak perlu saling mengirim kunci invalidasi cache. Foto WebP 480 dan 960 piksel mendapat UUID baru untuk tiap penggantian. Salinan publik yang sudah diunduh dapat bertahan di cache hingga 60 detik. Draf baru hanya dapat dibaca admin.

Sebelum menerapkan `catalog_studio`, cadangkan katalog, isi website dan objek Storage. Uji pemulihan di database terisolasi. Pulihkan foto sebelum produknya. Saat memulihkan salinan tabel lama, gunakan pemulihan data sebelum pemasangan trigger agar nomor revisi tetap sama. Bandingkan ID, revisi dan harga. Jalankan migrasi dalam satu transaksi. Versi lama tetap dapat membaca tabel lama tetapi tidak dapat menulis. Periksa data lama yang ditandai sebelum menyimpan ulang. Isi `NEXT_PUBLIC_SITE_URL` di admin jika membutuhkan tautan versi terbit ke origin Preview tertentu.

Setelah kedua aplikasi di lingkungan yang sama siap, periksa akses anonim dan login admin. Buka penulisan dengan `update private.menu_config set writable=true where singleton`. Ulangi pemeriksaan akses. Selama gangguan, ubah nilai ini ke `false` untuk membekukan penyimpanan katalog. Pertahankan draf, foto dan versi terbit. Sebelum penulisan pertama, kedua aplikasi dapat dikembalikan ke deployment terdahulu untuk pembacaan saja. Sesudah ada penulisan, gunakan deployment yang mendukung `catalog_read` dan format baru. Periksa harga, paket, foto dan hak akses sebelum membuka kembali penulisan.

## Editor situs

Sesudah migrasi katalog, jalankan site_content lalu owner_website. Pengisian awal memakai isi rilis sebelumnya, dengan foto bawaan di shared/bakery.webp. Jangan mengulang migrasi yang sudah tercatat. Jika memakai konektor Supabase, cocokkan juga nama migrasi karena stempel waktu server bisa berbeda dari nama berkas.

Tetapkan is_owner di catalog_admins melalui Supabase hanya pada satu baris pemilik aktif yang telah masuk lewat Google dan memiliki user_id. Biarkan false untuk semua pengelola lain. Verifikasi akses melalui /website. Jika akses dicabut, sesi lama gagal pada penyimpanan berikutnya. Admin biasa hanya mengelola Produk & Paket. Hanya pemilik aktif yang dapat membuka Kelola Website dan menerbitkan Beranda, Tentang Kami, foto situs serta Kontak & Footer. Admin biasa yang membuka /website langsung akan kembali ke katalog admin. Foto dan nama produk terbit tetap bisa muncul di galeri Beranda secara otomatis.

- Jalankan supabase/tests/site.sql khusus di Preview. Identitas uji, perubahan pemilik, dan penyuntingan halaman dibatalkan di akhir transaksi.
- Jalankan node --experimental-strip-types --test tests/website-input.mjs di Node.js 22. Gunakan node tests/website.cjs untuk pengujian Playwright dengan BASE dan ADMIN sesuai lingkungan. PERF=1 menambahkan lima sesi baru dan pengukuran kunjungan ulang. Gunakan PREVIEW_ACCESS hanya untuk URL sementara dari deployment publik Preview yang sama.
- Uji pemberitahuan konflik dari dua tab dan pastikan kontak tidak tertimpa. Periksa foto cerita saat diisi dan dikosongkan, serta galeri saat produk terbit dan kosong.

### Pemulihan isi website

Di SQL Editor milik pemilik, periksa private.site_backup untuk versi sebelumnya per bagian dan waktu penyimpanan. Salin versi tersebut beserta versi aktif secara privat sebelum memperbaiki data. Pulihkan hanya kolom konten bagian yang bersangkutan melalui editor. Untuk foto lama, ambil tiga berkas dari folder UUID foto di Storage bila perlu, lalu unggah kembali ukuran terbesar lewat editor. Foto utama bawaan berasal dari shared/bakery.webp. Jangan menyalin nomor revisi atau mengubah hak akses untuk pemulihan.

Ruang site-images bersifat privat. Akses anonim hanya diizinkan untuk foto yang sedang terbit. Salinan foto yang pernah terbit bisa bertahan hingga 60 detik di cache. Cadangan menyimpan satu revisi per bagian. Saat merawat kuota, periksa folder lama terhadap site_pages dan private.site_backup. Bersihkan hanya berkas yang sudah tidak dirujuk dan tidak sedang diunggah. Jika perlu mengembalikan aplikasi, rollback proyek Vercel terkait tanpa menghapus tabel atau menjalankan ulang seed.
