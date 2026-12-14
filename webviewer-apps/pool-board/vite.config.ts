import { tmpdir } from "node:os";
import path from "node:path";

import { fmBridge } from "@adk/fmdapi/vite";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

const currentDirectory = import.meta.dirname;

export default defineConfig({
  // OneDrive syncs node_modules and blocks Vite's cache writes there, so the
  // dev server keeps its throwaway cache in the local temp folder instead.
  cacheDir: path.join(tmpdir(), "pool-board-vite"),
  plugins: [
    fmBridge({ fileName: "Pool" }),
    react(),
    tailwindcss(),
    viteSingleFile(),
  ],
  resolve: {
    alias: {
      "@": path.resolve(currentDirectory, "./src"),
    },
  },
  server: {
    port: 5175,
  },
});
