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

      // Sinkronisasi user ke Notion. Jika Notion gagal (timeout, rate-limit,
      // env var salah), login TETAP diizinkan — user mendapat role 'customer'
      // default dari jwt callback. Ini mencegah seluruh user terkunci keluar
      // hanya karena masalah koneksi Notion di sisi Vercel.
      try {
        const notionUser = await withTimeout(
          getOrCreateUser({
            name: user.name ?? user.email,
            email: user.email,
            googleId: account.providerAccountId,
          }),
          8000 // 8 detik — cukup toleran untuk cold start Vercel
        );

        if (!notionUser) {
          console.warn(
            '[auth] signIn: getOrCreateUser returned null untuk',
            user.email,
            '— cek NOTION_TOKEN & NOTION_USERS_DATABASE_ID di Vercel env vars.'
          );
        }
      } catch (error) {
        // Log detail error agar mudah di-debug dari Vercel Logs,
        // tapi JANGAN return false — login tetap diizinkan.
        console.error('[auth] signIn: Notion error (login tetap diizinkan):', {
          email: user.email,
          message: error instanceof Error ? error.message : String(error),
          notionUsersDbId: process.env.NOTION_USERS_DATABASE_ID ? 'SET' : 'MISSING',
          notionToken: process.env.NOTION_TOKEN ? 'SET' : 'MISSING',
        });
      }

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

          if (notionUser) {
            token.role = notionUser.role;
            token.notionUserId = notionUser.notionPageId;
          } else {
            // Notion berhasil dipanggil tapi user tidak bisa dibuat/ditemukan
            token.role = 'customer' as UserRole;
            token.notionUserId = undefined;
            console.warn('[auth] jwt: notionUser null untuk', user.email);
          }
        } catch (error) {
          // Fallback ke role default — jangan crash jwt callback
          token.role = 'customer' as UserRole;
          token.notionUserId = undefined;
          console.error('[auth] jwt: Notion error saat login pertama:', {
            email: user.email,
            message: error instanceof Error ? error.message : String(error),
          });
        }
        token.roleCheckedAt = Date.now();
      }
      // Refresh role dari Notion secara periodik (setiap 60 detik) agar
      // perubahan role dari admin langsung berlaku tanpa harus login ulang.
      // Dilewati di Edge runtime agar tidak memblok middleware.
      else if (token.email && process.env.NEXT_RUNTIME !== 'edge') {
        const now = Date.now();
        const lastCheck =
          typeof token.roleCheckedAt === 'number' ? token.roleCheckedAt : 0;
        if (now - lastCheck > 60_000) {
          token.roleCheckedAt = now;
          try {
            const notionUser = await withTimeout(getUserByEmail(token.email), 5000);
            if (notionUser) {
              token.role = notionUser.role;
              token.notionUserId = notionUser.notionPageId;
            }
          } catch (error) {
            console.warn('[auth] Refresh role gagal, lanjut pakai role lama:', error);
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
