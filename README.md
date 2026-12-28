# It’s Tasty

Katalog kue rumahan berbahasa Indonesia. Dua aplikasi Next.js menggunakan satu proyek Supabase per lingkungan. Pengunjung tidak perlu akun. Situs tidak memproses pesanan.

| Aplikasi | Direktori Vercel | Pengembangan |
| --- | --- | --- |
| Katalog | `apps/web` | `npm run dev` · 3000 |
| Studio katalog | `apps/admin` | `npm run dev:admin` · 3001 |

Pasang Node.js 22 dan jalankan `npm ci` dari akar repo. Ikuti [panduan konfigurasi, akses, dan pemulihan](docs/SETUP.md) sebelum memulai. Jalankan `npm run lint` dan `npm run build` sebelum membuka pull request.

## Mengelola katalog

1. Masuk dengan akun Google yang sudah didaftarkan pemilik di Supabase.
2. Pilih **Produk** dan isi nama, ukuran, serta harga dalam rupiah utuh. Setiap ukuran harus unik. Simpan sebagai draf bila foto atau deskripsi belum siap.
3. Tambahkan deskripsi dan foto JPG, PNG, atau WebP maksimal 3,5 MB dan 26 megapiksel. Bagian tengah foto dipotong ke rasio 6:5. Centang **Tampilkan di situs publik** lalu simpan.
4. Untuk **Paket tetap**, pilih ukuran produk dan jumlah tiap varian. Untuk **Paket bebas pilih**, tentukan jumlah yang boleh dipilih, daftar varian, dan syaratnya dalam deskripsi. Masukkan harga paket secara terpisah. Semua produk di paket terbit harus ikut terbit.
5. Untuk menyembunyikan produk, simpan sebagai draf. Nonaktifkan paket terkait lebih dahulu. Untuk menghapus ukuran, lepaskan ukuran itu dari semua paket, termasuk draf. Jika admin lain telah mengubah data, muat ulang sebelum mengulangi perubahan.

Beranda tetap menampilkan identitas dan kontak ketika katalog kosong. Tautan dan halaman katalog aktif otomatis saat produk pertama terbit. Foto utama beranda berasal dari [foto yang sudah digunakan pada situs lama](https://images.unsplash.com/photo-1578985545062-69928b1d9587).

## Mengelola website

Hanya Owner yang bisa membuka [Kelola Website](https://its-tasty-admin.vercel.app/website). Admin biasa hanya melihat **Produk & Paket**. Pilih **Beranda** untuk mengganti lokasi, judul, pengantar, foto utama dan judul galeri. Pilih **Tentang Kami** untuk mengedit cerita. Pisahkan paragraf dengan baris kosong. Foto cerita bersifat opsional dan bisa dihapus. Isi deskripsi singkat setiap foto.

1. Pilih JPG, PNG, atau WebP hingga 3,5 MB dan 26 megapiksel. Foto baru hanya dipratinjau di browser sampai Anda menerbitkannya.
2. Tekan **Pratinjau**, periksa potongan gambar di **HP** dan **Desktop**, lalu gunakan **Edit lagi** jika perlu. Belum ada draf tersimpan. Jangan tutup tab bila masih mengedit.
3. Tekan **Terbitkan** sekali. Setelah konfirmasi, muat ulang situs publik. Jika ada konflik, salin tulisan Anda, muat versi terkini dan periksa perubahan dari sesi lain sebelum mencoba kembali.

Hanya pemilik bisa membuka **Kontak & Footer** untuk mengubah slogan, alamat, Maps, WhatsApp, Instagram dan TikTok. Gunakan kode negara untuk WhatsApp serta nama akun untuk media sosial. Periksa tautan di atas pratinjau sebelum menerbitkan. Satu akun Instagram berlaku untuk footer dan tombol Tentang Kami.
