import { createAuthClient } from "better-auth/react";

// Same origin as the web app: Vite proxies /api/auth to the API (see vite.config.ts).
// Default basePath (/api/auth) per Better Auth client docs.
export const authClient = createAuthClient();

export const { useSession, signIn, signUp, signOut } = authClient;
