import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { nitro } from "nitro/vite";
import { defineConfig } from "vite";
import svgr from "vite-plugin-svgr";
import tsconfigPaths from "vite-tsconfig-paths";

const isSpaMode = process.env.VITE_SPA_MODE === "true";
if (isSpaMode) {
  console.log("SPA mode is enabled, build will be standalone");
} else {
  console.log("SPA mode is disabled, building for SSR");
}
export default defineConfig({
  server: {
    port: 3000,
    host: "0.0.0.0",
    allowedHosts: true,
  },
  plugins: [
    tailwindcss(),
    tsconfigPaths(),
    svgr(),
    isSpaMode
      ? undefined
      : nitro({
          preset: "vercel",
        }),
    tanstackStart({
      srcDirectory: "src",
      spa: isSpaMode
        ? {
            enabled: true,
            prerender: {
              crawlLinks: true,
              outputPath: "index.html",
            },
          }
        : undefined,
    }),
    viteReact(),
  ].filter(Boolean),
});
