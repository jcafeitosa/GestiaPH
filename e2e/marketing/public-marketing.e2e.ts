import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { clusters } from "../../apps/marketing/src/content/clusters";

const axeTags = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

const structuredData = async (page: import("@playwright/test").Page) => {
  const scripts = await page.locator('script[type="application/ld+json"]').allTextContents();
  return scripts.flatMap((text) => JSON.parse(text)["@graph"] as Record<string, unknown>[]);
};

test.describe("public marketing pages", () => {
  test("landing page presents the public site without WCAG A/AA violations", async ({ page }) => {
    await page.goto("/");

    await expect(page).toHaveTitle(/GestiaPH|Gestión inteligente/);
    await expect(page.locator("html")).toHaveAttribute("lang", "es-CO");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(/Gestión inteligente para su copropiedad/);

    const results = await new AxeBuilder({ page }).withTags(axeTags).analyze();

    expect(results.violations).toEqual([]);
  });

  test("head carries the complete search and social metadata", async ({ page, request }) => {
    await page.goto("/");

    const title = await page.title();
    expect(title.length).toBeLessThanOrEqual(60);
    expect(title).toContain("Colombia");
    await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /.+/);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/$/);
    await expect(page.locator('link[rel="alternate"][hreflang="es-CO"]')).toHaveCount(1);
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute("content", /\/og\/og-default\.png$/);
    await expect(page.locator('meta[property="og:image:width"]')).toHaveAttribute("content", "1200");
    await expect(page.locator('meta[property="og:image:height"]')).toHaveAttribute("content", "630");
    await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute("content", "summary_large_image");

    const ogImage = await page.locator('meta[property="og:image"]').getAttribute("content");
    expect((await request.get(ogImage ?? "")).status()).toBe(200);

    const types = (await structuredData(page)).map((node) => node["@type"]);
    expect(types).toEqual(expect.arrayContaining(["Organization", "WebSite", "SoftwareApplication", "FAQPage"]));
  });

  test("robots and sitemap describe the public routes", async ({ request }) => {
    const robots = await request.get("/robots.txt");
    expect(robots.status()).toBe(200);
    const robotsBody = await robots.text();
    expect(robotsBody).toContain("User-agent: *");

    const sitemap = await request.get("/sitemap.xml");
    expect(sitemap.status()).toBe(200);
    const sitemapBody = await sitemap.text();
    for (const path of ["/", "/privacidad", "/terminos", ...clusters.map((cluster) => `/${cluster.slug}`)]) {
      expect(sitemapBody).toContain(`<loc>http://127.0.0.1:4175${path}</loc>`);
    }
  });

  test("hero product image is optimized and prioritized", async ({ page }) => {
    await page.goto("/");

    const picture = page.locator(".showcase-frame picture").first();
    await expect(picture.locator('source[type="image/avif"]')).toHaveCount(1);
    await expect(picture.locator('source[type="image/webp"]')).toHaveCount(1);

    const img = picture.locator("img");
    await expect(img).toHaveAttribute("loading", "eager");
    await expect(img).toHaveAttribute("fetchpriority", "high");

    const dimensions = await img.evaluate((element: HTMLImageElement) => ({
      width: Number(element.getAttribute("width")),
      height: Number(element.getAttribute("height")),
      naturalWidth: element.naturalWidth,
      naturalHeight: element.naturalHeight,
    }));
    expect(dimensions.width / dimensions.height).toBeCloseTo(dimensions.naturalWidth / dimensions.naturalHeight, 1);
  });

  test("navigation, skip link and anchor targets work at tablet width", async ({ page }) => {
    await page.setViewportSize({ width: 1100, height: 800 });
    await page.goto("/");

    await expect(page.getByRole("navigation", { name: "Principal", exact: true })).toBeVisible();
    await expect(page.locator("[data-menu-toggle]")).toBeHidden();
    await expect(page.getByRole("navigation", { name: "Principal", exact: true }).getByRole("link", { name: "Módulos" })).toBeVisible();

    await page.keyboard.press("Tab");
    const skip = page.getByRole("link", { name: "Ir al contenido" });
    await expect(skip).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.locator("main#contenido")).toBeFocused();

    await page.goto("/#perfiles");
    await expect(page.getByRole("heading", { name: "Una vista para cada perfil" })).toBeVisible();
    const firstReveal = page.locator("#perfiles .reveal").first();
    expect(await firstReveal.evaluate((element) => getComputedStyle(element).opacity)).toBe("1");
  });

  test("pilot request form is usable and has no WCAG A/AA violations", async ({ page }) => {
    await page.route("**/v1/public/pilot-leads", (route) =>
      route.fulfill({ status: 202, contentType: "application/json", body: "{}" }),
    );
    await page.goto("/#piloto");

    const form = page.locator("#piloto-form");
    await expect(form).toBeVisible();
    await expect(page.getByLabel("Nombre completo")).toBeVisible();
    await expect(page.getByLabel("Correo electrónico")).toBeVisible();
    await expect(page.getByLabel("Administradora o conjunto")).toBeVisible();
    await expect(page.getByLabel("Número de copropiedades")).toBeVisible();

    const results = await new AxeBuilder({ page }).withTags(axeTags).analyze();

    expect(results.violations).toEqual([]);

    await page.getByLabel("Nombre completo").fill("María Administradora");
    await page.getByLabel("Correo electrónico").fill("maria@example.co");
    await page.getByLabel("Administradora o conjunto").fill("Conjunto Central");
    await page.getByLabel("Número de copropiedades").fill("2");
    await page.getByLabel(/Autorizo a GestiaPH/).check();
    await form.getByRole("button", { name: "Solicitar piloto" }).click();

    await expect(page.getByText("Recibimos su solicitud. Le escribiremos para coordinar el piloto.")).toBeVisible();
  });

  for (const path of ["/privacidad", "/terminos"]) {
    test(`legal page ${path} has no WCAG A/AA violations`, async ({ page }) => {
      await page.goto(path);
      await expect(page.locator("html")).toHaveAttribute("lang", "es-CO");
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

      const results = await new AxeBuilder({ page }).withTags(axeTags).analyze();
      expect(results.violations).toEqual([]);
    });
  }

  for (const cluster of clusters) {
    test(`cluster ${cluster.slug} is accessible and carries its own metadata`, async ({ page }) => {
      await page.goto(`/${cluster.slug}`);

      await expect(page).toHaveTitle(cluster.title);
      expect(cluster.title.length).toBeLessThanOrEqual(60);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(cluster.h1);
      await expect(page.locator("html")).toHaveAttribute("lang", "es-CO");
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", new RegExp(`${cluster.slug}$`));
      await expect(page.getByRole("navigation", { name: "Ruta de navegación" })).toBeVisible();

      const types = (await structuredData(page)).map((node) => node["@type"]);
      expect(types).toEqual(expect.arrayContaining(["BreadcrumbList", "FAQPage"]));

      const results = await new AxeBuilder({ page }).withTags(axeTags).analyze();
      expect(results.violations).toEqual([]);
    });
  }
});
