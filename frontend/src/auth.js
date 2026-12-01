// Config completa de Auth.js (runtime Node.js: la usan la ruta
// /api/auth/[...nextauth] y Server Components/Actions). Middleware usa
// auth.config.js en su lugar porque este archivo importa Prisma.
import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import prisma from "@revolab/backend/config/db";
import { verifyPassword } from "@revolab/backend/auth/password";
import { isAllowedInstitutionalEmail } from "@revolab/backend/validations/email";
import { authConfig } from "./auth.config";

export const { handlers, signIn, signOut, auth } = NextAuth({
  ...authConfig,
  callbacks: {
    ...authConfig.callbacks,
    // El JWT solo identifica a la persona: rol y estado se leen de la BD en
    // cada auth() (Route Handlers y Server Components). Asi desactivar a
    // alguien o cambiarle el rol aplica de inmediato, no cuando expire el
    // token (spec §9: sesion valida -> usuario activo -> rol). Devolver null
    // invalida la sesion y Auth.js limpia la cookie.
    // ponytail: 1 query por auth(); cachear por request si pesa.
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = user.role;
        return token;
      }
      if (!token.id) return null;

      const current = await prisma.user.findUnique({
        where: { id: token.id },
        select: { role: true, isActive: true },
      });
      if (!current?.isActive) return null;

      token.role = current.role;
      return token;
    },
  },
  providers: [
    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Contraseña", type: "password" },
      },
      async authorize(credentials) {
        const email = credentials?.email?.toString().trim().toLowerCase();
        const password = credentials?.password?.toString();

        if (!email || !password || !isAllowedInstitutionalEmail(email)) {
          return null;
        }

        const user = await prisma.user.findUnique({ where: { email } });
        if (!user || !user.isActive) return null;

        const isValid = await verifyPassword(password, user.passwordHash);
        if (!isValid) return null;

        return {
          id: user.id,
          email: user.email,
          name: user.nombre,
          image: user.avatarUrl ?? undefined,
          role: user.role,
        };
      },
    }),
  ],
});
