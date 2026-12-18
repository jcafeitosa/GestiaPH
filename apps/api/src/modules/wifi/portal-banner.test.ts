import { describe, expect, test } from "bun:test";
import { selectPortalBanner, type Ad, type AdSource, type BannerContext, type CommuniqueSource } from "./portal-banner.ts";

const ctx: BannerContext = { copropertyId: "c1", now: new Date(), credentialKind: "convidado" };
const ad: Ad = { campaignId: "k1", advertiser: "Ferretería Sol", imageUrl: "https://cdn.test/a.webp", imageKb: 90 };
const ads = (over: Partial<AdSource> = {}): AdSource => ({ adsEnabled: async () => true, next: async () => ad, ...over });
const noCommunique: CommuniqueSource = { current: async () => null };
const communique: CommuniqueSource = { current: async () => ({ id: "n1", title: "Corte de agua", body: "Sábado 8 a 12" }) };

describe("portal banner selection (D-12)", () => {
  test("the condominium communique wins over an ad", async () => {
    const b = await selectPortalBanner(ctx, { communiques: communique, ads: ads() });
    expect(b).toEqual({ kind: "communique", id: "n1", title: "Corte de agua", body: "Sábado 8 a 12" });
  });

  test("an ad always carries the Patrocinado label and the advertiser", async () => {
    const b = await selectPortalBanner(ctx, { communiques: noCommunique, ads: ads() });
    expect(b).toMatchObject({ kind: "ad", label: "Patrocinado", advertiser: "Ferretería Sol" });
  });

  test("no ad when the consejo turned ads off, when there is no campaign, or when the image is too heavy", async () => {
    expect(await selectPortalBanner(ctx, { communiques: noCommunique, ads: ads({ adsEnabled: async () => false }) })).toBeNull();
    expect(await selectPortalBanner(ctx, { communiques: noCommunique, ads: ads({ next: async () => null }) })).toBeNull();
    expect(await selectPortalBanner(ctx, { communiques: noCommunique, ads: ads({ next: async () => ({ ...ad, imageKb: 151 }) }) })).toBeNull();
  });

  test("a failing source never blocks: it falls through to the next one or to nothing", async () => {
    const boom = async () => {
      throw new Error("down");
    };
    expect(await selectPortalBanner(ctx, { communiques: { current: boom }, ads: ads() })).toMatchObject({ kind: "ad" });
    expect(await selectPortalBanner(ctx, { communiques: noCommunique, ads: { adsEnabled: boom, next: boom } })).toBeNull();
  });

  test("the selection context has no personal identifiers", () => {
    expect(Object.keys(ctx).sort()).toEqual(["copropertyId", "credentialKind", "now"]);
  });
});
