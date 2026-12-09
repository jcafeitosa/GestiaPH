import { createAuthClient } from "better-auth/react";
import { twoFactorClient } from "better-auth/client/plugins";

const apiUrl = import.meta.env.PUBLIC_API_URL;
if (!apiUrl) throw new Error("PUBLIC_API_URL is required");

export const authClient = createAuthClient({
  baseURL: apiUrl,
  fetchOptions: { credentials: "include" },
  plugins: [
    twoFactorClient({
      onTwoFactorRedirect() {
        window.location.assign("/mfa");
      },
    }),
  ],
});
