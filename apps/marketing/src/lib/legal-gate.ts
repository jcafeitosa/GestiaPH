// G-LEGAL-MKT build gate (#322, RF-035): the public site stays unindexed until the legal
// review closes the gate. The gate is a build flag, never a comment or banner in the
// published HTML: PUBLIC_G_LEGAL_MKT_OPEN=true (and PUBLIC_ENVIRONMENT=production) is
// required to index. Default is closed, so a production build without the flag is noindex.

export function isLegalGateOpen(raw: string | null | undefined): boolean {
  return raw?.trim().toLowerCase() === "true";
}

export function isSiteIndexable(input: {
  environment?: string;
  legalGate?: string | null;
  noindex?: boolean;
}): boolean {
  return input.environment === "production" && isLegalGateOpen(input.legalGate) && !input.noindex;
}
