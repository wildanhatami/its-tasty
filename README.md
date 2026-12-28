# It’s Tasty

Katalog kue rumahan berbahasa Indonesia. Dua aplikasi Next.js menggunakan satu proyek Supabase per lingkungan. Pengunjung tidak perlu akun. Situs tidak memproses pesanan.

| Aplikasi | Direktori Vercel | Pengembangan |
| --- | --- | --- |
| Katalog | `apps/web` | `npm run dev` · 3000 |
| Studio katalog | `apps/admin` | `npm run dev:admin` · 3001 |

Pasang Node.js 22 dan jalankan `npm ci` dari akar repo. Ikuti [panduan konfigurasi, akses, dan pemulihan](docs/SETUP.md) sebelum memulai. Jalankan `npm run lint` dan `npm run build` sebelum membuka pull request.

## Mengelola katalog

1. Masuk dengan akun Google yang sudah didaftarkan pemilik di Supabase.
2. Pilih **Produk** dan tentukan kategori. Isi satu baris per penawaran. Ukuran dan rasa boleh kosong. Untuk banyak kombinasi, masukkan daftar ukuran dan rasa dipisahkan koma lalu pilih **Buat kombinasi**. Hapus baris yang tidak dijual. Masukkan harga dalam rupiah utuh. Untuk box, isi jumlah buahnya. Gunakan opsi pisah kartu bila satuan dan box ingin ditampilkan terpisah.
3. Centang **Tersedia untuk isi paket** pada pilihan yang diizinkan. Gunakan **Khusus isi paket** jika kue hanya tampil di dalam paket. Kue ini tidak memerlukan harga atau foto tersendiri. Produk yang tampil sendiri memerlukan deskripsi dan foto JPG, PNG atau WebP maksimal 3,5 MB dan 26 megapiksel. Periksa potongan tengah 6:5.
4. Tekan **Simpan draf**. Owner dan Admin berbagi satu draf per produk atau paket. Versi publik masih sama. Buka **Pratinjau** untuk melihat harga dan tampilan HP serta desktop. Tekan **Terbitkan** setelah memeriksa revisi terakhir. Jika ada konflik, salin perubahan Anda dan muat versi terbaru sebelum menyunting ulang. Jika koneksi terputus, periksa status di tab baru dahulu.
5. Terbitkan produk sebelum menambahkannya ke paket. Untuk **Paket tetap**, pilih jumlah buah atau box utuh tiap komponen. Untuk **Paket bebas pilih**, isi jumlah buah per box dan tentukan batas per produk atau per rasa. Dua ukuran rasa yang sama berbagi batas rasa. Kosongkan batas untuk membebaskan jumlah sampai box penuh. Harga paket diisi terpisah.
6. **Sembunyikan** menghentikan penayangan. **Buang draf** membatalkan perubahan bersama. **Hapus** menghilangkan item dan draf. Lepaskan komponen dari seluruh paket terkait, termasuk draf dan paket tersembunyi, sebelum menghapusnya. Untuk menayangkan kembali item tersembunyi, simpan draf, periksa pratinjau dan terbitkan.

Beranda tetap menampilkan identitas dan kontak ketika katalog kosong. Tautan dan halaman katalog aktif otomatis saat produk pertama terbit. Foto utama beranda berasal dari [foto yang sudah digunakan pada situs lama](https://images.unsplash.com/photo-1578985545062-69928b1d9587).

## Mengelola website

Hanya Owner yang bisa membuka [Kelola Website](https://its-tasty-admin.vercel.app/website). Admin biasa hanya melihat **Produk & Paket**. Pilih **Beranda** untuk mengganti lokasi, judul, pengantar, foto utama dan judul galeri. Pilih **Tentang Kami** untuk mengedit cerita. Pisahkan paragraf dengan baris kosong. Foto cerita bersifat opsional dan bisa dihapus. Isi deskripsi singkat setiap foto.

1. Pilih JPG, PNG, atau WebP hingga 3,5 MB dan 26 megapiksel. Foto baru hanya dipratinjau di browser sampai Anda menerbitkannya.
2. Tekan **Pratinjau**, periksa potongan gambar di **HP** dan **Desktop**, lalu gunakan **Edit lagi** jika perlu. Belum ada draf tersimpan. Jangan tutup tab bila masih mengedit.
3. Tekan **Terbitkan** sekali. Setelah konfirmasi, muat ulang situs publik. Jika ada konflik, salin tulisan Anda, muat versi terkini dan periksa perubahan dari sesi lain sebelum mencoba kembali.

Hanya pemilik bisa membuka **Kontak & Footer** untuk mengubah informasi layanan opsional, slogan, alamat, Maps, WhatsApp, Instagram dan TikTok. Gunakan kode negara untuk WhatsApp serta nama akun untuk media sosial. Periksa tautan di atas pratinjau sebelum menerbitkan. Satu akun Instagram berlaku untuk footer dan tombol Tentang Kami.
