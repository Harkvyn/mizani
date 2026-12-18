import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import Credentials from "next-auth/providers/credentials";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { prisma } from "@/lib/db";

const adminEmails = (process.env.ADMIN_EMAILS || "")
  .split(",")
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean);

export const devLoginEnabled =
  process.env.AUTH_DEV_LOGIN === "true" && process.env.NODE_ENV !== "production";

export const googleEnabled = Boolean(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET);

const providers = [];
// Akun yang dibuat Admin/seed lebih dulu (tanpa tautan Google) tetap bisa login dengan email yang sama.
// Aman untuk Google karena email sudah diverifikasi oleh Google.
if (googleEnabled) providers.push(Google({ allowDangerousEmailAccountLinking: true }));
if (devLoginEnabled) {
  providers.push(
    Credentials({
      id: "dev",
      name: "Login pengembangan",
      credentials: { email: {}, name: {}, role: {} },
      async authorize({ email, name, role }) {
        if (!email) return null;
        const roles = ["ADMIN", "ADVOKAT", "STAFF", "KEUANGAN", "CLIENT"];
        const r = roles.includes(role) ? role : "CLIENT";
        return prisma.user.upsert({
          where: { email: email.toLowerCase() },
          update: {},
          create: { email: email.toLowerCase(), name: name || email.split("@")[0], role: r },
        });
      },
    }),
  );
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(prisma),
  session: { strategy: "jwt" },
  providers,
  pages: { signIn: "/masuk" },
  callbacks: {
    jwt({ token, user }) {
      if (user) token.uid = user.id;
      return token;
    },
    session({ session, token }) {
      if (token.uid) session.user.id = token.uid;
      return session;
    },
  },
  events: {
    async createUser({ user }) {
      if (user.email && adminEmails.includes(user.email.toLowerCase())) {
        await prisma.user.update({ where: { id: user.id }, data: { role: "ADMIN" } });
      }
    },
  },
});
