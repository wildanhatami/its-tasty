@AGENTS.md

# Instruksi untuk Claude Agent

Seluruh aturan project (tech stack, struktur, env vars, perintah) diimpor dari `@AGENTS.md` — baca dulu sebelum menulis kode.

## Ringkasan untuk Claude

- **Project**: It's Tasty — landing page + toko online bakery Indonesia (katalog, checkout via WhatsApp, dashboard admin), deploy di Vercel.
- **Sumber kebenaran**: Notion API (4 database: Produk, Users, Orders, Testimonials). Users menyimpan role `customer` / `admin`.
- **Auth**: Auth.js v5 (Google OAuth, JWT). Aturan penting: login Google TIDAK BOLEH ditolak hanya karena Notion gagal — `signIn` selalu `return true` untuk akun valid, `jwt` fallback ke role `customer`.
- **Bahasa**: Komentar, UI, dan log memakai bahasa Indonesia.
- **Verifikasi**: Jalankan `npm run lint` (dan `npm run build` bila perlu) sebelum selesai.
- **Sekuriti**: Jangan pernah menulis nilai env var ke file selain `.env.local`.
