import type { TranslatedLocale } from "@gestiaph/i18n";
import type { WhatsNewRelease } from "@gestiaph/ui/features/updates/whats-new";
import { z } from "zod";
import esUrl from "./whats-new/es.json?url&no-inline";
import ptUrl from "./whats-new/pt.json?url&no-inline";
import { releaseVersion } from "./whats-new-history";
import notesUrl from "./whats-new-releases.json?url&no-inline";

const TRANSLATED_NOTES_URLS: Record<Exclude<TranslatedLocale, "en">, string> = {
  es: esUrl,
  pt: ptUrl,
};

const releaseSchema = z.object({
  version: z.string().refine((value) => releaseVersion(value) !== null),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  notices: z.array(z.string()),
  groups: z.array(z.object({ type: z.enum(["added", "changed", "fixed"]), items: z.array(z.string()) })),
});

const whatsNewReleasesSchema = z.array(releaseSchema);

async function loadNotes(url: string, signal: AbortSignal): Promise<WhatsNewRelease[]> {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error("Release notes are unavailable.");
  return whatsNewReleasesSchema.parse(await response.json());
}

export async function loadWhatsNewReleases(signal: AbortSignal, locale: TranslatedLocale): Promise<WhatsNewRelease[]> {
  if (locale === "en") return loadNotes(notesUrl, signal);
  const [english, translated] = await Promise.all([
    loadNotes(notesUrl, signal),
    loadNotes(TRANSLATED_NOTES_URLS[locale], signal).catch(() => []),
  ]);
  const byVersion = new Map(translated.map((release) => [release.version, release]));
  return english.map((release) => byVersion.get(release.version) ?? release);
}
