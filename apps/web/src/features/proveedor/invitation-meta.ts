/**
 * RF-108 (#380): the vendor invitation page must never be indexed nor leak a Referer. nginx already
 * sends `X-Robots-Tag: noindex, nofollow` and `Referrer-Policy: no-referrer` for /proveedor/ (see
 * nginx-config.test.ts); these meta directives repeat the protection when the SPA is served without
 * that location (dev/preview builds), and the referrer policy also covers links clicked from this
 * document. Returns a cleanup that removes the tags this call created.
 */
export function applyInvitationMetaTags(doc: Document): () => void {
  const created: HTMLMetaElement[] = [];
  const set = (name: string, content: string): void => {
    const existing = doc.head.querySelector(`meta[name="${name}"]`) as HTMLMetaElement | null;
    if (existing) {
      existing.content = content;
      return;
    }
    const meta = doc.createElement("meta");
    meta.name = name;
    meta.content = content;
    doc.head.appendChild(meta);
    created.push(meta);
  };
  set("robots", "noindex, nofollow");
  set("referrer", "no-referrer");
  return () => {
    for (const meta of created) meta.remove();
  };
}
