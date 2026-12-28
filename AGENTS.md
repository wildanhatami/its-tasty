<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# It’s Tasty

Katalog murni Next.js 16 App Router dan React 19. Gunakan npm workspaces dari akar repo. Panduan operasional ada di docs/SETUP.md. PROGRESS.md memuat riwayat versi sebelumnya.

- Baca panduan Next.js lokal di node_modules/next/dist/docs sebelum mengubah kode.
- apps/web hanya membaca katalog terbit secara anonim. Jangan tambahkan sesi pelanggan, alur transaksi atau rute admin.
- apps/admin menggunakan Supabase Auth Google, pemeriksaan akses di server dan RLS. Periksa izin pada setiap mutasi dan akses foto privat. Pemilik mengelola daftar admin di Supabase saja.
- shared memuat tipe, kueri dan gaya bersama. Simpan perubahan skema sebagai migrasi dan uji di Preview terlebih dahulu.
- Gunakan bahasa Indonesia untuk komentar dan pesan log. Jangan menampilkan rahasia atau menyimpan nilai variabel lingkungan di luar .env.local yang diabaikan git.
- Jalankan npm run lint dan npm run build sebelum menyelesaikan perubahan. Jangan commit kecuali diminta pengguna.
