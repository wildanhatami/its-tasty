# PROGRESS — It's Tasty

Log harian progres pengembangan. Diperbarui di akhir sesi koding.

---

## Senin, 10 Agustus 2026

### Progress Hari Ini

**Perbaikan bug NextAuth Google OAuth** (fokus utama, commit `14ce389`):

1. **Penanganan `signIn` callback** — sebelumnya error Notion apa pun (timeout, rate-limit, env var salah) otomatis `return false` sehingga menolak login dan mengarahkan user ke `/login` dengan pesan error yang menyesatkan. Sekarang `signIn` **selalu `return true`** untuk akun Google valid; sinkronisasi user ke Notion tetap dicoba tapi kegagalannya hanya dicatat di log, dan role jatuh ke default `customer` di `jwt` callback.
2. **Panggilan Notion API pada `jwt` callback** — diperbaiki agar tidak crash saat Notion tidak bisa dijangkau: dibungkus `try/catch` dengan `withTimeout(8000ms)` dan fallback `role: 'customer'` + `notionUserId: undefined`, plus log error yang menyertakan email user. Sebelumnya error dari `getOrCreateUser` di callback ini bisa memutus alur pembuatan sesi.
3. **`withTimeout` pada callback auth** — diterapkan 8 detik di `signIn`/`jwt` (login pertama) dan 5 detik di refresh role, agar request tidak menggantung saat cold start Vercel.
4. **Logging yang lebih baik** — `getUserByEmail`/`createUser` kini menyertakan email, databaseId, dan pesan error; ditambah warning eksplisit saat `NOTION_TOKEN` / `NOTION_USERS_DATABASE_ID` hilang (misconfig production paling umum).
5. **Penyesuaian env vars** — `AUTH_URL` / `NEXTAUTH_URL` disamakan dengan domain production `https://its-tasty.vercel.app` (juga didaftarkan sebagai redirect URI di Google OAuth Console; `http://localhost:3000` untuk dev).

**Kerjaan lain hari ini** (sesi pagi):

- Rename konfigurasi project ke `its-tasty` (commit `0535d78`).
- Auto logout setelah 5 menit idle & saat tab ditutup (`IdleTimer`, commit `4a542f6`).
- Perbaikan ganti role admin, urutan pemesanan per kartu, pembersihan kode Notion yang mati (commit `2f9d261`).
- Font Poppins di admin, input ukuran/harga responsif & bisa dikosongkan (commit `9457ab3`).

### File yang Diubah/Dibuat

Fokus perbaikan auth (commit `14ce389`):

- `src/lib/auth.ts` — signIn/jwt callback, withTimeout, fallback role, cookies session.
- `src/lib/notion-users.ts` — logging error + warning env var hilang.

Dokumentasi hari ini:

- `AGENTS.md` — ditulis ulang: tech stack, struktur, aturan koding, env vars.
- `CLAUDE.md` — import `@AGENTS.md` + ringkasan instruksi untuk Claude Agent.
- `PROGRESS.md` — file ini.

### Status / Known Issues

- **Perlu dites**: login Google di production (`https://its-tasty.vercel.app`) — pastikan login sukses, role `admin` terbaca, dan dashboard admin bisa diakses. Uji juga kondisi Notion down (simulasi) untuk memastikan login tetap lolos.
- **Perlu dites**: cold start di Vercel — pastikan tidak ada request yang menggantung > 8 detik saat session pertama setelah idle.
- **Perlu dites**: refresh role otomatis 60 detik — ubah role user di dashboard admin lalu cek sesi tanpa login ulang.
- **Catatan**: `jwt` callback masih memanggil Notion (getOrCreateUser) di luar `signIn` saat login pertama — dua panggilan per login masih mungkin terjadi; pantau rate-limit Notion bila perlu.

### Next Steps Besok

1. Deploy/verifikasi perbaikan auth ke Vercel dan tes alur login Google di production (sukses, role admin, redirect).
2. Tes kondisi Notion timeout/gagal di production: login tetap berhasil dengan role `customer`.
3. Pastikan semua env var production terisi benar di Vercel Project Settings (cek `NOTION_TOKEN`, `NOTION_USERS_DATABASE_ID`, `AUTH_URL`, `GOOGLE_CLIENT_*`).
4. Evaluasi kemungkinan menghilangkan panggilan Notion ganda saat login (cukup satu sumber sinkronisasi) bila rate-limit Notion menjadi masalah.
