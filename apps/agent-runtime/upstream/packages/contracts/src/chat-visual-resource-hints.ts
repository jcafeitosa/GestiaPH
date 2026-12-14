// Two linear steps instead of one backtracking pattern: find each <link> tag, then test it.
// No length cap, so a long tag is still neutralized (fail-closed).
const LINK_TAG = /<link\b[^>]*>/giu;
const RESOURCE_HINT_REL = /\brel\s*=\s*["']?[^"'>]*\b(?:dns-prefetch|preconnect|prefetch|prerender|preload|modulepreload)\b/iu;

export function withoutResourceHints(html: string): string {
  return html.replace(LINK_TAG, (tag) => (RESOURCE_HINT_REL.test(tag) ? "" : tag));
}
