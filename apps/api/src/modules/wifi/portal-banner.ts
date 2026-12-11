// Banner del portal cautivo (M70 §15, D-12). El comunicado del condominio tiene prioridad sobre el anuncio; el anuncio
// (M29) lleva siempre "Patrocinado" y el anunciante. La selección solo recibe copropiedad, área, horario y tipo de
// credencial: no hay MAC, IP, unidad ni perfil. Una fuente que falla se ignora: el acceso nunca depende del banner.

export type CredentialKind = "residente" | "convidado" | "evento";

/** Contexto de selección: claves que no identifican a una persona (§15.2). */
export type BannerContext = {
  copropertyId: string;
  areaId?: string;
  now: Date;
  credentialKind: CredentialKind;
};

export type Communique = { id: string; title: string; body: string };
export type Ad = {
  campaignId: string;
  advertiser: string;
  imageUrl: string;
  clickUrl?: string;
  /** Peso en KB, para respetar el tope de 150 KB (§15.6). */
  imageKb: number;
};

export type PortalBanner =
  | { kind: "communique"; id: string; title: string; body: string }
  | { kind: "ad"; campaignId: string; label: "Patrocinado"; advertiser: string; imageUrl: string; clickUrl?: string };

export interface CommuniqueSource {
  /** Comunicado vigente de la copropiedad, o null. */
  current(ctx: BannerContext): Promise<Communique | null>;
}

export interface AdSource {
  /** El consejo puede desligar los anuncios (§15.5). */
  adsEnabled(copropertyId: string): Promise<boolean>;
  /** Anuncio elegible, o null si no hay campaña o se alcanzó el tope de impresiones (RN-7 de M29). */
  next(ctx: BannerContext): Promise<Ad | null>;
}

export const MAX_AD_IMAGE_KB = 150;

const emptyCommuniques: CommuniqueSource = { current: async () => null };
const emptyAds: AdSource = { adsEnabled: async () => false, next: async () => null };

let communiqueSource: CommuniqueSource = emptyCommuniques;
let adSource: AdSource = emptyAds;

/** Punto de integración: el módulo de comunicados y M29 registran su fuente al existir. */
export function configurePortalBannerSources(sources: { communiques?: CommuniqueSource; ads?: AdSource }): void {
  if (sources.communiques) communiqueSource = sources.communiques;
  if (sources.ads) adSource = sources.ads;
}

export function resetPortalBannerSources(): void {
  communiqueSource = emptyCommuniques;
  adSource = emptyAds;
}

async function safely<T>(fn: () => Promise<T | null>): Promise<T | null> {
  try {
    return await fn();
  } catch {
    return null;
  }
}

export async function selectPortalBanner(
  ctx: BannerContext,
  sources: { communiques: CommuniqueSource; ads: AdSource } = { communiques: communiqueSource, ads: adSource },
): Promise<PortalBanner | null> {
  const communique = await safely(() => sources.communiques.current(ctx));
  if (communique) return { kind: "communique", id: communique.id, title: communique.title, body: communique.body };

  const enabled = await safely(async () => (await sources.ads.adsEnabled(ctx.copropertyId)) || null);
  if (!enabled) return null;
  const ad = await safely(() => sources.ads.next(ctx));
  if (!ad || ad.imageKb > MAX_AD_IMAGE_KB) return null;
  return {
    kind: "ad",
    campaignId: ad.campaignId,
    label: "Patrocinado",
    advertiser: ad.advertiser,
    imageUrl: ad.imageUrl,
    ...(ad.clickUrl ? { clickUrl: ad.clickUrl } : {}),
  };
}
