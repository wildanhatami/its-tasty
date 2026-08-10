import NextAuth from 'next-auth';
import Google from 'next-auth/providers/google';
import { getOrCreateUser, getUserByEmail } from '@/lib/notion-users';
import type { UserRole } from '@/lib/notion-users';

/** Batasi durasi panggilan Notion agar tidak menggantung request. */
function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return Promise.race([
    promise,
    new Promise((_: unknown, reject) =>
      setTimeout(() => reject(new Error(`Notion API timeout after ${ms}ms`)), ms)
    ) as Promise<T>,
  ]);
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [
    Google({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
    }),
  ],
  secret: process.env.AUTH_SECRET,
  session: {
    strategy: 'jwt',
  },
  cookies: {
    sessionToken: {
      name: process.env.NODE_ENV === 'production'
        ? '__Secure-authjs.session-token'
        : 'authjs.session-token',
      options: {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        secure: process.env.NODE_ENV === 'production',
      },
    },
  },
  callbacks: {
    async signIn({ user, account }) {
      // Hanya izinkan login via Google
      if (account?.provider !== 'google') return false;
      if (!user.email) return false;

      // Sinkronisasi user ke Notion dilakukan HANYA di jwt callback, bukan di
      // sini. Sebelumnya kedua callback memanggil getOrCreateUser sekaligus,
      // dan pada cold start Vercel salah satunya bisa timeout → createUser
      // membuat halaman duplikat ber-role 'customer' yang menimpa 'admin'
      // (query Notion juga tidak menjamin urutan hasil). Login TIDAK pernah
      // diblokir oleh kegagalan Notion.
      return true;
    },

    async jwt({ token, account, user }) {
      // Saat pertama kali login (account & user tersedia), ambil data user
      // dari Notion dan simpan ke JWT token.
      if (account && user?.email) {
        try {
          const notionUser = await withTimeout(
            getOrCreateUser({
              name: user.name ?? user.email,
              email: user.email,
              googleId: account.providerAccountId,
            }),
            8000
          );

          // getOrCreateUser sekarang melempar error bila gagal, jadi bila sampai
          // di sini berarti user pasti ada (NotionUser, tidak null).
          token.role = notionUser.role;
          token.notionUserId = notionUser.notionPageId;
          token.roleCheckedAt = Date.now();
          if (notionUser.role === 'admin') {
            console.info('[auth] jwt: role admin berhasil dimuat untuk', user.email);
          }
        } catch (error) {
          // Fallback ke role default — jangan crash jwt callback. Tapi jangan
          // diam-diam mengunci role 'customer': kegagalan di sini hampir selalu
          // transien (timeout/rate-limit cold start Vercel), jadi jadwalkan
          // retry cepat (~10 detik) lewat path refresh di bawah.
          token.role = 'customer' as UserRole;
          token.notionUserId = undefined;
          token.roleCheckedAt = Date.now() - 50_000;

          // Log detail error lengkap (status, code, message) agar terlihat
          // jelas di Vercel Runtime Logs.
          const err = error as { message?: string; status?: number; code?: string };
          console.error('[auth] jwt: Notion error saat login pertama:', {
            email: user.email,
            status: err?.status ?? 'N/A',
            code: err?.code ?? 'N/A',
            message: err?.message ?? (error instanceof Error ? error.message : String(error)),
          });
          console.warn('[auth] jwt: role akan dicoba di-refresh lagi dalam ~10 detik.');
        }
      }
      // Refresh role dari Notion secara periodik (setiap 60 detik) agar
      // perubahan role dari admin langsung berlaku tanpa harus login ulang.
      // Dilewati di Edge runtime agar tidak memblok middleware.
      // Saat refresh gagal, retry dipercepat (~10 detik) — tidak menunggu 60
      // detik penuh — sehingga role admin pulih dengan sendirinya segera
      // setelah Notion kembali stabil.
      else if (token.email && process.env.NEXT_RUNTIME !== 'edge') {
        const now = Date.now();
        const lastCheck =
          typeof token.roleCheckedAt === 'number' ? token.roleCheckedAt : 0;
        if (now - lastCheck > 60_000) {
          try {
            const notionUser = await withTimeout(getUserByEmail(token.email), 5000);
            token.roleCheckedAt = Date.now();
            if (notionUser) {
              token.role = notionUser.role;
              token.notionUserId = notionUser.notionPageId;
            }
          } catch (error) {
            token.roleCheckedAt = Date.now() - 50_000;
            const err = error as { message?: string; status?: number; code?: string };
            console.error('[auth] Refresh role gagal, retry ~10 detik:', {
              email: token.email,
              status: err?.status ?? 'N/A',
              code: err?.code ?? 'N/A',
              message: err?.message ?? (error instanceof Error ? error.message : String(error)),
            });
          }
        }
      }
      return token;
    },

    async session({ session, token }) {
      // Expose role dan userId ke client session
      if (session.user) {
        session.user.role = (token.role as UserRole) ?? 'customer';
        session.user.notionUserId = token.notionUserId as string | undefined;
      }
      return session;
    },
  },
  pages: {
    signIn: '/login',
    error: '/login',
  },
});
