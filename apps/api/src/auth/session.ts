import { Elysia } from "elysia";
import { auth } from "./auth.ts";

export const authMacro = new Elysia({ name: "auth-macro" }).macro({
  auth: {
    async resolve({ status, request: { headers } }) {
      const session = await auth.api.getSession({ headers, query: { disableCookieCache: true } });
      if (!session) return status(401, { error: "unauthenticated", message: "Inicia sesión para continuar." });
      return { user: session.user, session: session.session };
    },
  },
});
