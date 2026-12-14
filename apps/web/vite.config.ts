import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath, URL } from "node:url";

// MRZ OCR assets (tesseract.js, offline). The files come from the pinned npm packages, so the build is reproducible
// and the runtime never touches a CDN. Served as /ocr/... in dev and emitted to dist/ocr/... in the build.
// Keep MRZ_OCR_ASSETS in src/lib/id-document/mrz-ocr-engine.ts in sync with these paths.
const requireFromWeb = createRequire(import.meta.url);

function mrzOcrAssetFiles(): Record<string, string> {
  const tesseractDir = path.dirname(requireFromWeb.resolve("tesseract.js/package.json"));
  const coreDir = path.dirname(requireFromWeb.resolve("tesseract.js-core/package.json", { paths: [tesseractDir] }));
  const langDir = path.dirname(requireFromWeb.resolve("@tesseract.js-data/eng/package.json"));
  return {
    "ocr/worker.min.js": path.join(tesseractDir, "dist", "worker.min.js"),
    "ocr/core/tesseract-core-simd-lstm.wasm.js": path.join(coreDir, "tesseract-core-simd-lstm.wasm.js"),
    "ocr/lang/eng.traineddata.gz": path.join(langDir, "4.0.0_best_int", "eng.traineddata.gz"),
  };
}

function mrzOcrAssets(): Plugin {
  return {
    name: "gestiaph-mrz-ocr-assets",
    generateBundle() {
      for (const [fileName, source] of Object.entries(mrzOcrAssetFiles())) {
        this.emitFile({ type: "asset", fileName, source: readFileSync(source) });
      }
    },
    configureServer(server) {
      const files = mrzOcrAssetFiles();
      server.middlewares.use((req, res, next) => {
        const url = (req.url ?? "").split("?")[0] ?? "";
        const fileName = url.replace(/^\//, "");
        const source = files[fileName];
        if (source === undefined) return next();
        res.setHeader("Content-Type", fileName.endsWith(".js") ? "text/javascript" : "application/octet-stream");
        res.end(readFileSync(source));
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), mrzOcrAssets()],
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  server: {
    port: 5173,
    proxy: {
      "/v1": { target: "http://127.0.0.1:3000", changeOrigin: true },
      "/api/auth": { target: "http://127.0.0.1:3000", changeOrigin: true },
    },
  },
  build: {
    outDir: "dist",
    emptyOutDir: true,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes("/node_modules/")) return undefined;
          if (/\/node_modules\/(react|react-dom|react-router|react-router-dom|scheduler)\//.test(id)) return "vendor-react";
          if (/\/node_modules\/@tanstack\/react-query\//.test(id)) return "vendor-query";
          if (/\/node_modules\/(radix-ui|@radix-ui)\//.test(id)) return "vendor-radix";
          if (/\/node_modules\/lucide-react\//.test(id)) return "vendor-icons";
          if (/\/node_modules\/better-auth\//.test(id)) return "vendor-auth";
          return undefined;
        },
      },
    },
  },
});
