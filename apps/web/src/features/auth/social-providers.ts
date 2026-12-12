// Social sign-in buttons render only for providers listed in VITE_AUTH_SOCIAL_PROVIDERS
// (comma-separated: google,apple,microsoft) AND enabled on the API. With the variable unset,
// no social buttons or separator appear. OAuth credentials are not configured yet.
export const SOCIAL_PROVIDERS = ["google", "apple", "microsoft"] as const;
export type SocialProvider = (typeof SOCIAL_PROVIDERS)[number];

export function enabledSocialProviders(raw: string | undefined = import.meta.env.VITE_AUTH_SOCIAL_PROVIDERS): SocialProvider[] {
  const wanted = (raw ?? "").split(",").map((s) => s.trim().toLowerCase());
  return SOCIAL_PROVIDERS.filter((p) => wanted.includes(p));
}
