// Generates the static brand assets that cannot be expressed as text files:
// the 1200x630 Open Graph card and the PNG app icons referenced by the manifest.
// Run from the repository root after `bun install`:
//   bun apps/marketing/scripts/generate-brand-assets.mjs
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const root = fileURLToPath(new URL("..", import.meta.url));
const out = (path) => `${root}public/${path}`;

const mark = (fill, size) => `
  <svg width="${size}" height="${size}" viewBox="0 0 256 256" xmlns="http://www.w3.org/2000/svg">
    <path fill="${fill}" d="M48 48H144A64 64 0 0 0 208 112V208H48Z" />
  </svg>`;

const icon = (size, background) => `<!doctype html>
<html><head><meta charset="utf-8" /><style>
  html, body { margin: 0; width: ${size}px; height: ${size}px; background: transparent; }
  .tile { width: ${size}px; height: ${size}px; display: grid; place-items: center; box-sizing: border-box;
    background: ${background}; border-radius: ${Math.round(size * 0.22)}px; }
</style></head><body>
  <div class="tile">${mark(background === "transparent" ? "#1f4e79" : "#ffffff", Math.round(size * 0.56))}</div>
</body></html>`;

const og = `<!doctype html>
<html><head><meta charset="utf-8" /><style>
  html, body { margin: 0; width: 1200px; height: 630px; }
  body { position: relative; overflow: hidden; background: #0b1220; color: #e2e8f0;
    font-family: "Helvetica Neue", Helvetica, Arial, sans-serif; }
  .bg { position: absolute; inset: 0; background:
    radial-gradient(900px 520px at 78% 8%, rgba(109, 91, 208, 0.55), transparent 70%),
    radial-gradient(780px 520px at 8% 100%, rgba(20, 184, 166, 0.32), transparent 72%),
    linear-gradient(135deg, #0b1220 0%, #0f2a45 100%); }
  .grid { position: absolute; inset: 0; opacity: 0.35;
    background-image: linear-gradient(rgba(226,232,240,0.08) 1px, transparent 1px),
      linear-gradient(90deg, rgba(226,232,240,0.08) 1px, transparent 1px);
    background-size: 48px 48px; }
  .content { position: relative; height: 100%; box-sizing: border-box; padding: 72px 80px;
    display: flex; flex-direction: column; justify-content: space-between; }
  .brand { display: flex; align-items: center; gap: 22px; font-size: 44px; font-weight: 700; letter-spacing: -0.02em; }
  h1 { margin: 0; max-width: 880px; font-size: 66px; line-height: 1.08; letter-spacing: -0.03em; }
  h1 span { color: #8db8e3; }
  .foot { display: flex; align-items: center; justify-content: space-between; font-size: 24px; color: #b6c4d6; }
  .pill { border: 1px solid rgba(255,255,255,0.18); background: rgba(255,255,255,0.06);
    border-radius: 999px; padding: 10px 22px; }
</style></head><body>
  <div class="bg"></div><div class="grid"></div>
  <div class="content">
    <div class="brand">${mark("#8db8e3", 64)} GestiaPH</div>
    <h1>Gestión inteligente <span>para su copropiedad</span></h1>
    <div class="foot"><span>Portería · PQRS · Reservas · Paquetería</span><span class="pill">Colombia</span></div>
  </div>
</body></html>`;

await mkdir(out("og"), { recursive: true });
await mkdir(out("icons"), { recursive: true });

const browser = await chromium.launch();
const render = async (html, width, height, path, transparent = false) => {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  await page.setContent(html, { waitUntil: "load" });
  await page.screenshot({ path, omitBackground: transparent });
  await page.close();
};

await render(og, 1200, 630, out("og/og-default.png"));
await render(icon(32, "transparent"), 32, 32, out("icons/favicon-32.png"), true);
await render(icon(180, "#1f4e79"), 180, 180, out("icons/apple-touch-icon.png"));
await render(icon(192, "#1f4e79"), 192, 192, out("icons/icon-192.png"));
await render(icon(512, "#1f4e79"), 512, 512, out("icons/icon-512.png"));

await browser.close();
console.log("brand assets written to apps/marketing/public");
