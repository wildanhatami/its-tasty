import NextAuth from 'next-auth';
import Google from 'next-auth/providers/google';
import { getOrCreateUser, getUserByEmail } from '@/lib/notion-users';
import type { UserRole } from '@/lib/notion-users';

/** Batasi durasi panggilan Notion saat refresh role agar tidak menggantung request. */
function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return Promise.race([
    promise,
    new Promise((_: unknown, reject) =>
      setTimeout(() => reject(new Error('Timeout refresh role')), ms)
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

      try {
        // Ambil atau buat user di Notion
        const notionUser = await getOrCreateUser({
          name: user.name ?? user.email,
          email: user.email,
          googleId: account.providerAccountId,
        });

        if (!notionUser) return false;
        return true;
      } catch (error) {
        console.error('[auth] signIn callback error:', error);
        return false;
      }
    },

    async jwt({ token, account, user }) {
      // Saat pertama kali login, simpan email & role ke token
      if (account && user?.email) {
        const notionUser = await getOrCreateUser({
          name: user.name ?? user.email,
          email: user.email,
          googleId: account.providerAccountId,
        });
        token.role = notionUser?.role ?? 'customer';
        token.notionUserId = notionUser?.notionPageId;
        token.roleCheckedAt = Date.now();
      }
      // Refresh role dari Notion secara periodik agar perubahan role
      // (mis. di-promote/demo dari dashboard admin) langsung berlaku
      // tanpa harus login ulang.
      // Hanya dijalankan di runtime Node server (bukan Edge/middleware)
      // agar request tidak terganggu; kalau gagal pun tidak fatal.
      else if (token.email && process.env.NEXT_RUNTIME !== "edge") {
        const now = Date.now();
        const lastCheck =
          typeof token.roleCheckedAt === "number" ? token.roleCheckedAt : 0;
        if (now - lastCheck > 60_000) {
          token.roleCheckedAt = now;
          try {
            const notionUser = await withTimeout(getUserByEmail(token.email), 5000);
            if (notionUser) {
              token.role = notionUser.role;
              token.notionUserId = notionUser.notionPageId;
            }
          } catch (error) {
            console.warn("[auth] Refresh role gagal, lanjut pakai role lama:", error);
          }
        }
      }
      return token;
    },

    async session({ session, token }) {
      // Expose role dan userId ke client session
      if (session.user) {
        session.user.role = token.role as UserRole;
        session.user.notionUserId = token.notionUserId as string;
      }
      return session;
    },
  },
  pages: {
    signIn: '/login',
    error: '/login',
  },
});
