import { createAuthClient } from "better-auth/react";
import { twoFactorClient } from "better-auth/client/plugins";

// Same origin as the web app: Vite proxies /api/auth to the API (see vite.config.ts).
// Default basePath (/api/auth) per Better Auth client docs.
// twoFactorClient adds authClient.twoFactor (enable, verifyTotp) for the account security page.
export const authClient = createAuthClient({ plugins: [twoFactorClient()] });

export const { useSession, signIn, signUp, signOut } = authClient;
