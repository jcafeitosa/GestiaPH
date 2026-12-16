// Portal and pilot links shared by every page. The public build must not guess the app
// origin: a development fallback would send visitors from a public page to localhost.
const appUrl = import.meta.env.PUBLIC_APP_URL;
if (import.meta.env.PROD && !appUrl) {
  throw new Error("PUBLIC_APP_URL is required for the public site build.");
}

export const portal = (appUrl ?? "http://127.0.0.1:8080").replace(/\/$/, "");

// Links into the app carry the ADR-009 UTM parameters so each landing section that sends
// a visitor is recorded. utm_campaign names the section that sends the visitor:
//   header      navigation link in the header (home page)
//   cta-final   closing call to action (home page)
//   cluster-<slug>  call to action on a cluster page
//   legal       link in the legal pages
// ADR-009 lists header, hero, cta-final, perfil and footer; cluster-<slug> and legal are
// used by the code but not yet listed there. Add a campaign here and in ADR-009 together.
export const appLink = (path: string, campaign: string): string => {
  const url = new URL(`${portal}${path}`);
  url.searchParams.set("utm_source", "gestiaph.co");
  url.searchParams.set("utm_medium", "landing");
  url.searchParams.set("utm_campaign", campaign);
  return url.toString();
};

// Pilot CTA target. Without PUBLIC_PILOT_URL it points at the pilot section of the home page;
// pages other than the home page pass "/#piloto" explicitly.
export const pilotUrl = import.meta.env.PUBLIC_PILOT_URL || "#piloto";

// Optional API base for the pilot request form. Empty = no form; the section keeps the CTA.
export const apiUrl = (import.meta.env.PUBLIC_API_URL ?? "").trim().replace(/\/$/, "") || undefined;
