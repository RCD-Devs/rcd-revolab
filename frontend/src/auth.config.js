// Config compartida entre auth.js (Node, con Prisma) y middleware.js
// (Edge runtime). No debe importar nada que dependa de Prisma: el
// middleware corre en Edge y Prisma no es compatible con ese runtime.
export const authConfig = {
  // 12 h en vez de los 30 dias por defecto de Auth.js. El rol y el estado
  // reales igual se revalidan contra la BD en cada request (ver auth.js).
  session: { strategy: "jwt", maxAge: 12 * 60 * 60 },
  pages: { signIn: "/login" },
  providers: [],
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = user.role;
      }
      return token;
    },
    session({ session, token }) {
      if (session.user) {
        session.user.id = token.id;
        session.user.role = token.role;
      }
      return session;
    },
  },
};
